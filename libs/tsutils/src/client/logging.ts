import { configureSync, getConfig, getConsoleSink, reset, type Sink } from '@logtape/logtape'
import {
  createLibLogger,
  LOG_LEVELS,
  normalizeLogLevel,
  type DiffagentLogLevel,
  type Logger,
  type LogRecord,
} from '../logging.js'

// Types -----------------------------------------------------------------------
/** Startup configuration for browser and desktop webview logging sinks. */
export interface ClientLoggingConfig {
  level?: DiffagentLogLevel
  console?: boolean
  sinks?: Record<string, Sink>
  reconfigure?: boolean
}

export { createLibLogger, LOG_LEVELS, normalizeLogLevel }
export type { DiffagentLogLevel, Logger, LogRecord, Sink }

// API -------------------------------------------------------------------------
/**
 * Configure browser-safe LogTape sinks idempotently without Node-only imports.
 *
 * @param options - Optional log level threshold and custom client sinks.
 */
export function configureClientLogger(options: ClientLoggingConfig = {}): void {
  if (getConfig() != null) {
    if (!options.reconfigure) return
    reset()
  }

  const level = options.level ?? 'info'
  const sinks: Record<string, Sink> = {}
  const activeSinks: string[] = []

  if (options.console !== false) {
    sinks.console = getConsoleSink()
    activeSinks.push('console')
  }

  for (const [name, sink] of Object.entries(options.sinks ?? {})) {
    sinks[name] = sink
    activeSinks.push(name)
  }

  configureSync({
    sinks,
    loggers: [
      { category: ['diffagent'], lowestLevel: level, sinks: activeSinks },
      { category: ['logtape', 'meta'], lowestLevel: 'warning', sinks: activeSinks },
      { category: [], lowestLevel: 'fatal', sinks: [] },
    ],
  })
}
