import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import AdmZip from 'adm-zip';
import prisma from '../../../db/db.config';
import configs from '../../configs';
import AppError from '../../errors/AppError';
import { logAdminActivity } from '../../utils/adminActivity';
import { TUploadGame } from './admin-game.validation';

/** Unpacked size limit for one game (guards against zip bombs). */
const MAX_UNPACKED_BYTES = 500 * 1024 * 1024;
const MAX_ENTRIES = 5000;
const IGNORED = /(^|\/)(__MACOSX\/|\.DS_Store$|Thumbs\.db$)/i;

const THUMBNAIL_EXTENSIONS: Record<string, string> = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'image/avif': '.avif',
  'image/svg+xml': '.svg',
};

export type GameFiles = {
  zip?: Express.Multer.File;
  files?: Express.Multer.File[];
  thumbnail?: Express.Multer.File;
};

/**
 * Turns an archive or browser path into a safe relative path inside the game
 * folder, or null to skip it. Rejects anything that could escape the folder.
 */
const safeRelativePath = (raw: string): string | null => {
  const normalized = raw.replace(/\\/g, '/').replace(/^\.\/+/, '');
  if (!normalized || normalized.endsWith('/') || IGNORED.test(normalized)) return null;
  const parts = normalized.split('/');
  if (
    normalized.startsWith('/') ||
    /^[a-zA-Z]:/.test(normalized) ||
    parts.some((part) => part === '..' || part === '' || part.includes('\0'))
  ) {
    throw new AppError(400, `Unsafe file path in the upload: ${raw}`);
  }
  return parts.join('/');
};

/**
 * A zip of a folder often has everything under one top folder
 * ("my-game/index.html"); drop that folder so index.html sits at the root.
 */
const stripSharedTopFolder = (paths: string[]): ((p: string) => string) => {
  if (paths.some((p) => p.toLowerCase() === 'index.html')) return (p) => p;
  const tops = new Set(paths.map((p) => (p.includes('/') ? p.split('/')[0] : '')));
  const [top] = [...tops];
  if (tops.size === 1 && top && paths.some((p) => p.toLowerCase() === `${top}/index.html`.toLowerCase())) {
    return (p) => p.slice(top.length + 1);
  }
  return (p) => p;
};

const writeFile = async (root: string, relative: string, data: Buffer | string) => {
  const target = path.join(root, relative);
  // Belt and braces: the resolved path must stay inside the game folder
  if (!path.resolve(target).startsWith(path.resolve(root) + path.sep)) {
    throw new AppError(400, `Unsafe file path in the upload: ${relative}`);
  }
  await fs.promises.mkdir(path.dirname(target), { recursive: true });
  await fs.promises.writeFile(target, data);
};

const unpackZip = async (zipFile: Express.Multer.File, stagingDir: string) => {
  let zip: AdmZip;
  try {
    zip = new AdmZip(zipFile.path);
  } catch {
    throw new AppError(400, 'The .zip file could not be opened');
  }
  const entries = zip
    .getEntries()
    .filter((entry) => !entry.isDirectory)
    .map((entry) => ({ entry, rel: safeRelativePath(entry.entryName) }))
    .filter((item): item is { entry: AdmZip.IZipEntry; rel: string } => item.rel !== null);

  if (entries.length > MAX_ENTRIES) throw new AppError(400, 'The game has too many files');
  const total = entries.reduce((sum, { entry }) => sum + entry.header.size, 0);
  if (total > MAX_UNPACKED_BYTES) throw new AppError(413, 'The unpacked game is too large');

  const strip = stripSharedTopFolder(entries.map(({ rel }) => rel));
  for (const { entry, rel } of entries) {
    const target = strip(rel);
    if (target) await writeFile(stagingDir, target, entry.getData());
  }
};

const copyFolderFiles = async (files: Express.Multer.File[], stagingDir: string) => {
  const items = files
    .map((file) => ({ file, rel: safeRelativePath(file.originalname) }))
    .filter((item): item is { file: Express.Multer.File; rel: string } => item.rel !== null);
  const strip = stripSharedTopFolder(items.map(({ rel }) => rel));
  for (const { file, rel } of items) {
    const target = strip(rel);
    if (target) await writeFile(stagingDir, target, await fs.promises.readFile(file.path));
  }
};

/** rename() fails across drives; fall back to copy + delete. */
const moveDir = async (from: string, to: string) => {
  try {
    await fs.promises.rename(from, to);
  } catch {
    await fs.promises.cp(from, to, { recursive: true, errorOnExist: true, force: false });
    await fs.promises.rm(from, { recursive: true, force: true });
  }
};

const uploadGame = async (payload: TUploadGame, files: GameFiles, adminId?: string) => {
  // The website serves games from its own public/games folder, which Vercel cannot write to
  if (configs.isVercel) {
    throw new AppError(
      503,
      'Games cannot be uploaded on the live server. Upload it on your computer, then deploy the website.',
    );
  }
  const { categorySlug, slug, meta } = payload;
  if (!files.zip && !files.files?.length) {
    throw new AppError(400, 'Add the game as a .zip file or as its folder');
  }

  const categoryDir = path.join(configs.gamesDir, categorySlug);
  const gameDir = path.join(categoryDir, slug);
  const categoryExists = fs.existsSync(categoryDir);
  if (!categoryExists && !payload.newCategoryName) {
    throw new AppError(400, `There is no "${categorySlug}" category; name it to create it`);
  }
  if (fs.existsSync(gameDir)) {
    throw new AppError(409, `A game folder "${categorySlug}/${slug}" already exists`);
  }
  const existing = await prisma.game.findUnique({
    where: { categorySlug_slug: { categorySlug, slug } },
    select: { id: true },
  });
  if (existing) throw new AppError(409, `A game "${categorySlug}/${slug}" was already uploaded`);

  // Build the folder outside the library, then move it in whole
  const stagingDir = path.join(os.tmpdir(), 'kiduland-uploads', `game-${crypto.randomUUID()}`);
  try {
    await fs.promises.mkdir(stagingDir, { recursive: true });
    if (files.zip) await unpackZip(files.zip, stagingDir);
    else await copyFolderFiles(files.files ?? [], stagingDir);

    if (!fs.existsSync(path.join(stagingDir, 'index.html'))) {
      throw new AppError(400, 'The game needs an index.html at the top of its folder');
    }

    // The form's details win over any game.json that came with the files
    await writeFile(stagingDir, 'game.json', `${JSON.stringify(meta, null, 2)}\n`);
    if (files.thumbnail) {
      const ext = THUMBNAIL_EXTENSIONS[files.thumbnail.mimetype] ?? '.png';
      await writeFile(stagingDir, `thumbnail${ext}`, await fs.promises.readFile(files.thumbnail.path));
    }

    await fs.promises.mkdir(categoryDir, { recursive: true });
    if (!categoryExists && payload.newCategoryName) {
      await writeFile(
        categoryDir,
        'category.json',
        `${JSON.stringify({ name: payload.newCategoryName }, null, 2)}\n`,
      );
    }
    await moveDir(stagingDir, gameDir);
  } finally {
    await fs.promises.rm(stagingDir, { recursive: true, force: true }).catch(() => undefined);
  }

  const playUrl = `/games/${categorySlug}/${slug}/index.html`;
  try {
    await prisma.game.create({
      data: {
        title: meta.title,
        slug,
        categorySlug,
        description: meta.description,
        orientation: meta.orientation,
        howToPlay: meta.howToPlay,
        tags: meta.tags,
        playUrl,
        hasThumbnail: Boolean(files.thumbnail),
        uploadedById: adminId,
      },
    });
  } catch (error) {
    // Keep disk and database in step
    await fs.promises.rm(gameDir, { recursive: true, force: true }).catch(() => undefined);
    throw error;
  }

  await logAdminActivity('game', `Game uploaded: ${meta.title}`, `${categorySlug}/${slug}`, adminId);
  return { categorySlug, slug, playUrl };
};

export const AdminGameService = { uploadGame };
