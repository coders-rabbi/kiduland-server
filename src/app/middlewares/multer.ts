/* eslint-disable no-console */
/* eslint-disable @typescript-eslint/no-explicit-any */
import multer from 'multer';
import path from 'path';
import sharp from 'sharp';
import { NextFunction, Request, Response } from 'express';
import AppError from '../errors/AppError';
import {
  ACCEPTED_FILE_TYPES,
  ACCEPTED_IMAGE_TYPES,
} from '../constant/acceptedTypes';
import { assertStorageReady, newFileKey, saveFile } from '../utils/storage';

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

/**
 * Stores the uploaded files and puts each one's storage key ("images/x.webp")
 * in req.body under its field name. Turn a key into an address with fileUrl().
 */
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

    assertStorageReady();

    for (const file of files) {
      const safeFieldname = file.fieldname.replace(/[^a-zA-Z0-9_-]/g, '-');

      if (isDocumentField(file.fieldname)) {
        const key = newFileKey('files', safeFieldname, path.extname(file.originalname).toLowerCase());
        await saveFile(key, file.buffer, file.mimetype);
        file.filename = path.basename(key);
        setNestedValue(req.body, file.fieldname, key);
      } else {
        const key = newFileKey('images', safeFieldname, '.webp');
        await saveFile(key, await sharp(file.buffer).webp({ quality: 80 }).toBuffer(), 'image/webp');
        file.filename = path.basename(key);
        setNestedValue(req.body, file.fieldname, key);
      }
    }

    next();
  } catch (error) {
    if (error instanceof AppError) return next(error);
    console.error('Image processing error:', error);
    res.status(500).json({
      success: false,
      message: 'Error processing the file',
    });
  }
};

export const uploadImages = processUploads;
