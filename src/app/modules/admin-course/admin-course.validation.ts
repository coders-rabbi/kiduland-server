import { z } from 'zod';
import { MAX_VIDEO_BYTES, VIDEO_EXTENSIONS } from '../../middlewares/mediaUpload';

const AGE_GROUP = /^\d{1,2}-\d{1,2}$/;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** A choice from the form's lists. The lists live in the admin form, so any short text is fine. */
const choice = (label: string) =>
  z.string({ message: `${label} is required` }).trim().min(1, `${label} is required`).max(100);

/** Optional text: an empty box is stored as null. */
const optionalText = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `${label} is too long`)
    .transform((value) => value || null);

/** An array, or the same array as JSON text (multipart forms only carry text). */
const tagList = z.preprocess((value) => {
  if (typeof value !== 'string') return value;
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
}, z.array(z.string().trim().min(1).max(40), { message: 'Tags must be a list' }).max(20, 'Use up to 20 tags'));

const courseFields = {
  title: z
    .string({ message: 'Title is required' })
    .trim()
    .min(3, 'Title must be at least 3 characters')
    .max(100, 'Title is too long'),
  slug: z
    .string({ message: 'Web address is required' })
    .max(100, 'Web address is too long')
    .regex(SLUG, 'Web address can only have lowercase letters, numbers and dashes'),
  shortDescription: z
    .string({ message: 'Short description is required' })
    .trim()
    .min(20, 'Short description must be at least 20 characters')
    .max(160, 'Short description is too long'),
  about: optionalText(10000, 'About this course').optional(),
  category: choice('Category'),
  ageGroup: z
    .string({ message: 'Age group is required' })
    .regex(AGE_GROUP, 'Age group looks like "8-10"'),
  type: choice('Type'),
  language: choice('Language'),
  tags: tagList,
  seoTitle: optionalText(100, 'Search title').optional(),
  seoDescription: optionalText(160, 'Search description').optional(),
  status: z.enum(['draft', 'published']),
};

// Multipart: every field arrives as text; processUploads adds the `thumbnail` image URL afterwards.
const createCourseValidation = z.object({
  body: z.object({
    ...courseFields,
    tags: courseFields.tags.default([]),
    status: courseFields.status.default('draft'),
    thumbnail: z.string().url().optional(),
  }),
});

const updateCourseValidation = z.object({
  body: z
    .object(courseFields)
    .partial()
    .refine((body) => Object.keys(body).length > 0, 'Nothing to update'),
});

const createLessonBody = z.object({
  title: z
    .string({ message: 'Lesson title is required' })
    .trim()
    .min(2, 'Lesson title is too short')
    .max(191, 'Lesson title is too long'),
  description: z.string().trim().max(5000).optional(),
  isFreePreview: z
    .union([z.boolean(), z.enum(['true', 'false'])])
    .optional()
    .transform((value) => value === true || value === 'true'),
  durationSeconds: z.coerce.number().int().min(0).max(86400).optional(),
  // Only after a direct upload to the bucket: the key from the upload-url request
  videoKey: z
    .string()
    .regex(/^videos\/lesson-\d+-[0-9a-f]+\.(mp4|webm|mov)$/, 'Unknown video')
    .optional(),
  fileName: z.string().trim().min(1).max(191).optional(),
});

const createUploadUrlValidation = z.object({
  body: z.object({
    contentType: z
      .string({ message: 'Video type is required' })
      .refine((type) => type in VIDEO_EXTENSIONS, 'Only MP4, WebM or MOV videos are accepted.'),
    size: z
      .number({ message: 'Video size is required' })
      .int()
      .positive()
      .max(MAX_VIDEO_BYTES, 'The video is larger than the upload limit.'),
  }),
});

export type TCreateCourse = z.infer<typeof createCourseValidation>['body'];
export type TUpdateCourse = z.infer<typeof updateCourseValidation>['body'];
export type TCreateLesson = z.infer<typeof createLessonBody>;

export const AdminCourseValidation = {
  createCourseValidation,
  updateCourseValidation,
  createLessonBody,
  createUploadUrlValidation,
};
