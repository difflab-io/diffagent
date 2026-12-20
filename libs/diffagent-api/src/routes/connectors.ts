import { Hono } from 'hono'
import { describeRoute, validator } from 'hono-openapi'
import {
  apiErrorResponseSchema,
  connectorListQuerySchema,
  connectorListResponseSchema,
  connectorResponseSchema,
  createCustomMcpRequestSchema,
  patchConnectorRequestSchema,
  updateUserSettingsRequestSchema,
  userSettingsResponseSchema,
} from '../dtos/index.js'
import { annotateWideEvent } from 'tsutils/server/logging'
import type { ApiEnv } from '../env.js'
import { handleValidationFailure } from '../middleware/index.js'
import type { ConnectorsService } from '../services/index.js'
import { jsonDoc } from './docs.js'

// API -------------------------------------------------------------------------
/**
 * Create the `/api/connectors` route group covering connector listing, custom MCP creation, and lifecycle actions.
 *
 * @param connectors - Connectors domain service.
 * @returns Hono sub-router mounted at `/api/connectors`.
 */
export function createConnectorRoutes(connectors: ConnectorsService): Hono<ApiEnv> {
  const router = new Hono<ApiEnv>()

  router.get(
    '/',
    describeRoute({
      operationId: 'listConnectors',
      summary: 'List workspace connectors with optional category filter',
      responses: {
        200: jsonDoc('Workspace connectors', connectorListResponseSchema),
        400: jsonDoc('Invalid category filter', apiErrorResponseSchema),
      },
    }),
    validator('query', connectorListQuerySchema, handleValidationFailure),
    async (c) => {
      const query = c.req.valid('query')
      const list = await connectors.listConnectors(query.category)
      annotateWideEvent({ category: query.category ?? 'all', connector_count: list.length })
      return c.json({ connectors: list })
    },
  )

  router.post(
    '/mcp',
    describeRoute({
      operationId: 'createCustomMcp',
      summary: 'Register a custom MCP server using env: or keychain: credential references only',
      responses: {
        201: jsonDoc('Created custom MCP connector', connectorResponseSchema),
        400: jsonDoc('Invalid MCP payload or plaintext secret', apiErrorResponseSchema),
      },
    }),
    validator('json', createCustomMcpRequestSchema, handleValidationFailure),
    async (c) => {
      const body = c.req.valid('json')
      const connector = await connectors.createCustomMcp(body)
      annotateWideEvent({ connector_id: connector.id, transport: connector.transport })
      return c.json({ connector }, 201)
    },
  )

  router.patch(
    '/:connectorId',
    describeRoute({
      operationId: 'patchConnector',
      summary: 'Connect, disconnect, or reconnect an existing connector',
      responses: {
        200: jsonDoc('Updated connector', connectorResponseSchema),
        400: jsonDoc('Invalid connector action', apiErrorResponseSchema),
        404: jsonDoc('Connector not found', apiErrorResponseSchema),
      },
    }),
    validator('json', patchConnectorRequestSchema, handleValidationFailure),
    async (c) => {
      const connectorId = c.req.param('connectorId') ?? ''
      const body = c.req.valid('json')
      annotateWideEvent({ connector_id: connectorId, action: body.action })
      const connector = await connectors.applyAction(connectorId, body.action)
      return c.json({ connector })
    },
  )

  return router
}

/**
 * Create the `/api/user` route group exposing desktop user settings and host metadata.
 *
 * @param connectors - Connectors and user settings domain service.
 * @returns Hono sub-router mounted at `/api/user`.
 */
export function createUserRoutes(connectors: ConnectorsService): Hono<ApiEnv> {
  const router = new Hono<ApiEnv>()

  router.get(
    '/settings',
    describeRoute({
      operationId: 'getUserSettings',
      summary: 'Read desktop user settings, active API URL, home directory, and provider status',
      responses: {
        200: jsonDoc('Desktop user settings', userSettingsResponseSchema),
      },
    }),
    async (c) => {
      const settings = await connectors.getUserSettings()
      return c.json({ settings })
    },
  )

  router.patch(
    '/settings',
    describeRoute({
      operationId: 'updateUserSettings',
      summary: 'Update mutable desktop user preferences and default write-tool gate',
      responses: {
        200: jsonDoc('Updated user settings', userSettingsResponseSchema),
        400: jsonDoc('Invalid settings update', apiErrorResponseSchema),
      },
    }),
    validator('json', updateUserSettingsRequestSchema, handleValidationFailure),
    async (c) => {
      const body = c.req.valid('json')
      const settings = await connectors.updateUserSettings(body)
      annotateWideEvent({ default_write_policy: settings.defaultWritePolicy })
      return c.json({ settings })
    },
  )

  return router
}
