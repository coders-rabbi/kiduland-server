/**
 * How many times each game has been played. Public: the website shows the
 * count on every game card. A play is counted when a visitor starts a game,
 * logged in or not.
 */
import prisma from '../../../db/db.config';

/** One browser starting the same game again within this window counts once. */
const REPEAT_WINDOW_MS = 60 * 1000;
/** At most this many counted plays per IP address per hour. */
const IP_HOURLY_LIMIT = 120;
/** Never more rows than this, so made-up game names cannot fill the table. */
const MAX_GAMES = 1000;
/** Upper bound on remembered visitors and addresses. */
const MAX_REMEMBERED = 50_000;

const lastPlay = new Map<string, number>();
const ipPlays = new Map<string, { count: number; since: number }>();

const pruneMaps = (now: number) => {
  for (const [k, at] of lastPlay) if (now - at > REPEAT_WINDOW_MS) lastPlay.delete(k);
  for (const [k, v] of ipPlays) if (now - v.since > 3600_000) ipPlays.delete(k);
};

/** False when this play should not be counted (a repeat or too many from one address). */
const shouldCount = (gameSlug: string, visitorId: string, ip: string) => {
  const now = Date.now();
  if (lastPlay.size > MAX_REMEMBERED || ipPlays.size > MAX_REMEMBERED) pruneMaps(now);

  const key = `${visitorId}|${gameSlug}`;
  const prev = lastPlay.get(key);
  if (prev !== undefined && now - prev < REPEAT_WINDOW_MS) return false;

  let bucket = ipPlays.get(ip);
  if (!bucket || now - bucket.since > 3600_000) {
    bucket = { count: 0, since: now };
    ipPlays.set(ip, bucket);
  }
  if (bucket.count >= IP_HOURLY_LIMIT) return false;

  bucket.count += 1;
  lastPlay.set(key, now);
  return true;
};

const recordPlay = async (gameSlug: string, visitorId: string, ip: string) => {
  if (!shouldCount(gameSlug, visitorId, ip)) return false;
  const now = new Date();
  const updated = await prisma.gameStat.updateMany({
    where: { gameSlug },
    data: { plays: { increment: 1 }, lastPlayedAt: now },
  });
  if (updated.count > 0) return true;

  if ((await prisma.gameStat.count()) >= MAX_GAMES) return false;
  await prisma.gameStat.upsert({
    where: { gameSlug },
    create: { gameSlug, plays: 1, lastPlayedAt: now },
    update: { plays: { increment: 1 }, lastPlayedAt: now },
  });
  return true;
};

/** Every game's play count, keyed by "<category>/<slug>". */
const getAllPlays = async () => {
  const rows = await prisma.gameStat.findMany({ select: { gameSlug: true, plays: true } });
  return Object.fromEntries(rows.map((r) => [r.gameSlug, r.plays]));
};

export const GameStatsService = { recordPlay, getAllPlays };
