import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { Request } from 'express';
import {
  DeleteObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import configs from '../configs';
import AppError from '../errors/AppError';

/**
 * Where uploaded images and videos live.
 *
 * With the S3_* variables set, files go to that bucket (Cloudflare R2, Amazon
 * S3 or any S3-compatible service). Without them they go to ./public on disk,
 * which only suits a computer or server that keeps its files: Vercel's disk is
 * read-only, so there the bucket is required.
 *
 * The database stores a file's key ("videos/lesson-1.mp4"), never its full
 * address, so the files can move to another domain by changing one variable.
 */

const PUBLIC_DIR = path.join(process.cwd(), 'public');
/** A browser must start its direct upload within this time. */
const UPLOAD_URL_SECONDS = 60 * 60;

const { bucket, publicUrl, endpoint, region, accessKeyId, secretAccessKey } = configs.s3;

const client =
  bucket && publicUrl && accessKeyId && secretAccessKey
    ? new S3Client({
        region,
        endpoint,
        // Bucket in the path, not the host name: works on every S3-compatible service
        forcePathStyle: Boolean(endpoint),
        credentials: { accessKeyId, secretAccessKey },
        // The SDK's default checksum is computed for an empty body in a signed
        // upload address, which makes the browser's upload fail
        requestChecksumCalculation: 'WHEN_REQUIRED',
        responseChecksumValidation: 'WHEN_REQUIRED',
      })
    : null;

export const usesCloudStorage = client !== null;

/** Call before accepting an upload: a clear message instead of a disk error. */
export const assertStorageReady = () => {
  if (!client && configs.isVercel) {
    throw new AppError(503, 'File storage is not set up on the server yet (S3_* settings are missing)');
  }
};

/** "videos", "lesson", ".mp4" -> "videos/lesson-<time>-<random>.mp4" */
export const newFileKey = (folder: string, prefix: string, extension: string) =>
  `${folder}/${prefix}-${Date.now()}-${crypto.randomBytes(6).toString('hex')}${extension}`;

export const saveFile = async (key: string, data: Buffer, contentType: string) => {
  assertStorageReady();
  if (client) {
    await client.send(
      new PutObjectCommand({ Bucket: bucket, Key: key, Body: data, ContentType: contentType }),
    );
    return;
  }
  const target = path.join(PUBLIC_DIR, key);
  await fs.promises.mkdir(path.dirname(target), { recursive: true });
  await fs.promises.writeFile(target, data);
};

/** The key inside a stored value; older rows hold a full address instead of a key. */
const keyOf = (stored: string) => {
  if (!/^https?:\/\//i.test(stored)) return stored;
  const base = `${publicUrl}/`;
  const value = publicUrl && stored.startsWith(base) ? stored.slice(base.length) : new URL(stored).pathname;
  return decodeURIComponent(value).replace(/^\/+/, '');
};

/** Deletes a stored file. Never throws: a leftover file must not fail the request. */
export const removeFile = async (stored: string) => {
  try {
    const key = keyOf(stored);
    if (client) {
      await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
      return;
    }
    const target = path.resolve(PUBLIC_DIR, key);
    if (target.startsWith(PUBLIC_DIR + path.sep)) await fs.promises.rm(target, { force: true });
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error(`Could not delete the file "${stored}":`, error);
  }
};

/** Address a browser can open. */
export const fileUrl = (req: Request, stored: string) => {
  if (/^https?:\/\//i.test(stored)) return stored;
  return client ? `${publicUrl}/${stored}` : `${req.protocol}://${req.get('host')}/${stored}`;
};

/**
 * A short-lived address the browser can PUT one file to, straight into the
 * bucket. Null without a bucket: the file then goes through this server.
 */
export const createUploadUrl = async (key: string, contentType: string, size: number) => {
  assertStorageReady();
  if (!client) return null;
  return getSignedUrl(
    client,
    new PutObjectCommand({ Bucket: bucket, Key: key, ContentType: contentType, ContentLength: size }),
    // Signed, so the address accepts only a file of this type and size
    { expiresIn: UPLOAD_URL_SECONDS, signableHeaders: new Set(['content-type', 'content-length', 'host']) },
  );
};

/** Size and type of a file in the bucket, or null if it is not there. */
export const findFile = async (key: string) => {
  if (!client) return null;
  try {
    const head = await client.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
    return { size: head.ContentLength ?? 0, contentType: head.ContentType ?? '' };
  } catch (error) {
    if ((error as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode === 404) return null;
    throw error;
  }
};
