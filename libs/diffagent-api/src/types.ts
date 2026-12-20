import type { ILogLayer } from './logging.js'

// Types -----------------------------------------------------------------------
/** Hono environment bindings shared across Diffagent API middleware and routes. */
export interface ApiEnv {
  Variables: {
    requestId: string
    logger: ILogLayer
  }
}

/** Uniform application error codes returned by the Hono API. */
export type ApiErrorCode =
  'invalid_input' | 'not_found' | 'provider_unconfigured' | 'upstream_error' | 'internal_error'

/** Typed HTTP error thrown by services and mapped to JSON envelopes by `middleware/error.ts`. */
export class ApiHttpError extends Error {
  readonly status: 400 | 404 | 500 | 502 | 503
  readonly code: ApiErrorCode

  /**
   * Create a structured HTTP error for the API error middleware.
   *
   * @param status - HTTP status code sent to the client.
   * @param code - Machine-readable error identifier.
   * @param message - Human-readable error summary.
   */
  constructor(status: 400 | 404 | 500 | 502 | 503, code: ApiErrorCode, message: string) {
    super(message)
    this.name = 'ApiHttpError'
    this.status = status
    this.code = code
  }
}
