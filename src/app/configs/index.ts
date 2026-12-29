import dotenv from 'dotenv';
import path from 'path';

dotenv.config({
  path: path.join(process.cwd(), '.env'),
});

export default {
  port: process.env.PORT,
  jwtAccessSecret: process.env.JWT_ACCESS_SECRET,
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET,
  jwtExpiration: process.env.JWT_EXPIRATION,
  accessTokenExpiration: process.env.ACCESS_TOKEN_EXPIRATION,
  refreshTokenExpiration: process.env.REFRESH_TOKEN_EXPIRATION,
  adminEmail: process.env.ADMIN_EMAIL,
  adminPassword: process.env.ADMIN_PASSWORD,
  adminName: process.env.ADMIN_NAME,
  databaseUrl: process.env.DATABASE_URL,
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:3000',
  // Where uploaded games are unpacked (<category>/<game>/index.html). Point it at the
  // website's public/games folder so new games show up there; defaults to this server's public/games.
  /** Vercel sets VERCEL=1 while building and running. */
  isVercel: Boolean(process.env.VERCEL),
  /** Bucket for uploaded images and videos, see utils/storage.ts. */
  s3: {
    endpoint: process.env.S3_ENDPOINT || undefined,
    region: process.env.S3_REGION || 'auto',
    bucket: process.env.S3_BUCKET || '',
    accessKeyId: process.env.S3_ACCESS_KEY_ID || '',
    secretAccessKey: process.env.S3_SECRET_ACCESS_KEY || '',
    publicUrl: (process.env.S3_PUBLIC_URL || '').replace(/\/+$/, ''),
  },
  gamesDir: path.resolve(
    process.cwd(),
    process.env.GAMES_DIR || path.join('public', 'games'),
  ),

  email: process.env.EMAIL,
  emailPassword: process.env.EMAIL_PASSWORD,
  emailHost: process.env.EMAIL_HOST,
  emailPort: process.env.EMAIL_PORT,
  emailSecure: process.env.EMAIL_SECURE === 'true',

  bulkSms: {
    apiKey: process.env.API_KEY ?? process.env.API_KEY,
    senderId: process.env.SENDER_ID ?? process.env.SENDER_ID,
    baseUrl:
      process.env.BULKSMSBD_BASE_URL ?? 'http://bulksmsbd.net/api/smsapi',
  },
};
