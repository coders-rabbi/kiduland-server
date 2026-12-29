import fs from 'fs';
import path from 'path';
import configs from '../configs';
import { usesCloudStorage } from './storage';

/** Creates the upload folders, only when uploads are kept on this server's disk. */
export const ensureUploadDirs = () => {
  // Vercel's disk is read-only: creating a folder there would stop the server from starting
  if (usesCloudStorage || configs.isVercel) return;

  for (const folder of ['files', 'images', 'videos']) {
    fs.mkdirSync(path.join(process.cwd(), 'public', folder), { recursive: true });
  }
};
