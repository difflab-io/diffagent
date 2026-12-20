import { randomUUID } from 'node:crypto'
import { Hono } from 'hono'
import { describeRoute, validator } from 'hono-openapi'
import type { BotDiskStore } from 'diffagent-bot'
import type { DiffagentDbClient } from 'diffagent-db'
import { annotateWideEvent } from 'tsutils/server/logging'
import {
  apiErrorResponseSchema,
  testingIncomingReplySchema,
  testingResetRequestSchema,
} from '../dtos/index.js'
import type { ApiEnv } from '../env.js'
import { ApiHttpError } from '../error.js'
import { handleValidationFailure } from '../middleware/index.js'
import { jsonDoc } from './docs.js'

// API -------------------------------------------------------------------------
/**
 * Create the `/api/testing` route group mounted only when `DIFFAGENT_API_TESTING=1`.
 *
 * @param db - Mock persistence client supporting deterministic resets.
 * @param botStore - Local bot disk store for optional directory cleanup.
 * @returns Hono sub-router mounted at `/api/testing`.
 */
export function createTestingRoutes(db: DiffagentDbClient, botStore: BotDiskStore): Hono<ApiEnv> {
  const router = new Hono<ApiEnv>()

  router.post(
    '/reset',
    describeRoute({
      operationId: 'resetTestingState',
      summary: 'Reset mock database fixtures and isolated test agent directories',
      responses: {
        204: { description: 'State reset' },
        400: jsonDoc('Invalid reset request', apiErrorResponseSchema),
      },
    }),
    validator('json', testingResetRequestSchema, handleValidationFailure),
    async (c) => {
      const body = c.req.valid('json')
      annotateWideEvent({ fixture: body.fixture, clean_agents_dir: body.cleanAgentsDir })
      if (body.cleanAgentsDir) {
        await botStore.clearAllBots()
      }
      if (db.reset) {
        await db.reset(body.fixture)
      }
      if (body.fixture === 'seeded') {
        const bots = await db.listBots()
        for (const bot of bots) {
          await botStore.scaffoldBot(bot.slug, bot.soul, bot.name)
        }
      }
      return c.body(null, 204)
    },
  )

  router.post(
    '/bots/:botId/incoming',
    describeRoute({
      operationId: 'simulateIncomingBotReply',
      summary: 'Append an incoming assistant message for testing unread badges and scroll pills',
      responses: {
        201: { description: 'Appended assistant message' },
        400: jsonDoc('Invalid incoming message payload', apiErrorResponseSchema),
        404: jsonDoc('Bot not found', apiErrorResponseSchema),
      },
    }),
    validator('json', testingIncomingReplySchema, handleValidationFailure),
    async (c) => {
      const botId = c.req.param('botId') ?? ''
      const body = c.req.valid('json')
      const bot = await db.getBot(botId)
      if (!bot) {
        throw new ApiHttpError(404, 'not_found', `Bot "${botId}" not found`)
      }
      const message = await db.appendMessage(
        bot.id,
        {
          id: `msg-${randomUUID().slice(0, 8)}`,
          botId: bot.id,
          role: 'assistant',
          author: bot.name,
          content: body.content,
          createdAt: new Date().toISOString(),
          durationMs: 420,
          usage: {
            tokensInput: 320,
            tokensOutput: 64,
            tokensCached: 0,
            costUsdMicros: 450,
          },
          steps: [],
          approval: null,
        },
        { markUnread: body.markUnread },
      )
      return c.json({ message }, 201)
    },
  )

  return router
}
