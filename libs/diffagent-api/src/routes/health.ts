import { Hono } from 'hono'
import { describeRoute } from 'hono-openapi'
import { healthResponseSchema } from '../dtos/index.js'
import type { VersionService } from '../services/index.js'
import type { ApiEnv } from '../types.js'
import { jsonDoc } from './docs.js'

// API -------------------------------------------------------------------------
/**
 * Create the `/api/health` route group returning server status and isolated home path.
 *
 * @param versionService - Service supplying the active API version string.
 * @param homeDir - Resolved `DIFFAGENT_HOME` directory served by this process.
 * @param testingEnabled - Whether `POST /api/testing/reset` is mounted.
 * @returns Hono sub-router mounted at `/api/health`.
 */
export function createHealthRoutes(
  versionService: VersionService,
  homeDir: string,
  testingEnabled: boolean,
): Hono<ApiEnv> {
  const router = new Hono<ApiEnv>()

  router.get(
    '/',
    describeRoute({
      operationId: 'getHealth',
      summary: 'Return Diffagent API health and active home directory',
      responses: {
        200: jsonDoc('Healthy API status', healthResponseSchema),
      },
    }),
    (c) =>
      c.json({
        status: 'ok' as const,
        version: versionService.getVersion(),
        homeDir,
        testingEnabled,
      }),
  )

  return router
}
