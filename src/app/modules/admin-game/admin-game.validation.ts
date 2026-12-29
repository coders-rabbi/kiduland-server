import { z } from 'zod';

export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const slug = (label: string) =>
  z
    .string({ message: `${label} is required` })
    .trim()
    .min(1, `${label} is required`)
    .max(60, `${label} is too long`)
    .regex(SLUG_PATTERN, `${label}: use lowercase letters, numbers and dashes`);

/** What goes into the game's game.json (read by the website's game library). */
export const gameMetaSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(191),
  description: z.string().trim().min(1, 'Description is required').max(5000),
  orientation: z.enum(['portrait', 'landscape']).optional(),
  howToPlay: z.array(z.string().trim().min(1).max(500)).min(1, 'Add at least one how-to-play step').max(30),
  tags: z.array(z.string().trim().min(1).max(40)).max(30).default([]),
});

// Multipart text fields; `meta` is JSON text.
export const uploadGameBody = z.object({
  categorySlug: slug('Category'),
  newCategoryName: z.string().trim().min(1).max(60).optional(),
  slug: slug('Folder name'),
  meta: z
    .string({ message: 'Game details are required' })
    .transform((text, ctx) => {
      try {
        return JSON.parse(text) as unknown;
      } catch {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Game details are not valid JSON' });
        return z.NEVER;
      }
    })
    .pipe(gameMetaSchema),
});

export type TUploadGame = z.infer<typeof uploadGameBody>;
export type TGameMeta = z.infer<typeof gameMetaSchema>;
