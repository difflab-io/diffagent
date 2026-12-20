import {
  connectorCategorySchema,
  connectorRecordSchema,
  createCustomMcpInputSchema,
  toolGatePolicySchema,
  userSettingsRecordSchema,
} from 'diffagent-db'
import { z } from 'zod'

// Schemas ---------------------------------------------------------------------
/** Query parameters accepted by `GET /api/connectors`. */
export const connectorListQuerySchema = z.object({
  category: connectorCategorySchema.optional(),
})

/** Response DTO for `GET /api/connectors`. */
export const connectorListResponseSchema = z.strictObject({
  connectors: z.array(connectorRecordSchema),
})

/** Response DTO for single-connector mutations. */
export const connectorResponseSchema = z.strictObject({
  connector: connectorRecordSchema,
})

/** Request DTO for `POST /api/connectors/mcp`. */
export const createCustomMcpRequestSchema = createCustomMcpInputSchema

/** Request DTO for `PATCH /api/connectors/:connectorId`. */
export const patchConnectorRequestSchema = z.strictObject({
  action: z.enum(['connect', 'disconnect', 'reconnect']),
})

/** Response DTO for `GET /api/user/settings` and `PATCH /api/user/settings`. */
export const userSettingsResponseSchema = z.strictObject({
  settings: userSettingsRecordSchema,
})

/** Request DTO for `PATCH /api/user/settings`. */
export const updateUserSettingsRequestSchema = z.strictObject({
  displayName: z.string().trim().min(1).max(80).optional(),
  defaultModel: z.string().trim().min(1).optional(),
  defaultWritePolicy: toolGatePolicySchema.optional(),
})

// Types -----------------------------------------------------------------------
export type ConnectorListQueryDto = z.infer<typeof connectorListQuerySchema>
export type ConnectorListResponseDto = z.infer<typeof connectorListResponseSchema>
export type ConnectorResponseDto = z.infer<typeof connectorResponseSchema>
export type PatchConnectorRequestDto = z.infer<typeof patchConnectorRequestSchema>
export type UserSettingsResponseDto = z.infer<typeof userSettingsResponseSchema>
export type UpdateUserSettingsRequestDto = z.infer<typeof updateUserSettingsRequestSchema>
