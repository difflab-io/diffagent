import {
  channelKindSchema,
  metricsGranularitySchema,
  metricsResponseSchema,
  sessionDetailSchema,
  sessionSummarySchema,
} from 'diffagent-db'
import { z } from 'zod'

// Schemas ---------------------------------------------------------------------
/** Query parameters accepted by `GET /api/bots/:botId/sessions`. */
export const sessionListQuerySchema = z.object({
  channel: channelKindSchema.optional(),
  q: z.string().optional(),
})

/** Response DTO for `GET /api/bots/:botId/sessions`. */
export const sessionListResponseSchema = z.strictObject({
  sessions: z.array(sessionSummarySchema),
})

/** Response DTO for `GET /api/bots/:botId/sessions/:sessionId`. */
export const sessionDetailResponseSchema = z.strictObject({
  session: sessionDetailSchema,
})

/** Query parameters accepted by unified Difflab-aligned `GET /api/metrics`. */
export const metricsRouteQuerySchema = z.object({
  botId: z.string().min(1).optional(),
  channel: channelKindSchema.optional(),
  model: z.string().min(1).optional(),
  granularity: metricsGranularitySchema.optional().default('week'),
  from: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}/, 'from must be YYYY-MM-DD')
    .optional(),
  to: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}/, 'to must be YYYY-MM-DD')
    .optional(),
  format: z.enum(['json', 'csv']).optional().default('json'),
})

export { metricsResponseSchema }

// Types -----------------------------------------------------------------------
export type SessionListQueryDto = z.infer<typeof sessionListQuerySchema>
export type SessionListResponseDto = z.infer<typeof sessionListResponseSchema>
export type SessionDetailResponseDto = z.infer<typeof sessionDetailResponseSchema>
export type MetricsRouteQueryDto = z.infer<typeof metricsRouteQuerySchema>
