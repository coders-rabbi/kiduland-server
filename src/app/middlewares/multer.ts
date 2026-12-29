/* eslint-disable no-console */
/* eslint-disable @typescript-eslint/no-explicit-any */
import multer from 'multer';
import fs from 'fs/promises';
import path from 'path';
import sharp from 'sharp';
import { NextFunction, Request, Response } from 'express';
import AppError from '../errors/AppError';
import {
  ACCEPTED_FILE_TYPES,
  ACCEPTED_IMAGE_TYPES,
} from '../constant/acceptedTypes';

const storage = multer.memoryStorage();

// Matches any multipart field that represents a document upload:
// "document", "ideas[0][document]", "a.b.document", …
const DOCUMENT_FIELD_PATTERN = /document\]?$/i;

const fileFilter = function (req: any, file: any, cb: any) {
  const isDocument = DOCUMENT_FIELD_PATTERN.test(file.fieldname);
  const acceptedTypes = isDocument
    ? ACCEPTED_FILE_TYPES
    : ACCEPTED_IMAGE_TYPES;

  if (acceptedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(
      new AppError(
        400,
        `Unsupported file type for ${file.fieldname}. Only ${
          isDocument ? 'PDF, DOC or DOCX' : 'JPG, PNG, WEBP or other image'
        } files are accepted.`,
      ),
      false,
    );
  }
};

export const upload = multer({ storage, fileFilter, limits: { fileSize: 10 * 1024 * 1024 } });
export const fileUpload = multer({ storage, fileFilter, limits: { fileSize: 10 * 1024 * 1024 } });
export const imageUpload = multer({ storage, fileFilter, limits: { fileSize: 10 * 1024 * 1024 } });

const isDocumentField = (fieldname: string) =>
  DOCUMENT_FIELD_PATTERN.test(fieldname);

/**
 * Multer exposes uploaded files under three different shapes depending on how
 * the route was configured:
 *   - upload.single(field) -> req.file          (a single file)
 *   - upload.array(field)  -> req.files         (a flat array)
 *   - upload.fields([...]) -> req.files         (an object keyed by field name)
 *
 * The `fields` shape is an object, so `Array.isArray(req.files)` is false and a
 * naive array check silently discards every upload. Normalise all three into a
 * single flat array of files (field name lives on `file.fieldname`).
 */
const collectUploadedFiles = (req: Request): Express.Multer.File[] => {
  const { file, files } = req;

  if (Array.isArray(files)) return files;
  if (file) return [file];
  if (files && typeof files === 'object') {
    return Object.values(files).flat();
  }

  return [];
};

const setNestedValue = (target: any, fieldname: string, value: string) => {
  const parts = fieldname.replace(/\]/g, '').split(/[.[\]]/).filter(Boolean);
  let current = target;

  parts.forEach((part, index) => {
    if (index === parts.length - 1) {
      current[part] = value;
      return;
    }

    const nextPart = parts[index + 1];
    current[part] ??= /^\d+$/.test(nextPart) ? [] : {};
    current = current[part];
  });
};

export const processUploads = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const files = collectUploadedFiles(req);

    if (!files.length) {
      return next();
    }

    const publicRoot = path.join(process.cwd(), 'public');
    await fs.mkdir(path.join(publicRoot, 'images'), { recursive: true });
    await fs.mkdir(path.join(publicRoot, 'files'), { recursive: true });

    for (const file of files) {
      const timestamp = Date.now();
      const safeFieldname = file.fieldname.replace(/[^a-zA-Z0-9_-]/g, '-');
      const suffix = `${timestamp}-${Math.round(Math.random() * 1e9)}`;

      if (isDocumentField(file.fieldname)) {
        const filename = `${safeFieldname}-${suffix}${path.extname(file.originalname).toLowerCase()}`;
        await fs.writeFile(path.join(publicRoot, 'files', filename), file.buffer);
        file.filename = filename;
        setNestedValue(req.body, file.fieldname, `${req.protocol}://${req.get('host')}/files/${filename}`);
      } else {
        const filename = `${safeFieldname}-${suffix}.webp`;
        await sharp(file.buffer)
          .webp({ quality: 80 })
          .toFile(path.join(publicRoot, 'images', filename));
        file.filename = filename;
        setNestedValue(req.body, file.fieldname, `${req.protocol}://${req.get('host')}/images/${filename}`);
      }
    }

    next();
  } catch (error) {
    console.error('Image processing error:', error);
    res.status(500).json({
      success: false,
      message: 'Error processing the file',
    });
  }
};

export const uploadImages = processUploads;
