import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'

// Constants -------------------------------------------------------------------
// eslint-disable-next-line no-control-regex
const ANSI_ESCAPE_PATTERN = /\u001b\[[0-9;]*[A-Za-z]/g

const LEVEL_BADGES: Readonly<Record<string, string>> = {
  trace: '⚪ TRACE',
  debug: '🔵 DEBUG',
  info: '🟢 INFO',
  warn: '🟡 WARN',
  warning: '🟡 WARN',
  error: '🔴 ERROR',
  fatal: '💥 FATAL',
}

const RESERVED_JSONL_KEYS = new Set(['@timestamp', 'timestamp', 'level', 'logger', 'message'])

// Helpers ---------------------------------------------------------------------
function stripAnsi(value: string): string {
  return value.replace(ANSI_ESCAPE_PATTERN, '')
}

function formatFieldValue(value: unknown): string {
  if (typeof value === 'string') return stripAnsi(value)
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  return stripAnsi(JSON.stringify(value))
}

async function walkTree(dir: string, prefix: string, lines: string[]): Promise<void> {
  let entries
  try {
    entries = await readdir(dir, { withFileTypes: true })
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      lines.push(`${prefix}(directory does not exist)`)
      return
    }
    throw error
  }

  const sorted = [...entries].sort((a, b) => a.name.localeCompare(b.name))
  if (sorted.length === 0) {
    lines.push(`${prefix}(empty)`)
    return
  }

  for (let index = 0; index < sorted.length; index += 1) {
    const entry = sorted[index]!
    const isLast = index === sorted.length - 1
    const connector = isLast ? '└── ' : '├── '
    const nextPrefix = prefix + (isLast ? '    ' : '│   ')
    const suffix = entry.isDirectory() ? '/' : ''
    lines.push(`${prefix}${connector}${entry.name}${suffix}`)
    if (entry.isDirectory()) {
      await walkTree(join(dir, entry.name), nextPrefix, lines)
    }
  }
}

// API -------------------------------------------------------------------------
/**
 * Transform one parsed LogTape JSONL object into a UTF-8 badge pretty-log line with zero ANSI escapes.
 *
 * @param record - Parsed JSONL log record written by the application server.
 * @returns Formatted single line (`LEVEL|timestamp: [logger] message key=value`).
 */
export function formatJsonlRecordToPretty(record: Readonly<Record<string, unknown>>): string {
  const rawLevel = typeof record.level === 'string' ? record.level.toLowerCase() : 'info'
  const badge = LEVEL_BADGES[rawLevel] ?? '🟢 INFO'
  const timestamp =
    typeof record['@timestamp'] === 'string'
      ? record['@timestamp']
      : typeof record.timestamp === 'string'
        ? record.timestamp
        : new Date().toISOString()
  const logger = typeof record.logger === 'string' ? record.logger : 'diffagent'
  const message = typeof record.message === 'string' ? stripAnsi(record.message.trim()) : ''

  const pairs: string[] = []
  for (const [key, value] of Object.entries(record)) {
    if (RESERVED_JSONL_KEYS.has(key) || value === undefined || value === null) continue
    pairs.push(`${key}=${formatFieldValue(value)}`)
  }
  const body = pairs.length > 0 ? `${message} ${pairs.join(' ')}`.trim() : message
  return `${badge}|${timestamp}: [${logger}] ${body}`
}

/**
 * Transform a JSONL log file emitted by the API into a human-readable UTF-8 badge pretty log.
 *
 * @param jsonlPath - Source JSONL log file written by the server process.
 * @param prettyPath - Destination `*.pretty.log` file for human verification.
 * @returns Full rendered pretty-log text written to `prettyPath`.
 */
export async function transformJsonlToPrettyLog(
  jsonlPath: string,
  prettyPath: string,
): Promise<string> {
  let raw = ''
  try {
    raw = await readFile(jsonlPath, 'utf8')
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
  }

  const lines = raw
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      try {
        return formatJsonlRecordToPretty(JSON.parse(line) as Record<string, unknown>)
      } catch {
        return stripAnsi(line)
      }
    })

  const rendered = lines.length > 0 ? `${lines.join('\n')}\n` : ''
  await mkdir(dirname(prettyPath), { recursive: true })
  await writeFile(prettyPath, rendered, 'utf8')
  return rendered
}

/**
 * Render a human-readable indented directory tree with explicit root location for E2E evidence.
 *
 * @param rootDir - Absolute path of the directory to snapshot.
 * @param label - Plain-English caption explaining the snapshot point (for example `Before bot creation`).
 * @returns Formatted multi-line text tree.
 */
export async function captureDirectoryTree(rootDir: string, label: string): Promise<string> {
  const absolute = resolve(rootDir)
  const lines = [`# ${label}`, `# Location: ${absolute}`, `${absolute}/`]
  await walkTree(absolute, '', lines)
  return `${lines.join('\n')}\n`
}

/**
 * Write a pretty-printed JSON payload snapshot inside an E2E test output directory.
 *
 * @param payloadsDir - Destination `payloads/` folder for the active test.
 * @param filename - File basename (for example `before-bots.json`).
 * @param payload - Serializable value written with 2-space indentation.
 * @returns Absolute path of the written snapshot file.
 */
export async function writePayloadSnapshot(
  payloadsDir: string,
  filename: string,
  payload: unknown,
): Promise<string> {
  await mkdir(payloadsDir, { recursive: true })
  const target = join(payloadsDir, filename)
  await writeFile(target, `${JSON.stringify(payload, null, 2)}\n`, 'utf8')
  return target
}

/**
 * Write a formatted text artifact (such as a before/after directory tree) inside `payloadsDir`.
 *
 * @param payloadsDir - Destination `payloads/` folder for the active test.
 * @param filename - File basename (for example `after-agents-tree.txt`).
 * @param content - UTF-8 text content.
 * @returns Absolute path of the written text artifact.
 */
export async function writeTextSnapshot(
  payloadsDir: string,
  filename: string,
  content: string,
): Promise<string> {
  await mkdir(payloadsDir, { recursive: true })
  const target = join(payloadsDir, filename)
  await writeFile(target, content, 'utf8')
  return target
}

/**
 * Check whether a file-friendly pretty log contains raw ANSI escape sequences.
 *
 * @param text - Contents read from `api.pretty.log`.
 * @returns `true` when zero raw ANSI escape codes appear.
 */
export function hasNoAnsiEscapes(text: string): boolean {
  return !new RegExp(ANSI_ESCAPE_PATTERN.source).test(text)
}
