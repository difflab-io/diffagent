import { AsyncLocalStorage } from 'node:async_hooks'
import { randomUUID } from 'node:crypto'
import { appendFileSync, mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { LogTapeTransport } from '@loglayer/transport-logtape'
import {
  configureSync,
  getConfig,
  getJsonLinesFormatter,
  getLogger as logtapeGetLogger,
  reset,
  type Logger,
  type LogLevel,
  type LogRecord,
  type Sink,
} from '@logtape/logtape'
import { LogLayer, type ILogLayer } from 'loglayer'

// Constants -------------------------------------------------------------------
const LOG_LEVELS: readonly LogLevel[] = ['trace', 'debug', 'info', 'warning', 'error', 'fatal']

const LEVEL_BADGES: Record<LogLevel, string> = {
  trace: '⚪ TRACE',
  debug: '🔵 DEBUG',
  info: '🟢 INFO',
  warning: '🟡 WARN',
  error: '🔴 ERROR',
  fatal: '💥 FATAL',
}

// eslint-disable-next-line no-control-regex
const ANSI_ESCAPE_PATTERN = /\u001b\[[0-9;]*[A-Za-z]/g

const wideEventStorage = new AsyncLocalStorage<Record<string, unknown>>()

// Types -----------------------------------------------------------------------
/** Supported Diffagent runtime log levels backed by LogTape. */
export type DiffagentLogLevel = LogLevel
export type { ILogLayer, Logger, LogRecord, Sink }

/** Startup sink and file configuration for `configureAppLogger`. */
export interface LoggingConfig {
  level?: DiffagentLogLevel
  stderr?: boolean
  jsonlPath?: string
  prettyPath?: string
  sinks?: Record<string, Sink>
  reconfigure?: boolean
}

// Helpers ---------------------------------------------------------------------
function stripAnsi(value: string): string {
  return value.replace(ANSI_ESCAPE_PATTERN, '')
}

function renderMessage(record: LogRecord): string {
  const parts: string[] = []
  for (let index = 0; index < record.message.length; index += 1) {
    const part = record.message[index]
    if (typeof part === 'string') {
      parts.push(part)
    } else if (part !== undefined) {
      parts.push(typeof part === 'object' ? JSON.stringify(part) : String(part))
    }
  }
  return stripAnsi(parts.join('').trim())
}

function formatProperties(properties: Readonly<Record<string, unknown>>): string {
  const pairs: string[] = []
  for (const [key, value] of Object.entries(properties)) {
    if (value === undefined || value === null) continue
    const serialized =
      typeof value === 'string'
        ? stripAnsi(value)
        : typeof value === 'number' || typeof value === 'boolean'
          ? String(value)
          : JSON.stringify(value)
    pairs.push(`${key}=${serialized}`)
  }
  return pairs.join(' ')
}

// API -------------------------------------------------------------------------
/**
 * Format one LogTape record as a file-friendly UTF-8 badge line with zero ANSI escapes.
 *
 * @param record - Structured LogTape record emitted by a service or library.
 * @returns Single trailing-newline line matching `LEVEL|timestamp: [logger] message fields`.
 */
export function formatPrettyLogRecord(record: LogRecord): string {
  const badge = LEVEL_BADGES[record.level] ?? '🟢 INFO'
  const timestamp = new Date(record.timestamp).toISOString()
  const category = record.category.join('.')
  const message = renderMessage(record)
  const fields = formatProperties(record.properties)
  const body = fields ? `${message} ${fields}`.trim() : message
  return `${badge}|${timestamp}: [${category}] ${body}\n`
}

/**
 * Acquire a minimal `@logtape/logtape` library logger under `['diffagent', ...]` without configuring sinks.
 *
 * @param scope - Sub-category segments beneath `diffagent`.
 * @returns Category-scoped LogTape logger.
 */
export function createLibLogger(scope: string | readonly string[]): Logger {
  const parts = typeof scope === 'string' ? [scope] : scope
  return logtapeGetLogger(['diffagent', ...parts])
}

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
 * Resolve the active log level from `DIFFAGENT_LOG` or `fallback`.
 *
 * @param env - Process environment map.
 * @param fallback - Default log level when `DIFFAGENT_LOG` is unset or invalid.
 * @returns Normalized LogTape log level.
 */
export function resolveLogLevel(
  env: NodeJS.ProcessEnv = process.env,
  fallback: DiffagentLogLevel = 'debug',
): DiffagentLogLevel {
  const raw = (env.DIFFAGENT_LOG ?? '').trim().toLowerCase()
  if (raw === 'warn') return 'warning'
  return (LOG_LEVELS as readonly string[]).includes(raw) ? (raw as DiffagentLogLevel) : fallback
}

/**
 * Configure application logging sinks once at startup (`stderr`, JSONL file, and UTF-8 badge pretty log).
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

  if (options.prettyPath) {
    mkdirSync(dirname(options.prettyPath), { recursive: true })
    const prettyPath = options.prettyPath
    sinks.prettyFile = (record) => {
      appendFileSync(prettyPath, formatPrettyLogRecord(record), 'utf8')
    }
    activeSinks.push('prettyFile')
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
