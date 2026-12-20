import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import { loadConfig } from 'c12'
import type { MockFixtureMode } from 'diffagent-db'
import { normalizeLogLevel, type DiffagentLogLevel, type ILogLayer } from 'tsutils/server/logging'
import { tryValidate } from 'tsutils/zodx'
import { z } from 'zod'
import { ApiConfigError } from './error.js'

// Constants -------------------------------------------------------------------
const DEFAULT_API_HOST = '127.0.0.1'
const DEFAULT_API_PORT = 1422

const optionalText = z
  .string()
  .optional()
  .transform((value) => value?.trim() || undefined)

const portNumberSchema = z
  .number({ message: 'DIFFAGENT_API_PORT must be an integer between 0 and 65535' })
  .int('DIFFAGENT_API_PORT must be an integer between 0 and 65535')
  .min(0, 'DIFFAGENT_API_PORT must be an integer between 0 and 65535')
  .max(65535, 'DIFFAGENT_API_PORT must be an integer between 0 and 65535')

/** Zod schema validating Diffagent API environment variables in one pass. */
export const diffagentApiEnvSchema = z.object({
  DIFFAGENT_HOME: optionalText,
  DIFFAGENT_API_HOST: optionalText,
  DIFFAGENT_API_PORT: optionalText
    .transform((value) => (value === undefined ? undefined : Number(value)))
    .pipe(portNumberSchema.optional()),
  DIFFAGENT_API_FIXTURE: optionalText.pipe(z.enum(['seeded', 'empty']).optional()),
  DIFFAGENT_API_TESTING: optionalText.pipe(z.enum(['0', '1', 'true', 'false']).optional()),
  DIFFAGENT_API_LOG_PATH: optionalText,
  DIFFAGENT_LOG: optionalText,
  OPENROUTER_API_KEY: optionalText,
  OPENROUTER_BASE_URL: optionalText.pipe(
    z.url('OPENROUTER_BASE_URL must be a valid URL').optional(),
  ),
})

/** Zod schema for optional `diffagent.config.*` repository or workspace configuration files loaded via `c12`. */
export const diffagentApiFileConfigSchema = z.strictObject({
  host: z.string().trim().min(1).optional(),
  port: portNumberSchema.optional(),
  fixture: z.enum(['seeded', 'empty']).optional(),
  logLevel: z.enum(['trace', 'debug', 'info', 'warning', 'error', 'fatal']).optional(),
})

// Types -----------------------------------------------------------------------
/** Hono environment bindings shared across Diffagent API middleware and routes. */
export interface ApiEnv {
  Variables: {
    requestId: string
    logger: ILogLayer
  }
}

/** Validated file-level API configuration loaded via `c12`. */
export type DiffagentApiFileConfig = z.infer<typeof diffagentApiFileConfigSchema>

/** Typed runtime configuration resolved from environment variables and optional overrides. */
export interface DiffagentApiConfig {
  readonly homeDir: string
  readonly host: string
  readonly port: number
  readonly fixture: MockFixtureMode
  readonly testingEnabled: boolean
  readonly logLevel: DiffagentLogLevel
  readonly jsonlLogPath?: string
  readonly openRouterKeyConfigured: boolean
  readonly openRouterBaseUrl?: string
}

/** Input overrides accepted by `loadApiEnv`. */
export interface LoadApiEnvOptions {
  env?: NodeJS.ProcessEnv
  homeDir?: string
  host?: string
  port?: number
  fixture?: MockFixtureMode
  testingEnabled?: boolean
  logLevel?: DiffagentLogLevel
  jsonlLogPath?: string
}

// Helpers ---------------------------------------------------------------------
function resolveHomePath(explicitHomeDir?: string, envHomeDir?: string): string {
  if (explicitHomeDir?.trim()) return resolve(explicitHomeDir.trim())
  if (envHomeDir?.trim()) return resolve(envHomeDir.trim())
  const runtimeHome = process.env.HOME || process.env.USERPROFILE || homedir()
  return join(runtimeHome, '.diffagent')
}

// API -------------------------------------------------------------------------
/**
 * Validate Diffagent API environment variables with Zod in one pass and return typed config.
 *
 * @param options - Optional explicit overrides taking precedence over `process.env`.
 * @returns Validated immutable `DiffagentApiConfig`.
 */
export function loadApiEnv(options: LoadApiEnvOptions = {}): DiffagentApiConfig {
  const result = tryValidate(diffagentApiEnvSchema, options.env ?? process.env)
  if (!result.ok) {
    throw new ApiConfigError(`Invalid Diffagent API configuration: ${result.error}`, {
      cause: result.cause,
    })
  }
  const parsed = result.data
  const testingEnabled =
    options.testingEnabled ??
    (parsed.DIFFAGENT_API_TESTING === '1' || parsed.DIFFAGENT_API_TESTING === 'true')

  return {
    homeDir: resolveHomePath(options.homeDir, parsed.DIFFAGENT_HOME),
    host: options.host ?? parsed.DIFFAGENT_API_HOST ?? DEFAULT_API_HOST,
    port: options.port ?? parsed.DIFFAGENT_API_PORT ?? DEFAULT_API_PORT,
    fixture: options.fixture ?? parsed.DIFFAGENT_API_FIXTURE ?? 'seeded',
    testingEnabled,
    logLevel: options.logLevel ?? normalizeLogLevel(parsed.DIFFAGENT_LOG, 'debug'),
    jsonlLogPath: options.jsonlLogPath ?? parsed.DIFFAGENT_API_LOG_PATH,
    openRouterKeyConfigured: Boolean(parsed.OPENROUTER_API_KEY),
    openRouterBaseUrl: parsed.OPENROUTER_BASE_URL,
  }
}

/**
 * Resolve `DIFFAGENT_HOME` through the validated environment loader.
 *
 * @param explicitHomeDir - Optional explicit home directory override.
 * @param env - Optional environment map defaulting to `process.env`.
 * @returns Absolute home directory path.
 */
export function resolveHomeDir(
  explicitHomeDir?: string,
  env: NodeJS.ProcessEnv = process.env,
): string {
  return loadApiEnv({ homeDir: explicitHomeDir, env }).homeDir
}

/**
 * Load optional `diffagent.config.*` defaults from `cwd` via `c12` and merge with validated env vars.
 *
 * @param cwd - Directory inspected by `c12` for `diffagent.config.*` files.
 * @param options - Explicit runtime overrides taking highest precedence.
 * @returns Validated immutable `DiffagentApiConfig`.
 */
export async function loadApiConfig(
  cwd: string = process.cwd(),
  options: LoadApiEnvOptions = {},
): Promise<DiffagentApiConfig> {
  const loaded = await loadConfig<Record<string, unknown>>({
    cwd,
    name: 'diffagent',
    rcFile: false,
    globalRc: false,
    packageJson: false,
    dotenv: false,
  })
  const rawFileConfig = loaded.config && Object.keys(loaded.config).length > 0 ? loaded.config : {}
  const fileResult = tryValidate(diffagentApiFileConfigSchema, rawFileConfig)
  if (!fileResult.ok) {
    throw new ApiConfigError(`Invalid diffagent config file: ${fileResult.error}`, {
      cause: fileResult.cause,
    })
  }
  const fileConfig = fileResult.data
  return loadApiEnv({
    host: fileConfig.host,
    port: fileConfig.port,
    fixture: fileConfig.fixture,
    logLevel: fileConfig.logLevel,
    ...options,
  })
}
