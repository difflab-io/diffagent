import { z } from 'zod'

// Schemas ---------------------------------------------------------------------
/** Request DTO for `POST /api/testing/reset` (mounted only when `DIFFAGENT_API_TESTING=1`). */
export const testingResetRequestSchema = z.strictObject({
  fixture: z.enum(['seeded', 'empty']).default('seeded'),
  cleanAgentsDir: z.boolean().default(true),
})

/** Request DTO for `POST /api/testing/bots/:botId/incoming` simulating an incoming assistant message. */
export const testingIncomingReplySchema = z.strictObject({
  content: z.string().trim().min(1),
  markUnread: z.boolean().default(true),
})

// Types -----------------------------------------------------------------------
export type TestingResetRequestDto = z.infer<typeof testingResetRequestSchema>
export type TestingIncomingReplyDto = z.infer<typeof testingIncomingReplySchema>
