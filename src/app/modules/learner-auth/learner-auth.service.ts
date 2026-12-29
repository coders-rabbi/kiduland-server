import bcrypt from 'bcryptjs';
import { randomBytes, randomUUID } from 'crypto';
import jwt, { JwtPayload } from 'jsonwebtoken';
import prisma from '../../../db/db.config';
import configs from '../../configs';
import AppError from '../../errors/AppError';
import { sendPasswordResetEmail } from '../../utils/email';
import { generateToken } from '../../utils/generateToken';
import { hashesMatch, hashToken } from '../../utils/sessionToken';
import verifyToken from '../../utils/verifyToken';
import { ILearnerLogin, ISessionMeta } from './learner-auth.type';

type TokenUser = { id: string; learnerName: string };

const getTokenConfig = () => {
  const { jwtAccessSecret, jwtRefreshSecret } = configs;
  const { accessTokenExpiration, refreshTokenExpiration } = configs;

  if (
    !jwtAccessSecret ||
    !jwtRefreshSecret ||
    !accessTokenExpiration ||
    !refreshTokenExpiration
  ) {
    throw new AppError(500, 'Token configuration is missing on the server');
  }

  return {
    jwtAccessSecret,
    jwtRefreshSecret,
    accessTokenExpiration,
    refreshTokenExpiration,
  };
};

const signAccessToken = (user: TokenUser, sessionId: string) => {
  const config = getTokenConfig();
  return generateToken(
    {
      id: user.id,
      sid: sessionId,
      userType: 'learner',
      name: user.learnerName,
    },
    config.jwtAccessSecret,
    config.accessTokenExpiration,
  );
};

// `jti` makes every refresh token unique even when issued within the same second.
const signRefreshToken = (learnerId: string, sessionId: string) => {
  const config = getTokenConfig();
  const token = generateToken(
    {
      id: learnerId,
      sid: sessionId,
      userType: 'learner',
      type: 'refresh',
      jti: randomUUID(),
    },
    config.jwtRefreshSecret,
    config.refreshTokenExpiration,
  );
  const { exp } = jwt.decode(token) as JwtPayload;
  return { token, expiresAt: new Date((exp as number) * 1000) };
};

const loginIntoDB = async (payload: ILearnerLogin, meta: ISessionMeta) => {
  getTokenConfig();

  const learner = await prisma.kidsRegistration.findUnique({
    where: { email: payload.email },
  });

  // Same message for unknown email and wrong password, so emails can't be probed.
  const isPasswordValid = learner
    ? await bcrypt.compare(payload.password, learner.password)
    : false;

  if (!learner || !isPasswordValid) {
    throw new AppError(401, 'Invalid email or password');
  }

  const sessionId = randomUUID();
  const refresh = signRefreshToken(learner.id, sessionId);

  await prisma.learnerSession.create({
    data: {
      id: sessionId,
      learnerId: learner.id,
      refreshTokenHash: hashToken(refresh.token),
      expires_at: refresh.expiresAt,
      ipAddress: meta.ipAddress?.slice(0, 64),
      userAgent: meta.userAgent?.slice(0, 500),
    },
  });

  return {
    user: {
      id: learner.id,
      learnerName: learner.learnerName,
      parentName: learner.parentName,
      email: learner.email,
      preferredLanguage: learner.preferredLanguage,
    },
    accessToken: signAccessToken(learner, sessionId),
    refreshToken: refresh.token,
  };
};

const refreshTokenIntoDB = async (
  refreshToken: string,
  meta: ISessionMeta,
) => {
  const config = getTokenConfig();
  const invalid = () => new AppError(401, 'Invalid or expired refresh token');

  let decoded: JwtPayload;
  try {
    decoded = (await verifyToken(
      refreshToken,
      config.jwtRefreshSecret,
    )) as JwtPayload;
  } catch {
    throw invalid();
  }

  if (
    decoded.type !== 'refresh' ||
    decoded.userType !== 'learner' ||
    typeof decoded.sid !== 'string' ||
    typeof decoded.id !== 'string'
  ) {
    throw invalid();
  }

  const session = await prisma.learnerSession.findUnique({
    where: { id: decoded.sid },
    include: { learner: true },
  });

  if (
    !session ||
    session.learnerId !== decoded.id ||
    session.revoked_at ||
    session.expires_at <= new Date()
  ) {
    throw invalid();
  }

  const incomingHash = hashToken(refreshToken);

  // A valid-signature token that is not the latest one means an old token was
  // replayed (likely stolen), so kill the whole session.
  if (!hashesMatch(incomingHash, session.refreshTokenHash)) {
    await prisma.learnerSession.update({
      where: { id: session.id },
      data: { revoked_at: new Date() },
    });
    throw new AppError(401, 'Refresh token reuse detected, please log in again');
  }

  const next = signRefreshToken(session.learnerId, session.id);

  // Compare-and-swap so two parallel refreshes can't both succeed.
  const rotated = await prisma.learnerSession.updateMany({
    where: {
      id: session.id,
      refreshTokenHash: incomingHash,
      revoked_at: null,
    },
    data: {
      refreshTokenHash: hashToken(next.token),
      expires_at: next.expiresAt,
      last_used_at: new Date(),
      ...(meta.ipAddress && { ipAddress: meta.ipAddress.slice(0, 64) }),
      ...(meta.userAgent && { userAgent: meta.userAgent.slice(0, 500) }),
    },
  });

  if (rotated.count === 0) {
    throw invalid();
  }

  return {
    accessToken: signAccessToken(session.learner, session.id),
    refreshToken: next.token,
  };
};

const logoutFromDB = async (learnerId: string, sessionId: string) => {
  await prisma.learnerSession.updateMany({
    where: { id: sessionId, learnerId, revoked_at: null },
    data: { revoked_at: new Date() },
  });
};

/* ------------------------------------------------------ forgot password */

/** How long an emailed reset link works. */
const RESET_VALID_MINUTES = 30;
/** Reset emails one account may get per hour. */
const RESET_MAX_PER_HOUR = 3;
/** Reset requests one IP address may make per hour (any emails). */
const RESET_MAX_PER_IP = 10;
const resetByIp = new Map<string, number[]>();

const ipAllowed = (ip?: string) => {
  if (!ip) return true;
  const now = Date.now();
  const recent = (resetByIp.get(ip) ?? []).filter((t) => now - t < 3_600_000);
  if (resetByIp.size > 10_000) resetByIp.clear();
  if (recent.length >= RESET_MAX_PER_IP) {
    resetByIp.set(ip, recent);
    return false;
  }
  recent.push(now);
  resetByIp.set(ip, recent);
  return true;
};

const RESET_TOKEN = /^[a-f0-9]{64}$/;

/**
 * Emails a one-time reset link when the email belongs to a learner. It says
 * nothing either way, so the form cannot be used to find out who has an
 * account; the email itself is sent in the background for the same reason.
 */
const requestPasswordReset = async (email: string, meta: ISessionMeta) => {
  if (!ipAllowed(meta.ipAddress)) return;

  const learner = await prisma.kidsRegistration.findUnique({
    where: { email },
    select: { id: true, learnerName: true, email: true },
  });
  if (!learner) return;

  const now = new Date();
  const sentLastHour = await prisma.passwordResetToken.count({
    where: { learnerId: learner.id, created_at: { gte: new Date(now.getTime() - 3_600_000) } },
  });
  if (sentLastHour >= RESET_MAX_PER_HOUR) return;

  // A new link replaces the older ones; long-dead rows are cleared out.
  await prisma.passwordResetToken.updateMany({
    where: { learnerId: learner.id, used_at: null },
    data: { used_at: now },
  });
  await prisma.passwordResetToken.deleteMany({
    where: { learnerId: learner.id, created_at: { lt: new Date(now.getTime() - 86_400_000) } },
  });

  const token = randomBytes(32).toString('hex');
  await prisma.passwordResetToken.create({
    data: {
      learnerId: learner.id,
      tokenHash: hashToken(token),
      expires_at: new Date(now.getTime() + RESET_VALID_MINUTES * 60_000),
    },
  });

  const resetUrl = `${configs.frontendUrl.replace(/\/+$/, '')}/reset-password?token=${token}`;
  sendPasswordResetEmail(learner.email, learner.learnerName, resetUrl, RESET_VALID_MINUTES).catch(
    (error) => console.error('Password reset email failed:', error),
  );
};

const findUsableResetToken = async (token: string) => {
  if (!RESET_TOKEN.test(token)) return null;
  const row = await prisma.passwordResetToken.findUnique({
    where: { tokenHash: hashToken(token) },
    select: { id: true, learnerId: true, used_at: true, expires_at: true },
  });
  if (!row || row.used_at || row.expires_at <= new Date()) return null;
  return row;
};

/** Whether a reset link can still be used (the page checks before showing the form). */
const checkResetToken = async (token: string) => Boolean(await findUsableResetToken(token));

const resetPasswordWithToken = async (token: string, password: string) => {
  const invalid = () =>
    new AppError(400, 'This reset link is invalid or has expired. Please ask for a new one.');
  const row = await findUsableResetToken(token);
  if (!row) throw invalid();

  const hashed = await bcrypt.hash(password, 10);
  const now = new Date();

  await prisma.$transaction(async (tx) => {
    // Claim the link first, so two submits of the same link can't both work.
    const claimed = await tx.passwordResetToken.updateMany({
      where: { id: row.id, used_at: null, expires_at: { gt: now } },
      data: { used_at: now },
    });
    if (claimed.count === 0) throw invalid();

    await tx.kidsRegistration.update({
      where: { id: row.learnerId },
      data: { password: hashed },
    });
    // Other links stop working, and every device is logged out.
    await tx.passwordResetToken.updateMany({
      where: { learnerId: row.learnerId, used_at: null },
      data: { used_at: now },
    });
    await tx.learnerSession.updateMany({
      where: { learnerId: row.learnerId, revoked_at: null },
      data: { revoked_at: now },
    });
  });
};

export const LearnerAuthService = {
  loginIntoDB,
  refreshTokenIntoDB,
  logoutFromDB,
  requestPasswordReset,
  checkResetToken,
  resetPasswordWithToken,
};
