import {
  botConnectionPolicySchema,
  botRecordSchema,
  botSkillRecordSchema,
  createBotInputSchema,
  updateBotInputSchema,
} from 'diffagent-db'
import { z } from 'zod'

// Schemas ---------------------------------------------------------------------
/** Response DTO for `GET /api/bots`. */
export const botListResponseSchema = z.strictObject({
  bots: z.array(botRecordSchema),
})

/** Response DTO for single-bot reads, creations, and updates. */
export const botResponseSchema = z.strictObject({
  bot: botRecordSchema,
  agentDir: z.string().min(1).optional(),
})

/** Request DTO for `POST /api/bots`. */
export const createBotRequestSchema = createBotInputSchema

/** Request DTO for `PATCH /api/bots/:botId`. */
export const updateBotRequestSchema = updateBotInputSchema

/** Response DTO for `GET /api/bots/:botId/skills`. */
export const skillListResponseSchema = z.strictObject({
  skills: z.array(botSkillRecordSchema),
})

/** Request DTO for `PUT /api/bots/:botId/skills/:skillName`. */
export const putSkillRequestSchema = z.strictObject({
  content: z.string().min(1, 'Skill markdown content must not be empty'),
})

/** Response DTO for `PUT /api/bots/:botId/skills/:skillName`. */
export const skillResponseSchema = z.strictObject({
  skill: botSkillRecordSchema,
})

/** Request DTO for `PATCH /api/bots/:botId/connections`. */
export const updateBotConnectionsRequestSchema = z.strictObject({
  connections: z.array(botConnectionPolicySchema),
})

// Types -----------------------------------------------------------------------
export type BotListResponseDto = z.infer<typeof botListResponseSchema>
export type BotResponseDto = z.infer<typeof botResponseSchema>
export type SkillListResponseDto = z.infer<typeof skillListResponseSchema>
export type PutSkillRequestDto = z.infer<typeof putSkillRequestSchema>
export type SkillResponseDto = z.infer<typeof skillResponseSchema>
export type UpdateBotConnectionsRequestDto = z.infer<typeof updateBotConnectionsRequestSchema>
