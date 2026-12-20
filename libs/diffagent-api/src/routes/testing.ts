import { Hono } from 'hono'
import { describeRoute, validator } from 'hono-openapi'
import type { DiffagentDbClient } from 'diffagent-db'
import { apiErrorResponseSchema, testingResetRequestSchema } from '../dtos/index.js'
import { annotateWideEvent } from 'tsutils/server/logging'
import type { ApiEnv } from '../env.js'
import { handleValidationFailure } from '../middleware/index.js'
import type { AgentFsStore } from '../services/index.js'
import { jsonDoc } from './docs.js'

// API -------------------------------------------------------------------------
/**
 * Create the `/api/testing` route group mounted only when `DIFFAGENT_API_TESTING=1`.
 *
 * @param db - Mock persistence client supporting deterministic resets.
 * @param agentFs - Local agent filesystem store for optional directory cleanup.
 * @returns Hono sub-router mounted at `/api/testing`.
 */
export function createTestingRoutes(db: DiffagentDbClient, agentFs: AgentFsStore): Hono<ApiEnv> {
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
        await agentFs.clearAllAgents()
      }
      if (db.reset) {
        await db.reset(body.fixture)
      }
      if (body.fixture === 'seeded') {
        const bots = await db.listBots()
        for (const bot of bots) {
          await agentFs.scaffoldAgent(bot.slug, bot.soul)
        }
      }
      return c.body(null, 204)
    },
  )

  return router
}
