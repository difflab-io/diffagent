import { defineModel } from 'tsutils/model'
import { z } from 'zod'
import { channelKindSchema } from './common.js'
import { chatMessageRecordSchema } from './message.js'

// Schemas ---------------------------------------------------------------------
/** Multi-channel session summary entry displayed in the Sessions list. */
export const sessionSummarySchema = z.strictObject({
  id: z.string().min(1),
  botId: z.string().min(1),
  title: z.string().min(1),
  channel: channelKindSchema,
  channelContext: z.string(),
  participant: z.string().min(1),
  status: z.enum(['active', 'completed', 'error']),
  messageCount: z.number().int().nonnegative(),
  durationMs: z.number().int().nonnegative(),
  tokensInput: z.number().int().nonnegative(),
  tokensOutput: z.number().int().nonnegative(),
  tokensCached: z.number().int().nonnegative(),
  costUsdMicros: z.number().int().nonnegative(),
  startedAt: z.string(),
  updatedAt: z.string(),
})

/** Full session record including ordered transcript messages. */
export const sessionDetailSchema = sessionSummarySchema.extend({
  messages: z.array(chatMessageRecordSchema),
})

/** Filter arguments for listing multi-channel sessions. */
export const sessionFilterSchema = z.strictObject({
  channel: channelKindSchema.optional(),
  query: z.string().optional(),
})

// Types -----------------------------------------------------------------------
export type SessionSummary = z.infer<typeof sessionSummarySchema>
export type SessionDetail = z.infer<typeof sessionDetailSchema>
export type SessionFilter = z.infer<typeof sessionFilterSchema>

// API -------------------------------------------------------------------------
/** Domain model definition for multi-channel `SessionDetail` transcripts. */
export const SessionModel = defineModel({
  schema: sessionDetailSchema,
})
