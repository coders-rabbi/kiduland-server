import 'dotenv/config';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import { PrismaClient } from '../../generated/prisma/client';

const getBooleanEnv = (
  value: string | undefined,
  fallback: boolean,
): boolean => {
  if (value === undefined) return fallback;
  return value.toLowerCase() === 'true';
};

const databaseUrl = process.env.DATABASE_URL;
const parsedDatabaseUrl = databaseUrl ? new URL(databaseUrl) : null;

const resolvedHost = parsedDatabaseUrl?.hostname ?? process.env.DATABASE_HOST;
const resolvedUser =
  (parsedDatabaseUrl?.username
    ? decodeURIComponent(parsedDatabaseUrl.username)
    : process.env.DATABASE_USER);
const resolvedPassword =
  (parsedDatabaseUrl?.password
    ? decodeURIComponent(parsedDatabaseUrl.password)
    : process.env.DATABASE_PASSWORD);
const resolvedDatabase =
  (parsedDatabaseUrl?.pathname
    ? parsedDatabaseUrl.pathname.replace(/^\//, '')
    : process.env.DATABASE_NAME);
const resolvedPort =
  parsedDatabaseUrl?.port
      ? Number(parsedDatabaseUrl.port)
      : process.env.DATABASE_PORT !== undefined
        ? Number(process.env.DATABASE_PORT)
        : undefined;

// Hosted databases such as Aiven require TLS, signed by their own CA.
const caCert = process.env.DB_CA_CERT?.replace(/\\n/g, '\n');

const adapter = new PrismaMariaDb({
  ssl: caCert ? { ca: caCert, rejectUnauthorized: true } : undefined,
  host: resolvedHost,
  user: resolvedUser,
  password: resolvedPassword,
  database: resolvedDatabase,
  port: Number.isFinite(resolvedPort) ? resolvedPort : undefined,
  connectionLimit: 5,
  allowPublicKeyRetrieval: getBooleanEnv(
    process.env.DB_ALLOW_PUBLIC_KEY_RETRIEVAL,
    true,
  ),
  rsaPublicKey: process.env.DB_RSA_PUBLIC_KEY,
  cachingRsaPublicKey: process.env.DB_CACHING_RSA_PUBLIC_KEY,
});
const prisma = new PrismaClient({ adapter });

export default prisma;
