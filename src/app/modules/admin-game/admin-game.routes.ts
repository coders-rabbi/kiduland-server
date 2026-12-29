import { Router } from 'express';
import auth from '../../middlewares/auth';
import { gameUpload, runUpload } from '../../middlewares/mediaUpload';
import { AdminGameController } from './admin-game.controller';

// Mounted at /admin/games. Admins only.
const router = Router();

/**
 * multipart/form-data:
 *   categorySlug, newCategoryName?, slug, meta (game.json as JSON text),
 *   thumbnail? (image), and either zip (one .zip) or files (every file of the
 *   game folder, each named by its path inside the folder).
 */
router.post('/', auth(), runUpload(gameUpload), AdminGameController.uploadGame);

export const AdminGameRoutes = router;
