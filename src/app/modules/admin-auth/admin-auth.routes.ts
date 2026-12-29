import { Router } from 'express';
import auth from '../../middlewares/auth';
import validation from '../../middlewares/validation';
import { AdminAuthController } from './admin-auth.controller';
import { AdminAuthValidation } from './admin-auth.validation';

const router = Router();

router.post(
  '/login',
  validation(AdminAuthValidation.loginAdminValidation),
  AdminAuthController.login,
);

router.post(
  '/refresh-token',
  validation(AdminAuthValidation.refreshTokenValidation),
  AdminAuthController.refreshToken,
);

router.post('/logout', auth(), AdminAuthController.logout);

export const AdminAuthRoutes = router;
