import { defineModel } from 'tsutils/model'
import { z } from 'zod'
import { channelKindSchema } from './common.js'

// Schemas ---------------------------------------------------------------------
/** Difflab-aligned rollup granularity (`day`, `week`, `month`, `year`). */
export const metricsGranularitySchema = z.enum(['day', 'week', 'month', 'year'])

/** Difflab-aligned numeric counters stored in totals, buckets, and channel breakdowns. */
export const metricsCountersSchema = z.strictObject({
  runs: z.number().default(0),
  succeeded: z.number().default(0),
  failed: z.number().default(0),
  cancelled: z.number().default(0),
  durationMs: z.number().default(0),
  tokensInput: z.number().default(0),
  tokensOutput: z.number().default(0),
  tokensCached: z.number().default(0),
  costUsdMicros: z.number().default(0),
  custom: z.record(z.string(), z.number()).default({}),
})

/** Difflab-aligned per-model token and cost usage row. */
export const modelUsageSchema = z.strictObject({
  harness: z.string().nullable().default(null),
  model: z.string().min(1),
  tokensInput: z.number().int().nonnegative().default(0),
  tokensOutput: z.number().int().nonnegative().default(0),
  tokensCached: z.number().int().nonnegative().default(0),
  costUsdMicros: z.number().int().nonnegative().default(0),
  calls: z.number().int().positive().default(1),
})

/** Recent agent run record returned alongside scoped metrics. */
export const agentRunSummarySchema = z.strictObject({
  id: z.string().min(1),
  botId: z.string().min(1),
  sessionId: z.string().min(1),
  channel: channelKindSchema,
  model: z.string().min(1),
  status: z.enum(['succeeded', 'failed', 'cancelled']),
  durationMs: z.number().int().nonnegative(),
  tokensInput: z.number().int().nonnegative(),
  tokensOutput: z.number().int().nonnegative(),
  tokensCached: z.number().int().nonnegative(),
  costUsdMicros: z.number().int().nonnegative(),
  startedAt: z.string(),
})

/** Top connector tool invocation summary inside scoped metrics. */
export const topToolMetricSchema = z.strictObject({
  tool: z.string().min(1),
  calls: z.number().int().nonnegative(),
  p50DurationMs: z.number().int().nonnegative(),
  errorRate: z.number().min(0).max(1),
})

/** Query input for unified Difflab-aligned `GET /api/metrics`. */
export const metricsQuerySchema = z.strictObject({
  botId: z.string().min(1).optional(),
  channel: channelKindSchema.optional(),
  model: z.string().min(1).optional(),
  granularity: metricsGranularitySchema.default('week'),
  from: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}/, 'from must be YYYY-MM-DD')
    .optional(),
  to: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}/, 'to must be YYYY-MM-DD')
    .optional(),
  format: z.enum(['json', 'csv']).default('json'),
})

/** Response DTO for unified Difflab-aligned `GET /api/metrics`. */
export const metricsResponseSchema = z.strictObject({
  granularity: metricsGranularitySchema,
  scope: z.strictObject({
    botId: z.string().nullable(),
    channel: channelKindSchema.nullable(),
    model: z.string().nullable(),
  }),
  availableModels: z.array(z.string()),
  totals: metricsCountersSchema,
  buckets: z.array(
    z.strictObject({
      bucketStart: z.string(),
      counters: metricsCountersSchema,
    }),
  ),
  byChannel: z.array(
    z.strictObject({
      channel: channelKindSchema,
      counters: metricsCountersSchema,
    }),
  ),
  modelUsage: z.array(modelUsageSchema),
  topTools: z.array(topToolMetricSchema),
  recentRuns: z.array(agentRunSummarySchema),
})

// Types -----------------------------------------------------------------------
export type MetricsGranularity = z.infer<typeof metricsGranularitySchema>
export type MetricsCounters = z.infer<typeof metricsCountersSchema>
export type ModelUsage = z.infer<typeof modelUsageSchema>
export type AgentRunSummary = z.infer<typeof agentRunSummarySchema>
export type TopToolMetric = z.infer<typeof topToolMetricSchema>
export type MetricsQuery = z.infer<typeof metricsQuerySchema>
export type MetricsResponseDto = z.infer<typeof metricsResponseSchema>

// API -------------------------------------------------------------------------
/** Domain model definition for Difflab-aligned `AgentRunSummary` records. */
export const AgentRunModel = defineModel({
  schema: agentRunSummarySchema,
})

/** Domain model definition for scoped `MetricsResponseDto` payloads. */
export const MetricsResponseModel = defineModel({
  schema: metricsResponseSchema,
})
