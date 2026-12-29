import { z, ZodTypeAny } from 'zod';

/**
 * Schema helper for columns declared as `String?` in Prisma.
 *
 * Multipart forms submit every input, so a field the user never touched
 * arrives as `""`, not `undefined`. `.optional()` only tolerates `undefined`,
 * and rules such as `.min(1)` / `.email()` / `.url()` reject `""` with a
 * generic "String must contain at least 1 character(s)" — which surfaces in
 * the dashboard as a toast that looks unrelated to what the user filled in.
 *
 * Normalised behaviour:
 *   undefined  -> undefined  (key omitted; an existing row value is untouched)
 *   ""         -> null       (key explicitly cleared)
 *   "  abc  "  -> "abc"      (trimmed)
 *
 * `format` is applied only to non-empty values, so an optional email or URL
 * column may legitimately be left blank.
 */
export const optionalText = (format?: ZodTypeAny) =>
  z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? null : value),
    z.union([format ?? z.string().trim(), z.null()]).optional(),
  );

/** True when at least one of `keys` holds a non-empty string. */
export const hasNonEmptyValue = (
  body: Record<string, unknown>,
  keys: readonly string[],
): boolean =>
  keys.some((key) => {
    const value = body[key];
    return typeof value === 'string' && value.trim().length > 0;
  });

/**
 * Rejects an otherwise-valid payload in which every listed field is blank.
 *
 * The failure is reported against `errorPath` rather than the form root so the
 * dashboard can render it inline under the offending input (and switch to the
 * language tab that owns it) instead of only showing a generic toast.
 */
export const requireAnyOf = <T extends ZodTypeAny>(
  schema: T,
  keys: readonly string[],
  message: string,
  errorPath: string,
) =>
  schema.superRefine((body, ctx) => {
    if (!hasNonEmptyValue(body as Record<string, unknown>, keys)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [errorPath],
        message,
      });
    }
  });
