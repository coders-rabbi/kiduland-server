import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import multer from 'multer';
import { RequestHandler } from 'express';
import AppError from '../errors/AppError';
import { ACCEPTED_IMAGE_TYPES } from '../constant/acceptedTypes';

/**
 * Disk-based uploads for large files (lesson videos, game packages). The
 * memory-based `upload` in ./multer.ts stays for small images.
 */

export const VIDEOS_DIR = path.join(process.cwd(), 'public', 'videos');
export const UPLOAD_TMP_DIR = path.join(os.tmpdir(), 'kiduland-uploads');

/** Below 2 GB so the size fits the INT column. */
export const MAX_VIDEO_BYTES = 2000 * 1024 * 1024;
export const MAX_GAME_FILE_BYTES = 200 * 1024 * 1024;
export const MAX_GAME_FILES = 2000;

const ACCEPTED_VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/quicktime'];
const VIDEO_EXTENSIONS: Record<string, string> = {
  'video/mp4': '.mp4',
  'video/webm': '.webm',
  'video/quicktime': '.mov',
};

const uniqueName = (prefix: string, ext: string) =>
  `${prefix}-${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;

const videoStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    fs.mkdirSync(VIDEOS_DIR, { recursive: true });
    cb(null, VIDEOS_DIR);
  },
  filename: (_req, file, cb) =>
    cb(null, uniqueName('lesson', VIDEO_EXTENSIONS[file.mimetype] ?? '.mp4')),
});

export const videoUpload = multer({
  storage: videoStorage,
  limits: { fileSize: MAX_VIDEO_BYTES, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (ACCEPTED_VIDEO_TYPES.includes(file.mimetype)) return cb(null, true);
    cb(new AppError(400, 'Only MP4, WebM or MOV videos are accepted.'));
  },
});

const tmpStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    fs.mkdirSync(UPLOAD_TMP_DIR, { recursive: true });
    cb(null, UPLOAD_TMP_DIR);
  },
  filename: (_req, _file, cb) => cb(null, uniqueName('game', '.part')),
});

const isZip = (file: Express.Multer.File) =>
  file.originalname.toLowerCase().endsWith('.zip');

export const gameUpload = multer({
  storage: tmpStorage,
  // Keep "assets/img/a.png" in originalname for folder uploads
  preservePath: true,
  limits: { fileSize: MAX_GAME_FILE_BYTES, files: MAX_GAME_FILES + 2 },
  fileFilter: (_req, file, cb) => {
    if (file.fieldname === 'thumbnail' && !ACCEPTED_IMAGE_TYPES.includes(file.mimetype)) {
      return cb(new AppError(400, 'The thumbnail must be an image.'));
    }
    if (file.fieldname === 'zip' && !isZip(file)) {
      return cb(new AppError(400, 'The game package must be a .zip file.'));
    }
    cb(null, true);
  },
}).fields([
  { name: 'zip', maxCount: 1 },
  { name: 'files', maxCount: MAX_GAME_FILES },
  { name: 'thumbnail', maxCount: 1 },
]);

const MULTER_MESSAGES: Partial<Record<multer.ErrorCode, string>> = {
  LIMIT_FILE_SIZE: 'A file is larger than the upload limit.',
  LIMIT_FILE_COUNT: 'Too many files in one upload.',
  LIMIT_UNEXPECTED_FILE: 'Unexpected file field in the upload.',
};

/** Runs a multer middleware and turns its errors into clear 4xx responses. */
export const runUpload =
  (middleware: RequestHandler): RequestHandler =>
  (req, res, next) =>
    middleware(req, res, (error?: unknown) => {
      if (!error) return next();
      if (error instanceof multer.MulterError) {
        const status = error.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
        return next(new AppError(status, MULTER_MESSAGES[error.code] ?? error.message));
      }
      next(error);
    });

/** Deletes files multer wrote, e.g. after a failed request. Never throws. */
export const removeUploadedFiles = async (files: (Express.Multer.File | undefined)[]) => {
  await Promise.all(
    files
      .filter((file): file is Express.Multer.File => Boolean(file?.path))
      .map((file) => fs.promises.rm(file.path, { force: true }).catch(() => undefined)),
  );
};

/** Removes a stored lesson video given its public URL. Never throws. */
export const deleteVideo = async (videoUrl: string) => {
  try {
    const name = path.basename(new URL(videoUrl, 'http://x').pathname);
    if (name) await fs.promises.rm(path.join(VIDEOS_DIR, name), { force: true });
  } catch {
    // Nothing to remove
  }
};
