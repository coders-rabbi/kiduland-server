import { Router } from 'express';
import { z } from 'zod';
import catchAsync from '../../utils/catchAsync';
import sendResponse from '../../utils/sendResponse';
import validation from '../../middlewares/validation';
import learnerAuth from '../../middlewares/learnerAuth';
import { GameScoresService } from './game-scores.service';

const slugPart = z.string().max(60).regex(/^[a-z0-9-]+$/, 'Invalid game name');

const submitSchema = z.object({
  body: z.object({
    // "<category>/<slug>", e.g. "casual/combo-kings"
    game: z
      .string()
      .max(120)
      .regex(/^[a-z0-9-]+\/[a-z0-9-]+$/, 'game must look like "category/slug"'),
    score: z.number().int('score must be a whole number').min(0).max(100_000_000),
    level: z.number().int().min(0).max(100_000).optional(),
  }),
});

const oneGameParams = z.object({ category: slugPart, slug: slugPart });

// Mounted at /game-scores. Logged-in learners only: everyone sees just their own.
const router = Router();

router.post(
  '/',
  learnerAuth(),
  validation(submitSchema),
  catchAsync(async (req, res) => {
    const { game, score, level } = req.body;
    const result = await GameScoresService.submitScore(req.user.id as string, game, score, level);
    sendResponse(res, {
      statusCode: result.saved ? 201 : 200,
      success: true,
      message: result.saved ? 'Score saved' : 'Score skipped: sent too soon after the last one',
      data: result,
    });
  }),
);

router.get(
  '/me',
  learnerAuth(),
  catchAsync(async (req, res) => {
    const data = await GameScoresService.getMyScores(req.user.id as string);
    sendResponse(res, { statusCode: 200, success: true, message: 'Your scores', data });
  }),
);

router.get(
  '/me/:category/:slug',
  learnerAuth(),
  catchAsync(async (req, res) => {
    // The validation middleware reads only the body, so the path is checked here
    const { category, slug } = oneGameParams.parse(req.params);
    const gameSlug = `${category}/${slug}`;
    const data = await GameScoresService.getMyScore(req.user.id as string, gameSlug);
    sendResponse(res, { statusCode: 200, success: true, message: 'Your score in this game', data });
  }),
);

export const GameScoresRoutes = router;
