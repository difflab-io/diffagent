import type { MiddlewareHandler } from 'hono'
import type { VersionService } from '../services/version.js'
import type { ApiEnv } from '../types.js'

// API -------------------------------------------------------------------------
/**
 * Create middleware stamping `X-Diffagent-Api-Version` onto every API response.
 *
 * @param versionService - Service supplying the active API version header and value.
 * @returns Hono middleware setting the version response header.
 */
export function createVersionMiddleware(versionService: VersionService): MiddlewareHandler<ApiEnv> {
  return async (c, next) => {
    await next()
    c.header(versionService.getHeaderName(), versionService.getVersion())
  }
}
