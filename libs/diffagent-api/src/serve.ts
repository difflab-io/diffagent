import type { MockFixtureMode } from 'diffagent-db'
import { configureAppLogger, createAppLogger, type DiffagentLogLevel } from 'tsutils/server/logging'
import { createApiApp, type ApiAppInstance } from './app.js'
import { loadApiConfig } from './env.js'

// Types -----------------------------------------------------------------------
/** Startup configuration for the standalone local Bun Hono API server. */
export interface StartApiServerOptions {
  host?: string
  port?: number
  homeDir?: string
  fixture?: MockFixtureMode
  testingEnabled?: boolean
  logLevel?: DiffagentLogLevel
  jsonlLogPath?: string
  stderrLogs?: boolean
}

/** Running Bun Hono server handle with resolved base URL and clean shutdown hook. */
export interface RunningApiServer {
  url: string
  apiUrl: string
  port: number
  instance: ApiAppInstance
  stop: () => Promise<void>
}

// API -------------------------------------------------------------------------
/**
 * Start the standalone local Bun HTTP server hosting the Diffagent Hono `/api` app.
 *
 * @param options - Bind address, isolated home directory, fixture mode, and JSONL log destination.
 * @returns Running server handle with `apiUrl` and graceful `stop()`.
 */
export async function startApiServer(
  options: StartApiServerOptions = {},
): Promise<RunningApiServer> {
  const config = await loadApiConfig(process.cwd(), {
    host: options.host,
    port: options.port,
    homeDir: options.homeDir,
    fixture: options.fixture,
    testingEnabled: options.testingEnabled,
    logLevel: options.logLevel,
    jsonlLogPath: options.jsonlLogPath,
  })

  configureAppLogger({
    level: config.logLevel,
    stderr: options.stderrLogs ?? true,
    jsonlPath: config.jsonlLogPath,
  })

  const logger = createAppLogger(['api'])
  let serverPort = config.port
  const instance = createApiApp({
    homeDir: config.homeDir,
    fixture: config.fixture,
    testingEnabled: config.testingEnabled,
    apiBaseUrl: `http://${config.host}:${serverPort}/api`,
    logger,
  })

  if (config.fixture === 'seeded') {
    const bots = await instance.db.listBots()
    for (const bot of bots) {
      await instance.botStore.scaffoldBot(bot.slug, bot.soul, bot.name)
    }
  }

  const server = Bun.serve({
    hostname: config.host,
    port: config.port,
    fetch: instance.app.fetch,
  })
  serverPort = server.port ?? config.port
  const url = `http://${config.host}:${serverPort}`
  const apiUrl = `${url}/api`

  logger
    .withMetadata({
      url,
      api_url: apiUrl,
      home_dir: config.homeDir,
      fixture: config.fixture,
      testing_enabled: config.testingEnabled,
    })
    .info('diffagent.api.started')

  return {
    url,
    apiUrl,
    port: serverPort,
    instance,
    stop: async () => {
      server.stop(true)
      logger.withMetadata({ url }).info('diffagent.api.stopped')
    },
  }
}

if (import.meta.main) {
  const running = await startApiServer()
  process.stdout.write(
    `${JSON.stringify({ event: 'ready', url: running.url, apiUrl: running.apiUrl, port: running.port })}\n`,
  )
  const shutdown = () => {
    void running.stop().finally(() => process.exit(0))
  }
  process.on('SIGINT', shutdown)
  process.on('SIGTERM', shutdown)
}
