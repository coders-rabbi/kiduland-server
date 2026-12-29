/* eslint-disable no-console */
import fs from 'fs';
import path from 'path';
import { URL } from 'url';

/**
 * Uploads are written to `process.cwd()/public/...` by `processUploads` and
 * served by `express.static('public')`, both of which are cwd-relative.
 * Resolving from `__dirname` instead would point at `<server>/dist/public` in
 * the compiled build and the unlink would always miss.
 */
const resolveUploadPath = (bucket: 'images' | 'files', storedPath: string): string | null => {
  try {
    // Stored values are absolute URLs, but tolerate a bare relative path too.
    const filename = path.basename(
      /^https?:\/\//i.test(storedPath) ? new URL(storedPath).pathname : storedPath,
    );

    if (!filename) return null;

    return path.resolve(process.cwd(), 'public', bucket, filename);
  } catch {
    return null;
  }
};

const removeUpload = (bucket: 'images' | 'files', storedPath: string): void => {
  const fullPath = resolveUploadPath(bucket, storedPath);

  if (!fullPath) {
    console.warn(`Could not resolve "${storedPath}" for deletion.`);
    return;
  }

  if (fs.existsSync(fullPath)) {
    fs.unlinkSync(fullPath);
  } else {
    console.warn(`${path.basename(fullPath)} not found.`);
  }
};

export const deleteImage = (imageUrl: string) => {
  try {
    removeUpload('images', imageUrl);
  } catch (err) {
    console.error('Error deleting file:', err);
  }
};

export const deleteFile = (filePath: string) => {
  try {
    removeUpload('files', filePath);
  } catch (err) {
    console.error('Error deleting file:', err);
  }
};