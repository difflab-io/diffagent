import { Hono } from 'hono'
import { streamSSE } from 'hono/streaming'
import { describeRoute, validator } from 'hono-openapi'
import {
  apiErrorResponseSchema,
  markReadRequestSchema,
  markReadResponseSchema,
  messageFeedResponseSchema,
  resolveApprovalRequestSchema,
  resolveApprovalResponseSchema,
  streamChatRequestSchema,
} from '../dtos/index.js'
import { annotateWideEvent } from 'tsutils/server/logging'
import type { ApiEnv } from '../env.js'
import { handleValidationFailure } from '../middleware/index.js'
import type { ChatService } from '../services/index.js'
import { jsonDoc } from './docs.js'

// API -------------------------------------------------------------------------
/**
 * Create the bot chat, SSE streaming, unread cursor, and tool approval routes mounted under `/api/bots`.
 *
 * @param chatService - Domain service coordinating messages, `SOUL.md`/skills, and `AgentGateway`.
 * @returns Hono sub-router mounted on `/api/bots`.
 */
export function createChatRoutes(chatService: ChatService): Hono<ApiEnv> {
  const router = new Hono<ApiEnv>()

  router.get(
    '/:botId/messages',
    describeRoute({
      operationId: 'listBotMessages',
      summary: 'Fetch persistent desktop messages and unread cursor for a bot',
      responses: {
        200: jsonDoc('Message feed', messageFeedResponseSchema),
        400: jsonDoc('Invalid bot slug', apiErrorResponseSchema),
        404: jsonDoc('Bot not found', apiErrorResponseSchema),
      },
    }),
    async (c) => {
      const botId = c.req.param('botId') ?? ''
      annotateWideEvent({ bot_id: botId })
      const feed = await chatService.getMessageFeed(botId)
      annotateWideEvent({ message_count: feed.messages.length, unread_count: feed.unreadCount })
      return c.json(feed)
    },
  )

  router.post(
    '/:botId/chat/stream',
    describeRoute({
      operationId: 'streamBotChat',
      summary: 'Send a prompt to a bot and stream SSE deltas, steps, approvals, and usage',
      responses: {
        200: { description: 'Server-Sent Events stream (text/event-stream)' },
        400: jsonDoc('Invalid chat prompt', apiErrorResponseSchema),
        404: jsonDoc('Bot not found', apiErrorResponseSchema),
      },
    }),
    validator('json', streamChatRequestSchema, handleValidationFailure),
    async (c) => {
      const botId = c.req.param('botId') ?? ''
      const body = c.req.valid('json')
      annotateWideEvent({ bot_id: botId, stream: true })

      // Verify bot exists before opening the SSE stream so 404 returns a JSON envelope.
      await chatService.getMessageFeed(botId)

      return streamSSE(c, async (stream) => {
        const abortController = new AbortController()
        stream.onAbort(() => {
          abortController.abort()
        })

        for await (const frame of chatService.streamReply(
          botId,
          body.content,
          abortController.signal,
        )) {
          await stream.writeSSE({
            event: frame.event,
            data: JSON.stringify(frame.data),
          })
        }
      })
    },
  )

  router.post(
    '/:botId/read',
    describeRoute({
      operationId: 'markBotRead',
      summary: 'Advance a bot read cursor and clear its unread badge count',
      responses: {
        200: jsonDoc('Cleared unread count', markReadResponseSchema),
        400: jsonDoc('Invalid read payload', apiErrorResponseSchema),
        404: jsonDoc('Bot not found', apiErrorResponseSchema),
      },
    }),
    validator('json', markReadRequestSchema, handleValidationFailure),
    async (c) => {
      const botId = c.req.param('botId') ?? ''
      const body = c.req.valid('json')
      annotateWideEvent({ bot_id: botId, last_read_message_id: body.lastReadMessageId })
      const result = await chatService.markRead(botId, body.lastReadMessageId)
      return c.json(result)
    },
  )

  router.post(
    '/:botId/approvals/:approvalId',
    describeRoute({
      operationId: 'resolveBotApproval',
      summary: 'Resolve a pending inline tool approval gate (allow_once, always_allow, or deny)',
      responses: {
        200: jsonDoc('Resolved approval', resolveApprovalResponseSchema),
        400: jsonDoc('Invalid decision payload', apiErrorResponseSchema),
        404: jsonDoc('Bot or approval not found', apiErrorResponseSchema),
      },
    }),
    validator('json', resolveApprovalRequestSchema, handleValidationFailure),
    async (c) => {
      const botId = c.req.param('botId') ?? ''
      const approvalId = c.req.param('approvalId') ?? ''
      const body = c.req.valid('json')
      annotateWideEvent({ bot_id: botId, approval_id: approvalId, decision: body.decision })
      const approval = await chatService.resolveApproval(botId, approvalId, body.decision)
      return c.json({ approval })
    },
  )

  return router
}
