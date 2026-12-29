import configs from '../configs';
import catchAsync from '../utils/catchAsync';
import AppError from '../errors/AppError';
import jwt, { JwtPayload } from 'jsonwebtoken';
import prisma from '../../db/db.config';

export type AuthUserType = 'administrator';

type AuthPayload = JwtPayload & {
  id?: string;
  sid?: string;
  userType?: AuthUserType;
};

const auth = () => {
  return catchAsync(async (req, _res, next) => {
    const bearerToken = req.headers.authorization;

    if (!bearerToken) {
      throw new AppError(401, 'You are not authorized to access this route');
    }

    const token = bearerToken.startsWith('Bearer ')
      ? bearerToken.split(' ')[1]
      : bearerToken;

    if (!token) {
      throw new AppError(401, 'You are not authorized to access this route');
    }

    let decoded: AuthPayload;
    try {
      decoded = jwt.verify(
        token,
        configs.jwtAccessSecret as string,
      ) as AuthPayload;
    } catch {
      throw new AppError(401, 'Invalid or expired token');
    }

    const { id, sid } = decoded;

    if (
      !id ||
      typeof id !== 'string' ||
      !sid ||
      typeof sid !== 'string' ||
      decoded.userType !== 'administrator'
    ) {
      throw new AppError(401, 'Invalid token payload');
    }

    // The session must still be live: logout/revoke kills the access token too.
    const session = await prisma.adminSession.findUnique({
      where: { id: sid },
      select: {
        administratorId: true,
        revoked_at: true,
        expires_at: true,
        administrator: { select: { name: true, is_active: true } },
      },
    });

    if (
      !session ||
      session.administratorId !== id ||
      session.revoked_at ||
      session.expires_at <= new Date()
    ) {
      throw new AppError(401, 'Session expired or revoked, please log in again');
    }

    if (!session.administrator.is_active) {
      throw new AppError(403, 'User is inactive');
    }

    req.user = {
      ...decoded,
      id,
      sid,
      userType: 'administrator',
      name: session.administrator.name,
    };

    next();
  });
};

export default auth;
