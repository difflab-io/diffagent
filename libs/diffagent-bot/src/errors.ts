// Types -----------------------------------------------------------------------
/** Machine-readable error codes raised by `diffagent-bot` disk operations. */
export type DiffagentBotErrorCode = 'invalid_slug' | 'path_escape'

/** Base exception class raised for invalid bot slugs or path-containment violations. */
export class DiffagentBotError extends Error {
  readonly code: DiffagentBotErrorCode

  /**
   * Create a structured `diffagent-bot` domain error.
   *
   * @param code - Machine-readable failure reason.
   * @param message - Human-readable diagnostic message.
   */
  constructor(code: DiffagentBotErrorCode, message: string) {
    super(message)
    this.name = 'DiffagentBotError'
    this.code = code
  }
}
