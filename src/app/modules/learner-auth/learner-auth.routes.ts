import { Router } from 'express';
import learnerAuth from '../../middlewares/learnerAuth';
import validation from '../../middlewares/validation';
import { LearnerAuthController } from './learner-auth.controller';
import { LearnerAuthValidation } from './learner-auth.validation';

const router = Router();

router.post(
  '/login',
  validation(LearnerAuthValidation.loginLearnerValidation),
  LearnerAuthController.login,
);

router.post(
  '/refresh-token',
  validation(LearnerAuthValidation.refreshTokenValidation),
  LearnerAuthController.refreshToken,
);

router.post('/logout', learnerAuth(), LearnerAuthController.logout);

// Forgot password: email a one-time link, check it, then set the new password
router.post(
  '/forgot-password',
  validation(LearnerAuthValidation.forgotPasswordValidation),
  LearnerAuthController.forgotPassword,
);

router.post(
  '/reset-password/verify',
  validation(LearnerAuthValidation.checkResetTokenValidation),
  LearnerAuthController.checkResetToken,
);

router.post(
  '/reset-password',
  validation(LearnerAuthValidation.resetPasswordValidation),
  LearnerAuthController.resetPassword,
);

export const LearnerAuthRoutes = router;
