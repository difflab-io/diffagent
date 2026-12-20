import { z } from 'zod'

// Schemas ---------------------------------------------------------------------
/** Uniform error response envelope returned on all 4xx and 5xx API failures. */
export const apiErrorResponseSchema = z.strictObject({
  error: z.strictObject({
    code: z.enum([
      'invalid_input',
      'not_found',
      'provider_unconfigured',
      'upstream_error',
      'internal_error',
    ]),
    message: z.string().min(1),
  }),
})

// Types -----------------------------------------------------------------------
export type ApiErrorResponseDto = z.infer<typeof apiErrorResponseSchema>
