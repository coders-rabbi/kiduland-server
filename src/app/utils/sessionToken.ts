import { createHash, timingSafeEqual } from 'crypto';

// Refresh tokens are stored only as a SHA-256 hash, never as the raw token.
export const hashToken = (token: string) =>
  createHash('sha256').update(token).digest('hex');

export const hashesMatch = (a: string, b: string) => {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  return bufA.length === bufB.length && timingSafeEqual(bufA, bufB);
};
