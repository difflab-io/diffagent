import {
  getLogger as logtapeGetLogger,
  type Logger,
  type LogLevel,
  type LogRecord,
  type Sink,
} from '@logtape/logtape'

// Constants -------------------------------------------------------------------
/** Ordered LogTape severity levels supported across client and server runtimes. */
export const LOG_LEVELS: readonly LogLevel[] = [
  'trace',
  'debug',
  'info',
  'warning',
  'error',
  'fatal',
]

// Types -----------------------------------------------------------------------
/** Supported Diffagent runtime log levels backed by LogTape. */
export type DiffagentLogLevel = LogLevel
export type { Logger, LogRecord, Sink }

// API -------------------------------------------------------------------------
/**
 * Acquire a runtime-neutral `@logtape/logtape` library logger under `['diffagent', ...]` without configuring sinks.
 *
 * @param scope - Sub-category segments beneath `diffagent`.
 * @returns Category-scoped LogTape logger.
 */
export function createLibLogger(scope: string | readonly string[]): Logger {
  const parts = typeof scope === 'string' ? [scope] : scope
  return logtapeGetLogger(['diffagent', ...parts])
}

/**
 * Normalize a raw log-level string into a valid `DiffagentLogLevel`, falling back to `fallback`.
 *
 * @param raw - Raw level text (for example from an environment variable or query parameter).
 * @param fallback - Default log level when `raw` is absent or unrecognized.
 * @returns Normalized LogTape log level.
 */
export function normalizeLogLevel(
  raw: string | undefined,
  fallback: DiffagentLogLevel = 'debug',
): DiffagentLogLevel {
  const normalized = (raw ?? '').trim().toLowerCase()
  if (normalized === 'warn') return 'warning'
  return (LOG_LEVELS as readonly string[]).includes(normalized)
    ? (normalized as DiffagentLogLevel)
    : fallback
}
