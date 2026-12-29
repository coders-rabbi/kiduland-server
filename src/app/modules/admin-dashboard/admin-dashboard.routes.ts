import { Router } from 'express';
import auth from '../../middlewares/auth';
import { AdminDashboardController } from './admin-dashboard.controller';

// Mounted at /admin. Admins only.
const router = Router();

router.get('/stats', auth(), AdminDashboardController.getStats);
router.get('/activity', auth(), AdminDashboardController.getActivity);
router.get('/live-users', auth(), AdminDashboardController.getLiveUsers);

export const AdminDashboardRoutes = router;
