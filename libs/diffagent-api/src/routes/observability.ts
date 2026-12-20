import { Hono } from 'hono'
import { describeRoute, validator } from 'hono-openapi'
import {
  apiErrorResponseSchema,
  metricsResponseSchema,
  metricsRouteQuerySchema,
  sessionDetailResponseSchema,
  sessionListQuerySchema,
  sessionListResponseSchema,
} from '../dtos/index.js'
import { annotateWideEvent } from 'tsutils/server/logging'
import type { ApiEnv } from '../env.js'
import { handleValidationFailure } from '../middleware/index.js'
import { formatMetricsCsv, type ObservabilityService } from '../services/index.js'
import { jsonDoc } from './docs.js'

// API -------------------------------------------------------------------------
/**
 * Create session exploration routes mounted under `/api/bots`.
 *
 * @param observability - Observability domain service.
 * @returns Hono sub-router with `GET /:botId/sessions` and `GET /:botId/sessions/:sessionId`.
 */
export function createSessionRoutes(observability: ObservabilityService): Hono<ApiEnv> {
  const router = new Hono<ApiEnv>()

  router.get(
    '/:botId/sessions',
    describeRoute({
      operationId: 'listBotSessions',
      summary: 'List multi-channel sessions for a bot with optional channel and text search',
      responses: {
        200: jsonDoc('Matching session summaries', sessionListResponseSchema),
        400: jsonDoc('Invalid query or bot slug', apiErrorResponseSchema),
        404: jsonDoc('Bot not found', apiErrorResponseSchema),
      },
    }),
    validator('query', sessionListQuerySchema, handleValidationFailure),
    async (c) => {
      const botId = c.req.param('botId') ?? ''
      const query = c.req.valid('query')
      const sessions = await observability.listSessions(botId, {
        channel: query.channel,
        query: query.q,
      })
      annotateWideEvent({
        bot_id: botId,
        channel: query.channel ?? 'all',
        session_count: sessions.length,
      })
      return c.json({ sessions })
    },
  )

  router.get(
    '/:botId/sessions/:sessionId',
    describeRoute({
      operationId: 'getBotSession',
      summary: 'Fetch full transcript and execution steps for one session',
      responses: {
        200: jsonDoc('Session transcript detail', sessionDetailResponseSchema),
        400: jsonDoc('Invalid bot slug', apiErrorResponseSchema),
        404: jsonDoc('Session not found', apiErrorResponseSchema),
      },
    }),
    async (c) => {
      const botId = c.req.param('botId') ?? ''
      const sessionId = c.req.param('sessionId') ?? ''
      const session = await observability.getSessionOrThrow(botId, sessionId)
      annotateWideEvent({ bot_id: botId, session_id: sessionId })
      return c.json({ session })
    },
  )

  return router
}

/**
 * Create the unified Difflab-aligned `/api/metrics` route supporting JSON and CSV output.
 *
 * @param observability - Observability domain service.
 * @returns Hono sub-router mounted at `/api/metrics`.
 */
export function createMetricsRoutes(observability: ObservabilityService): Hono<ApiEnv> {
  const router = new Hono<ApiEnv>()

  router.get(
    '/',
    describeRoute({
      operationId: 'queryMetrics',
      summary:
        'Query Difflab-aligned agent metrics counters, buckets, and model usage (JSON or CSV)',
      responses: {
        200: jsonDoc('Scoped metrics response', metricsResponseSchema),
        400: jsonDoc('Invalid metrics filter query', apiErrorResponseSchema),
      },
    }),
    validator('query', metricsRouteQuerySchema, handleValidationFailure),
    async (c) => {
      const query = c.req.valid('query')
      const metrics = await observability.queryMetrics(query)
      annotateWideEvent({
        bot_id: query.botId ?? 'all',
        granularity: metrics.granularity,
        format: query.format,
        runs: metrics.totals.runs,
      })

      if (query.format === 'csv') {
        const csv = formatMetricsCsv(metrics)
        return new Response(csv, {
          status: 200,
          headers: {
            'content-type': 'text/csv; charset=utf-8',
            'content-disposition': `attachment; filename="diffagent-metrics-${metrics.granularity}.csv"`,
          },
        })
      }

      return c.json(metrics)
    },
  )

  return router
}
