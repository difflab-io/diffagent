import { Hono } from 'hono'
import { describeRoute, validator } from 'hono-openapi'
import {
  apiErrorResponseSchema,
  botListResponseSchema,
  botResponseSchema,
  createBotRequestSchema,
  putSkillRequestSchema,
  skillListResponseSchema,
  skillResponseSchema,
  updateBotConnectionsRequestSchema,
  updateBotRequestSchema,
} from '../dtos/index.js'
import { annotateWideEvent } from 'tsutils/server/logging'
import type { ApiEnv } from '../env.js'
import { handleValidationFailure } from '../middleware/index.js'
import type { BotService } from '../services/index.js'
import { jsonDoc } from './docs.js'

// API -------------------------------------------------------------------------
/**
 * Create the `/api/bots` route group covering bot CRUD, `SOUL.md` sync, and local skill files.
 *
 * @param botService - Domain service coordinating `DiffagentDbClient` and `BotDiskStore`.
 * @returns Hono sub-router mounted at `/api/bots`.
 */
export function createBotRoutes(botService: BotService): Hono<ApiEnv> {
  const router = new Hono<ApiEnv>()

  router.get(
    '/',
    describeRoute({
      operationId: 'listBots',
      summary: 'List all configured declarative bots',
      responses: {
        200: jsonDoc('Configured bots', botListResponseSchema),
      },
    }),
    async (c) => {
      const bots = await botService.listBots()
      annotateWideEvent({ bot_count: bots.length })
      return c.json({ bots })
    },
  )

  router.post(
    '/',
    describeRoute({
      operationId: 'createBot',
      summary: 'Create a declarative bot and scaffold $DIFFAGENT_HOME/agents/{slug}/SOUL.md',
      responses: {
        201: jsonDoc('Created bot', botResponseSchema),
        400: jsonDoc('Invalid bot payload', apiErrorResponseSchema),
      },
    }),
    validator('json', createBotRequestSchema, handleValidationFailure),
    async (c) => {
      const body = c.req.valid('json')
      const result = await botService.createBot(body)
      annotateWideEvent({ bot_id: result.bot.id, agent_dir: result.agentDir })
      return c.json(result, 201)
    },
  )

  router.get(
    '/:botId',
    describeRoute({
      operationId: 'getBot',
      summary: 'Fetch one declarative bot by slug',
      responses: {
        200: jsonDoc('Bot details', botResponseSchema),
        400: jsonDoc('Invalid bot slug', apiErrorResponseSchema),
        404: jsonDoc('Bot not found', apiErrorResponseSchema),
      },
    }),
    async (c) => {
      const botId = c.req.param('botId') ?? ''
      annotateWideEvent({ bot_id: botId })
      const result = await botService.getBotOrThrow(botId)
      return c.json(result)
    },
  )

  router.patch(
    '/:botId',
    describeRoute({
      operationId: 'updateBot',
      summary: 'Update bot General configuration, avatar, or SOUL.md',
      responses: {
        200: jsonDoc('Updated bot', botResponseSchema),
        400: jsonDoc('Invalid update payload', apiErrorResponseSchema),
        404: jsonDoc('Bot not found', apiErrorResponseSchema),
      },
    }),
    validator('json', updateBotRequestSchema, handleValidationFailure),
    async (c) => {
      const botId = c.req.param('botId') ?? ''
      const body = c.req.valid('json')
      annotateWideEvent({ bot_id: botId })
      const result = await botService.updateBot(botId, body)
      return c.json(result)
    },
  )

  router.delete(
    '/:botId',
    describeRoute({
      operationId: 'deleteBot',
      summary: 'Delete a bot and remove its local agent directory',
      responses: {
        204: { description: 'Bot deleted' },
        400: jsonDoc('Invalid bot slug', apiErrorResponseSchema),
        404: jsonDoc('Bot not found', apiErrorResponseSchema),
      },
    }),
    async (c) => {
      const botId = c.req.param('botId') ?? ''
      annotateWideEvent({ bot_id: botId })
      await botService.deleteBot(botId)
      return c.body(null, 204)
    },
  )

  router.patch(
    '/:botId/connections',
    describeRoute({
      operationId: 'updateBotConnections',
      summary: 'Replace per-bot connector enablement and tool approval policies',
      responses: {
        200: jsonDoc('Updated bot connections', botResponseSchema),
        400: jsonDoc('Invalid connection policy payload', apiErrorResponseSchema),
        404: jsonDoc('Bot not found', apiErrorResponseSchema),
      },
    }),
    validator('json', updateBotConnectionsRequestSchema, handleValidationFailure),
    async (c) => {
      const botId = c.req.param('botId') ?? ''
      const body = c.req.valid('json')
      annotateWideEvent({ bot_id: botId, connection_count: body.connections.length })
      const result = await botService.updateConnections(botId, body.connections)
      return c.json(result)
    },
  )

  router.get(
    '/:botId/skills',
    describeRoute({
      operationId: 'listBotSkills',
      summary: 'List local skills under $DIFFAGENT_HOME/agents/{botId}/skills/*/SKILL.md',
      responses: {
        200: jsonDoc('Bot skills', skillListResponseSchema),
        400: jsonDoc('Invalid bot slug', apiErrorResponseSchema),
        404: jsonDoc('Bot not found', apiErrorResponseSchema),
      },
    }),
    async (c) => {
      const botId = c.req.param('botId') ?? ''
      annotateWideEvent({ bot_id: botId })
      const skills = await botService.listSkills(botId)
      return c.json({ skills })
    },
  )

  router.put(
    '/:botId/skills/:skillName',
    describeRoute({
      operationId: 'putBotSkill',
      summary: 'Create or update $DIFFAGENT_HOME/agents/{botId}/skills/{skillName}/SKILL.md',
      responses: {
        200: jsonDoc('Written skill', skillResponseSchema),
        400: jsonDoc('Invalid skill payload or slug', apiErrorResponseSchema),
        404: jsonDoc('Bot not found', apiErrorResponseSchema),
      },
    }),
    validator('json', putSkillRequestSchema, handleValidationFailure),
    async (c) => {
      const botId = c.req.param('botId') ?? ''
      const skillName = c.req.param('skillName') ?? ''
      const body = c.req.valid('json')
      annotateWideEvent({ bot_id: botId, skill_name: skillName })
      const skill = await botService.putSkill(botId, skillName, body.content)
      return c.json({ skill })
    },
  )

  router.delete(
    '/:botId/skills/:skillName',
    describeRoute({
      operationId: 'deleteBotSkill',
      summary: 'Delete $DIFFAGENT_HOME/agents/{botId}/skills/{skillName}/',
      responses: {
        204: { description: 'Skill deleted' },
        400: jsonDoc('Invalid bot or skill slug', apiErrorResponseSchema),
        404: jsonDoc('Bot or skill not found', apiErrorResponseSchema),
      },
    }),
    async (c) => {
      const botId = c.req.param('botId') ?? ''
      const skillName = c.req.param('skillName') ?? ''
      annotateWideEvent({ bot_id: botId, skill_name: skillName })
      await botService.deleteSkill(botId, skillName)
      return c.body(null, 204)
    },
  )

  return router
}
