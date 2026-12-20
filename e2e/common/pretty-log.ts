import { mkdir, readdir, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'

// Constants -------------------------------------------------------------------
// eslint-disable-next-line no-control-regex
const ANSI_ESCAPE_PATTERN = /\u001b\[[0-9;]*[A-Za-z]/

// Helpers ---------------------------------------------------------------------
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
  return !ANSI_ESCAPE_PATTERN.test(text)
}
