import { Request } from 'express';
import AppError from '../../errors/AppError';
import catchAsync from '../../utils/catchAsync';
import sendResponse from '../../utils/sendResponse';
import { AdminAuthService } from './admin-auth.service';

const getSessionMeta = (req: Request) => ({
  ipAddress: req.ip,
  userAgent: req.get('user-agent'),
});

const login = catchAsync(async (req, res) => {
  const response = await AdminAuthService.loginIntoDB(
    req.body,
    getSessionMeta(req),
  );

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: 'Admin logged in successfully',
    data: { user: response.user },
    token: {
      accessToken: response.accessToken,
      refreshToken: response.refreshToken,
    },
  });
});

const refreshToken = catchAsync(async (req, res) => {
  const response = await AdminAuthService.refreshTokenIntoDB(
    req.body.refreshToken,
    getSessionMeta(req),
  );

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: 'Token refreshed successfully',
    token: {
      accessToken: response.accessToken,
      refreshToken: response.refreshToken,
    },
  });
});

const logout = catchAsync(async (req, res) => {
  const { id, sid } = req.user;
  if (!id || typeof sid !== 'string') {
    throw new AppError(401, 'Invalid token payload');
  }

  await AdminAuthService.logoutFromDB(id, sid);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: 'Logged out successfully',
  });
});

export const AdminAuthController = {
  login,
  refreshToken,
  logout,
};
