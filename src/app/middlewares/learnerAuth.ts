import configs from '../configs';
import catchAsync from '../utils/catchAsync';
import AppError from '../errors/AppError';
import jwt, { JwtPayload } from 'jsonwebtoken';
import prisma from '../../db/db.config';

type LearnerAuthPayload = JwtPayload & {
  id?: string;
  sid?: string;
  userType?: string;
};

const learnerAuth = () => {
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

    let decoded: LearnerAuthPayload;
    try {
      decoded = jwt.verify(
        token,
        configs.jwtAccessSecret as string,
      ) as LearnerAuthPayload;
    } catch {
      throw new AppError(401, 'Invalid or expired token');
    }

    const { id, sid } = decoded;

    if (
      !id ||
      typeof id !== 'string' ||
      !sid ||
      typeof sid !== 'string' ||
      decoded.userType !== 'learner'
    ) {
      throw new AppError(401, 'Invalid token payload');
    }

    // The session must still be live: logout/revoke kills the access token too.
    const session = await prisma.learnerSession.findUnique({
      where: { id: sid },
      select: {
        learnerId: true,
        revoked_at: true,
        expires_at: true,
        learner: { select: { learnerName: true } },
      },
    });

    if (
      !session ||
      session.learnerId !== id ||
      session.revoked_at ||
      session.expires_at <= new Date()
    ) {
      throw new AppError(401, 'Session expired or revoked, please log in again');
    }

    req.user = {
      ...decoded,
      id,
      sid,
      userType: 'learner',
      name: session.learner.learnerName,
    };

    next();
  });
};

export default learnerAuth;
