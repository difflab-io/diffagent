import { defineModel } from 'tsutils/model'
import { z } from 'zod'
import { CREDENTIAL_REF_PATTERN } from './common.js'

// Schemas ---------------------------------------------------------------------
/** Connector categories displayed as filter tabs in the Connectors hub. */
export const connectorCategorySchema = z.enum(['channels', 'tools', 'custom_mcp'])

/** Connection lifecycle state displayed on square connector tiles. */
export const connectorStatusSchema = z.enum(['connected', 'disconnected', 'reconnect_required'])

/** Connector integration record displayed in the Connectors hub and Bot Settings. */
export const connectorRecordSchema = z.strictObject({
  id: z.string().min(1),
  name: z.string().min(1),
  subtitle: z.string(),
  category: connectorCategorySchema,
  status: connectorStatusSchema,
  transport: z.enum(['oauth', 'stdio', 'http']).default('oauth'),
  endpointOrCommand: z.string().nullable().default(null),
  credentialRef: z.string().regex(CREDENTIAL_REF_PATTERN).nullable().default(null),
  tools: z.array(z.string()),
})

/** Input payload for registering a custom MCP server without plaintext secrets. */
export const createCustomMcpInputSchema = z.strictObject({
  name: z.string().trim().min(1).max(80),
  transport: z.enum(['stdio', 'http']),
  endpointOrCommand: z.string().trim().min(1).max(300),
  credentialRef: z
    .string()
    .trim()
    .regex(
      CREDENTIAL_REF_PATTERN,
      'credentialRef must use env:VAR_NAME or keychain:secret-name format',
    ),
})

// Types -----------------------------------------------------------------------
export type ConnectorCategory = z.infer<typeof connectorCategorySchema>
export type ConnectorStatus = z.infer<typeof connectorStatusSchema>
export type ConnectorRecord = z.infer<typeof connectorRecordSchema>
export type CreateCustomMcpInput = z.infer<typeof createCustomMcpInputSchema>

// API -------------------------------------------------------------------------
/** Domain model definition for workspace `ConnectorRecord` integrations. */
export const ConnectorModel = defineModel({
  schema: connectorRecordSchema,
})
