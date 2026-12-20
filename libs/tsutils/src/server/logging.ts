import { AsyncLocalStorage } from 'node:async_hooks'
import { randomUUID } from 'node:crypto'
import { appendFileSync, mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { LogTapeTransport } from '@loglayer/transport-logtape'
import { configureSync, getConfig, getJsonLinesFormatter, reset, type Sink } from '@logtape/logtape'
import { LogLayer, type ILogLayer } from 'loglayer'
import {
  createLibLogger,
  LOG_LEVELS,
  normalizeLogLevel,
  type DiffagentLogLevel,
  type Logger,
  type LogRecord,
} from '../logging.js'

// Constants -------------------------------------------------------------------
const wideEventStorage = new AsyncLocalStorage<Record<string, unknown>>()

// Types -----------------------------------------------------------------------
export { createLibLogger, LOG_LEVELS, normalizeLogLevel }
export type { DiffagentLogLevel, ILogLayer, Logger, LogRecord, Sink }

/** Startup JSONL sink configuration for `configureAppLogger`. */
export interface LoggingConfig {
  level?: DiffagentLogLevel
  stderr?: boolean
  jsonlPath?: string
  sinks?: Record<string, Sink>
  reconfigure?: boolean
}

// API -------------------------------------------------------------------------
/**
 * Create a `LogLayer` application logger backed by `@logtape/logtape` for structured wide events.
 *
 * @param scope - Sub-category segments beneath `diffagent`.
 * @returns `LogLayer` instance writing into the shared LogTape pipeline.
 */
export function createAppLogger(scope: string | readonly string[]): ILogLayer {
  return new LogLayer({
    transport: new LogTapeTransport({ logger: createLibLogger(scope) }),
  })
}

/**
 * Resolve the active server log level from `DIFFAGENT_LOG` or `fallback`.
 *
 * @param env - Process environment map.
 * @param fallback - Default log level when `DIFFAGENT_LOG` is unset or invalid.
 * @returns Normalized LogTape log level.
 */
export function resolveLogLevel(
  env: NodeJS.ProcessEnv = process.env,
  fallback: DiffagentLogLevel = 'debug',
): DiffagentLogLevel {
  return normalizeLogLevel(env.DIFFAGENT_LOG, fallback)
}

/**
 * Configure server logging sinks once at startup (`stderr` JSONL and optional JSONL file output).
 *
 * Human-readable pretty-log transformations belong strictly in test utilities, not application sinks.
 *
 * @param options - Sink destinations and log level threshold.
 */
export function configureAppLogger(options: LoggingConfig = {}): void {
  if (getConfig() != null) {
    if (!options.reconfigure) return
    reset()
  }

  const level = options.level ?? resolveLogLevel(process.env)
  const jsonlFormatter = getJsonLinesFormatter({ properties: 'flatten' })
  const sinks: Record<string, Sink> = {}
  const activeSinks: string[] = []

  if (options.stderr !== false) {
    sinks.stderr = (record) => {
      process.stderr.write(jsonlFormatter(record))
    }
    activeSinks.push('stderr')
  }

  if (options.jsonlPath) {
    mkdirSync(dirname(options.jsonlPath), { recursive: true })
    const jsonlPath = options.jsonlPath
    sinks.jsonlFile = (record) => {
      appendFileSync(jsonlPath, jsonlFormatter(record), 'utf8')
    }
    activeSinks.push('jsonlFile')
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

/**
 * Attach structured fields to the active request's wide-event log record.
 *
 * @param fields - Key-value metadata merged into the active wide event.
 */
export function annotateWideEvent(fields: Record<string, unknown>): void {
  const store = wideEventStorage.getStore()
  if (store) Object.assign(store, fields)
}

/**
 * Run `fn` inside a request scope and emit one canonical `LogLayer` wide event on completion.
 *
 * @param logger - Application `LogLayer` logger.
 * @param eventName - Canonical event name (for example `diffagent.api.request`).
 * @param initialFields - Initial request metadata attached before running `fn`.
 * @param fn - Asynchronous handler executed inside the wide-event scope.
 * @returns Value resolved by `fn`.
 */
export async function runWithWideEvent<T>(
  logger: ILogLayer,
  eventName: string,
  initialFields: Record<string, unknown>,
  fn: () => Promise<T>,
): Promise<T> {
  const requestId =
    typeof initialFields.request_id === 'string' ? initialFields.request_id : randomUUID()
  const startedAt = performance.now()
  const fields: Record<string, unknown> = { request_id: requestId, ...initialFields }

  return await wideEventStorage.run(fields, async () => {
    try {
      return await fn()
    } catch (error) {
      fields.error = error instanceof Error ? error.message : String(error)
      throw error
    } finally {
      fields.duration_ms = Math.round((performance.now() - startedAt) * 100) / 100
      const status = typeof fields.status === 'number' ? fields.status : 200
      if (status >= 500 || fields.error) {
        logger.withMetadata(fields).error(eventName)
      } else if (status >= 400) {
        logger.withMetadata(fields).warn(eventName)
      } else {
        logger.withMetadata(fields).info(eventName)
      }
    }
  })
}
