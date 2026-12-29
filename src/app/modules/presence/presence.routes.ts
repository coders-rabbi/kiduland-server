import { Router } from 'express';
import { z } from 'zod';
import catchAsync from '../../utils/catchAsync';
import validation from '../../middlewares/validation';
import { PresenceService } from './presence.service';

const pingSchema = z.object({
  body: z.object({
    // crypto.randomUUID() from the visitor's browser
    visitorId: z.string().uuid('visitorId must be a UUID'),
  }),
});

// Mounted at /presence. Public: every website visitor pings it.
const router = Router();

router.post(
  '/ping',
  validation(pingSchema),
  catchAsync(async (req, res) => {
    PresenceService.ping(req.body.visitorId);
    res.status(204).end();
  }),
);

export const PresenceRoutes = router;
