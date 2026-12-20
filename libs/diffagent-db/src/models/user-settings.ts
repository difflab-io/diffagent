import { defineModel } from 'tsutils/model'
import { z } from 'zod'
import { toolGatePolicySchema } from './common.js'

// Schemas ---------------------------------------------------------------------
/** Desktop user settings exposed from the bottom-left account menu. */
export const userSettingsRecordSchema = z.strictObject({
  displayName: z.string().trim().min(1).max(80),
  handle: z.string().trim().min(1).max(40),
  defaultModel: z.string().trim().min(1),
  defaultWritePolicy: toolGatePolicySchema,
  openRouterKeyConfigured: z.boolean(),
  apiBaseUrl: z.string().min(1),
  homeDir: z.string().min(1),
})

// Types -----------------------------------------------------------------------
export type UserSettingsRecord = z.infer<typeof userSettingsRecordSchema>

// API -------------------------------------------------------------------------
/** Domain model definition for desktop `UserSettingsRecord` preferences. */
export const UserSettingsModel = defineModel({
  schema: userSettingsRecordSchema,
})
