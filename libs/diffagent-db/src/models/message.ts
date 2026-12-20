import { defineModel } from 'tsutils/model'
import { z } from 'zod'
import { modelUsageTotalsSchema } from './common.js'

// Schemas ---------------------------------------------------------------------
/** Collapsible execution step attached to an assistant reply or session turn. */
export const executionStepSchema = z.strictObject({
  id: z.string().min(1),
  kind: z.enum(['tool', 'generation', 'retriever']),
  label: z.string().min(1),
  summary: z.string(),
  durationMs: z.number().int().nonnegative(),
  status: z.enum(['running', 'completed', 'error']),
})

/** User decision resolving a stored tool approval record. */
export const approvalDecisionSchema = z.enum(['allow_once', 'always_allow', 'deny'])

/** Stored tool approval record attached to a chat message. */
export const approvalRequestSchema = z.strictObject({
  id: z.string().min(1),
  connectorId: z.string().min(1),
  connectorLabel: z.string().min(1),
  toolName: z.string().min(1),
  argumentsJson: z.string(),
  status: z.enum(['pending', 'allow_once', 'always_allow', 'deny']),
  resolvedAt: z.string().nullable(),
})

/** Single chat message inside a bot's persistent desktop stream or session transcript. */
export const chatMessageRecordSchema = z.strictObject({
  id: z.string().min(1),
  botId: z.string().min(1),
  role: z.enum(['user', 'assistant', 'system']),
  author: z.string().min(1),
  content: z.string(),
  createdAt: z.string(),
  durationMs: z.number().int().nonnegative().nullable().default(null),
  usage: modelUsageTotalsSchema.nullable().default(null),
  steps: z.array(executionStepSchema).default([]),
  approval: approvalRequestSchema.nullable().default(null),
})

/** Ordered message feed with unread cursor metadata for a bot. */
export const messageFeedSchema = z.strictObject({
  botId: z.string().min(1),
  messages: z.array(chatMessageRecordSchema),
  unreadCount: z.number().int().nonnegative(),
  firstUnreadId: z.string().nullable(),
})

// Types -----------------------------------------------------------------------
export type ExecutionStep = z.infer<typeof executionStepSchema>
export type ApprovalDecision = z.infer<typeof approvalDecisionSchema>
export type ApprovalRequest = z.infer<typeof approvalRequestSchema>
export type ChatMessageRecord = z.infer<typeof chatMessageRecordSchema>
export type MessageFeed = z.infer<typeof messageFeedSchema>

// API -------------------------------------------------------------------------
/** Domain model definition for `ChatMessageRecord` turns. */
export const ChatMessageModel = defineModel({
  schema: chatMessageRecordSchema,
})

/** Domain model definition for ordered `MessageFeed` responses. */
export const MessageFeedModel = defineModel({
  schema: messageFeedSchema,
})
