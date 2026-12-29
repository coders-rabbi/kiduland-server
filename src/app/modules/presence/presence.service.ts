/**
 * Who is on the website right now. Every open tab of the site pings every
 * 30 seconds with a random id kept in its browser; a visitor counts as live
 * while their last ping is under 90 seconds old.
 *
 * Kept in memory: a server restart starts the count from zero, and several
 * server instances would each count only their own visitors.
 */
export const LIVE_WINDOW_MS = 90 * 1000;
/** Upper bound on remembered visitors, so fake pings cannot fill the memory. */
const MAX_VISITORS = 50_000;

const lastSeen = new Map<string, number>();

const prune = (now: number) => {
  for (const [id, at] of lastSeen) {
    if (now - at > LIVE_WINDOW_MS) lastSeen.delete(id);
  }
};

const ping = (visitorId: string) => {
  const now = Date.now();
  if (!lastSeen.has(visitorId) && lastSeen.size >= MAX_VISITORS) {
    prune(now);
    if (lastSeen.size >= MAX_VISITORS) return;
  }
  lastSeen.set(visitorId, now);
};

const countLive = () => {
  prune(Date.now());
  return lastSeen.size;
};

export const PresenceService = { ping, countLive };
