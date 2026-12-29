import { Router } from 'express';
import { TModuleRoute } from '../types/moduleRoute.type';
import { AdminAuthRoutes } from '../modules/admin-auth/admin-auth.routes';
import { LearnerAuthRoutes } from '../modules/learner-auth/learner-auth.routes';
import { KidsRegistrationRoutes } from '../modules/kidsRegistration/kidsRegistration.routes';
import { AdminCourseRoutes } from '../modules/admin-course/admin-course.routes';
import { AdminGameRoutes } from '../modules/admin-game/admin-game.routes';
import { AdminDashboardRoutes } from '../modules/admin-dashboard/admin-dashboard.routes';
import { PresenceRoutes } from '../modules/presence/presence.routes';
import { GameStatsRoutes } from '../modules/game-stats/game-stats.routes';
import { GameScoresRoutes } from '../modules/game-scores/game-scores.routes';

const router = Router();

const moduleRoutes: TModuleRoute[] = [
  {
    path: '/admin-auth',
    route: AdminAuthRoutes,
  },
  {
    path: '/learner-auth',
    route: LearnerAuthRoutes,
  },
  {
    path: '/kids-registration',
    route: KidsRegistrationRoutes,
  },
  {
    path: '/admin/courses',
    route: AdminCourseRoutes,
  },
  {
    path: '/admin/games',
    route: AdminGameRoutes,
  },
  {
    // /admin/stats, /admin/activity, /admin/live-users
    path: '/admin',
    route: AdminDashboardRoutes,
  },
  {
    path: '/presence',
    route: PresenceRoutes,
  },
  {
    path: '/game-stats',
    route: GameStatsRoutes,
  },
  {
    path: '/game-scores',
    route: GameScoresRoutes,
  },
];

moduleRoutes.forEach((route) => {
  router.use(route.path, route.route);
});

export default router;
