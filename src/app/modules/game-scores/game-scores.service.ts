/**
 * A logged-in learner's scores, one row per learner per game. The website's
 * game player sends a score when a game reports one (game over / level done).
 */
import { Prisma } from '../../../../generated/prisma/client';
import prisma from '../../../db/db.config';

/**
 * Games where a smaller score is better (e.g. a time in seconds). Every other
 * game keeps the biggest score as its best. Decided here, never by the game,
 * so a page cannot choose how its own score is judged.
 */
export const LOWER_IS_BETTER = new Set<string>([]);

/** One learner may save a score for the same game at most this often. */
const MIN_GAP_MS = 2000;
const MAX_REMEMBERED = 50_000;
const lastSubmit = new Map<string, number>();

const tooSoon = (learnerId: string, gameSlug: string) => {
  const now = Date.now();
  if (lastSubmit.size > MAX_REMEMBERED) {
    for (const [k, at] of lastSubmit) if (now - at > MIN_GAP_MS) lastSubmit.delete(k);
  }
  const key = `${learnerId}|${gameSlug}`;
  const prev = lastSubmit.get(key);
  if (prev !== undefined && now - prev < MIN_GAP_MS) return true;
  lastSubmit.set(key, now);
  return false;
};

const PUBLIC_FIELDS = {
  gameSlug: true,
  bestScore: true,
  lastScore: true,
  bestLevel: true,
  plays: true,
  lastPlayedAt: true,
} as const;

type TScoreRow = Prisma.GameScoreGetPayload<{ select: typeof PUBLIC_FIELDS }>;

const withRule = (row: TScoreRow) => ({
  ...row,
  lowerIsBetter: LOWER_IS_BETTER.has(row.gameSlug),
});

const submitScore = async (
  learnerId: string,
  gameSlug: string,
  score: number,
  level?: number,
) => {
  if (tooSoon(learnerId, gameSlug)) return { saved: false as const };

  const lower = LOWER_IS_BETTER.has(gameSlug);
  const now = new Date();
  const where = { learnerId_gameSlug: { learnerId, gameSlug } };

  const before = await prisma.gameScore.findUnique({ where, select: { bestScore: true } });

  await prisma.gameScore.upsert({
    where,
    create: {
      learnerId,
      gameSlug,
      bestScore: score,
      lastScore: score,
      bestLevel: level ?? 0,
      plays: 1,
      lastPlayedAt: now,
    },
    update: { lastScore: score, plays: { increment: 1 }, lastPlayedAt: now },
  });

  // Raise the best only when this score beats it; done in the database so
  // two saves arriving together cannot lower it.
  await prisma.gameScore.updateMany({
    where: { learnerId, gameSlug, bestScore: lower ? { gt: score } : { lt: score } },
    data: { bestScore: score },
  });
  if (level !== undefined) {
    await prisma.gameScore.updateMany({
      where: { learnerId, gameSlug, bestLevel: { lt: level } },
      data: { bestLevel: level },
    });
  }

  const row = await prisma.gameScore.findUniqueOrThrow({ where, select: PUBLIC_FIELDS });
  const isNewBest = !before || (lower ? score < before.bestScore : score > before.bestScore);
  return { saved: true as const, isNewBest, score: withRule(row) };
};

/** Every game the learner has a score in, most recently played first. */
const getMyScores = async (learnerId: string) => {
  const rows = await prisma.gameScore.findMany({
    where: { learnerId },
    select: PUBLIC_FIELDS,
    orderBy: { lastPlayedAt: 'desc' },
  });
  return rows.map(withRule);
};

/** The learner's scores in one game, or null before their first saved score. */
const getMyScore = async (learnerId: string, gameSlug: string) => {
  const row = await prisma.gameScore.findUnique({
    where: { learnerId_gameSlug: { learnerId, gameSlug } },
    select: PUBLIC_FIELDS,
  });
  return row ? withRule(row) : null;
};

export const GameScoresService = { submitScore, getMyScores, getMyScore };
