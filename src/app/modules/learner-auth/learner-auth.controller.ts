import { Request } from 'express';
import AppError from '../../errors/AppError';
import catchAsync from '../../utils/catchAsync';
import sendResponse from '../../utils/sendResponse';
import { LearnerAuthService } from './learner-auth.service';

const getSessionMeta = (req: Request) => ({
  ipAddress: req.ip,
  userAgent: req.get('user-agent'),
});

const login = catchAsync(async (req, res) => {
  const response = await LearnerAuthService.loginIntoDB(
    req.body,
    getSessionMeta(req),
  );

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: 'Learner logged in successfully',
    data: { user: response.user },
    token: {
      accessToken: response.accessToken,
      refreshToken: response.refreshToken,
    },
  });
});

const refreshToken = catchAsync(async (req, res) => {
  const response = await LearnerAuthService.refreshTokenIntoDB(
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

  await LearnerAuthService.logoutFromDB(id, sid);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: 'Logged out successfully',
  });
});

const forgotPassword = catchAsync(async (req, res) => {
  await LearnerAuthService.requestPasswordReset(req.body.email, getSessionMeta(req));

  // The same answer whether or not the email has an account.
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: 'If an account exists for this email, a password reset link has been sent.',
  });
});

const checkResetToken = catchAsync(async (req, res) => {
  const valid = await LearnerAuthService.checkResetToken(req.body.token);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: valid ? 'Reset link is valid' : 'This reset link is invalid or has expired',
    data: { valid },
  });
});

const resetPassword = catchAsync(async (req, res) => {
  await LearnerAuthService.resetPasswordWithToken(req.body.token, req.body.password);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: 'Your password has been changed. Please log in with the new password.',
  });
});

export const LearnerAuthController = {
  login,
  refreshToken,
  logout,
  forgotPassword,
  checkResetToken,
  resetPassword,
};
