import bcrypt from 'bcryptjs';
import { randomUUID } from 'crypto';
import jwt, { JwtPayload } from 'jsonwebtoken';
import prisma from '../../../db/db.config';
import configs from '../../configs';
import AppError from '../../errors/AppError';
import { generateToken } from '../../utils/generateToken';
import { hashesMatch, hashToken } from '../../utils/sessionToken';
import verifyToken from '../../utils/verifyToken';
import { IAdminLogin, ISessionMeta } from './admin-auth.type';

type TokenUser = { id: string; name: string };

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
    { id: user.id, sid: sessionId, userType: 'administrator', name: user.name },
    config.jwtAccessSecret,
    config.accessTokenExpiration,
  );
};

// `jti` makes every refresh token unique even when issued within the same second.
const signRefreshToken = (userId: string, sessionId: string) => {
  const config = getTokenConfig();
  const token = generateToken(
    { id: userId, sid: sessionId, type: 'refresh', jti: randomUUID() },
    config.jwtRefreshSecret,
    config.refreshTokenExpiration,
  );
  const { exp } = jwt.decode(token) as JwtPayload;
  return { token, expiresAt: new Date((exp as number) * 1000) };
};

const loginIntoDB = async (payload: IAdminLogin, meta: ISessionMeta) => {
  getTokenConfig();

  const admin = await prisma.administrator.findUnique({
    where: { email: payload.email },
  });

  // Same message for unknown email and wrong password, so emails can't be probed.
  const isPasswordValid = admin
    ? await bcrypt.compare(payload.password, admin.password)
    : false;

  if (!admin || !isPasswordValid) {
    throw new AppError(401, 'Invalid email or password');
  }

  if (!admin.is_active) {
    throw new AppError(403, 'Administrator account is inactive');
  }

  const sessionId = randomUUID();
  const refresh = signRefreshToken(admin.id, sessionId);

  await prisma.adminSession.create({
    data: {
      id: sessionId,
      administratorId: admin.id,
      refreshTokenHash: hashToken(refresh.token),
      expires_at: refresh.expiresAt,
      ipAddress: meta.ipAddress?.slice(0, 64),
      userAgent: meta.userAgent?.slice(0, 500),
    },
  });

  return {
    user: { id: admin.id, name: admin.name, email: admin.email },
    accessToken: signAccessToken(admin, sessionId),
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
    typeof decoded.sid !== 'string' ||
    typeof decoded.id !== 'string'
  ) {
    throw invalid();
  }

  const session = await prisma.adminSession.findUnique({
    where: { id: decoded.sid },
    include: { administrator: true },
  });

  if (
    !session ||
    session.administratorId !== decoded.id ||
    session.revoked_at ||
    session.expires_at <= new Date()
  ) {
    throw invalid();
  }

  const incomingHash = hashToken(refreshToken);

  // A valid-signature token that is not the latest one means an old token was
  // replayed (likely stolen), so kill the whole session.
  if (!hashesMatch(incomingHash, session.refreshTokenHash)) {
    await prisma.adminSession.update({
      where: { id: session.id },
      data: { revoked_at: new Date() },
    });
    throw new AppError(401, 'Refresh token reuse detected, please log in again');
  }

  if (!session.administrator.is_active) {
    throw new AppError(403, 'Administrator account is inactive');
  }

  const next = signRefreshToken(session.administratorId, session.id);

  // Compare-and-swap so two parallel refreshes can't both succeed.
  const rotated = await prisma.adminSession.updateMany({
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
    accessToken: signAccessToken(session.administrator, session.id),
    refreshToken: next.token,
  };
};

const logoutFromDB = async (administratorId: string, sessionId: string) => {
  await prisma.adminSession.updateMany({
    where: { id: sessionId, administratorId, revoked_at: null },
    data: { revoked_at: new Date() },
  });
};

export const AdminAuthService = {
  loginIntoDB,
  refreshTokenIntoDB,
  logoutFromDB,
};
