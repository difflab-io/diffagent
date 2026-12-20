// Types -----------------------------------------------------------------------
/** Uniform application error codes returned by the Hono API. */
export type ApiErrorCode =
  'invalid_input' | 'not_found' | 'provider_unconfigured' | 'upstream_error' | 'internal_error'

// API -------------------------------------------------------------------------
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

/** Configuration validation error thrown when environment or `c12` config files fail Zod parsing. */
export class ApiConfigError extends Error {
  /**
   * Create a configuration error with an optional underlying Zod cause.
   *
   * @param message - Human-readable configuration error summary.
   * @param options - Optional error options including `cause`.
   */
  constructor(message: string, options?: ErrorOptions) {
    super(message, options)
    this.name = 'ApiConfigError'
  }
}
