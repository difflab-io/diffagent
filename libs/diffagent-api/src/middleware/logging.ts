import { randomUUID } from 'node:crypto'
import type { MiddlewareHandler } from 'hono'
import {
  annotateWideEvent,
  createAppLogger,
  runWithWideEvent,
  type ILogLayer,
} from 'tsutils/server/logging'
import type { ApiEnv } from '../env.js'

// API -------------------------------------------------------------------------
/**
 * Create request-scoped wide-event logging middleware for the Hono API.
 *
 * @param logger - Application `LogLayer` logger emitting one structured record per request.
 * @returns Hono middleware wrapping each request in `runWithWideEvent`.
 */
export function createLoggingMiddleware(
  logger: ILogLayer = createAppLogger(['api']),
): MiddlewareHandler<ApiEnv> {
  return async (c, next) => {
    const requestId = c.req.header('x-request-id') ?? randomUUID()
    c.set('requestId', requestId)
    c.set('logger', logger)
    c.header('x-request-id', requestId)

    await runWithWideEvent(
      logger,
      'diffagent.api.request',
      {
        request_id: requestId,
        method: c.req.method,
        path: c.req.path,
      },
      async () => {
        await next()
        annotateWideEvent({ status: c.res.status })
      },
    )
  }
}
