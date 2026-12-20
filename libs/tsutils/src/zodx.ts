import type { z } from 'zod'

// Types -----------------------------------------------------------------------
/** Discriminated validation outcome returned by `tryValidate`. */
export type ValidationResult<T> =
  | { readonly ok: true; readonly data: T }
  | { readonly ok: false; readonly error: string; readonly cause: z.ZodError }

// Helpers ---------------------------------------------------------------------
function formatZodError(error: z.ZodError): string {
  return error.issues
    .map((issue) => {
      const path = issue.path.join('.')
      return path ? `${path}: ${issue.message}` : issue.message
    })
    .join('; ')
}

// API -------------------------------------------------------------------------
/**
 * Validate `input` against `schema` without throwing, returning a typed result union.
 *
 * @param schema - Zod schema validating the unknown input.
 * @param input - Untrusted value to parse.
 * @returns Typed success payload or flattened human-readable validation error.
 */
export function tryValidate<T>(schema: z.ZodType<T>, input: unknown): ValidationResult<T> {
  const parsed = schema.safeParse(input)
  if (parsed.success) {
    return { ok: true, data: parsed.data }
  }
  return {
    ok: false,
    error: formatZodError(parsed.error),
    cause: parsed.error,
  }
}
