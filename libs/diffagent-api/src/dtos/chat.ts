import { approvalDecisionSchema, approvalRequestSchema, messageFeedSchema } from 'diffagent-db'
import { z } from 'zod'

// Schemas ---------------------------------------------------------------------
/** Response DTO for `GET /api/bots/:botId/messages`. */
export const messageFeedResponseSchema = messageFeedSchema

/** Request DTO for `POST /api/bots/:botId/chat/stream`. */
export const streamChatRequestSchema = z.strictObject({
  content: z.string().trim().min(1, 'Prompt content must not be empty'),
})

/** Request DTO for `POST /api/bots/:botId/read`. */
export const markReadRequestSchema = z.strictObject({
  lastReadMessageId: z.string().min(1),
})

/** Response DTO for `POST /api/bots/:botId/read`. */
export const markReadResponseSchema = z.strictObject({
  unreadCount: z.number().int().nonnegative(),
})

/** Request DTO for `POST /api/bots/:botId/approvals/:approvalId`. */
export const resolveApprovalRequestSchema = z.strictObject({
  decision: approvalDecisionSchema,
})

/** Response DTO for `POST /api/bots/:botId/approvals/:approvalId`. */
export const resolveApprovalResponseSchema = z.strictObject({
  approval: approvalRequestSchema,
})

// Types -----------------------------------------------------------------------
export type MessageFeedResponseDto = z.infer<typeof messageFeedResponseSchema>
export type StreamChatRequestDto = z.infer<typeof streamChatRequestSchema>
export type MarkReadRequestDto = z.infer<typeof markReadRequestSchema>
export type MarkReadResponseDto = z.infer<typeof markReadResponseSchema>
export type ResolveApprovalRequestDto = z.infer<typeof resolveApprovalRequestSchema>
export type ResolveApprovalResponseDto = z.infer<typeof resolveApprovalResponseSchema>
