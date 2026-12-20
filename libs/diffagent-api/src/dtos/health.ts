import { z } from 'zod'

// Schemas ---------------------------------------------------------------------
/** Response DTO returned by `GET /api/health`. */
export const healthResponseSchema = z.strictObject({
  status: z.literal('ok'),
  version: z.string().min(1),
  homeDir: z.string().min(1),
  testingEnabled: z.boolean(),
})

// Types -----------------------------------------------------------------------
export type HealthResponseDto = z.infer<typeof healthResponseSchema>
