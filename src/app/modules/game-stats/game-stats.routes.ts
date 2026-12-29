import { Router } from 'express';
import { z } from 'zod';
import catchAsync from '../../utils/catchAsync';
import sendResponse from '../../utils/sendResponse';
import validation from '../../middlewares/validation';
import { GameStatsService } from './game-stats.service';

const playSchema = z.object({
  body: z.object({
    // "<category>/<slug>", e.g. "casual/combo-kings"
    game: z
      .string()
      .max(120)
      .regex(/^[a-z0-9-]+\/[a-z0-9-]+$/, 'game must look like "category/slug"'),
    // crypto.randomUUID() from the visitor's browser
    visitorId: z.string().uuid('visitorId must be a UUID'),
  }),
});

// Mounted at /game-stats. Public: anyone may read the counts or report a play.
const router = Router();

router.get(
  '/',
  catchAsync(async (req, res) => {
    const data = await GameStatsService.getAllPlays();
    // Browsers and CDNs may reuse the counts for a minute
    res.set('Cache-Control', 'public, max-age=60');
    sendResponse(res, { statusCode: 200, success: true, message: 'Game play counts', data });
  }),
);

router.post(
  '/play',
  validation(playSchema),
  catchAsync(async (req, res) => {
    await GameStatsService.recordPlay(req.body.game, req.body.visitorId, req.ip ?? 'unknown');
    res.status(204).end();
  }),
);

export const GameStatsRoutes = router;
