import type { MockFixtureMode } from 'diffagent-db'
import { createApiApp, resolveHomeDir, type ApiAppInstance } from './app.js'
import { configureAppLogger, createAppLogger, type DiffagentLogLevel } from './logging.js'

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
  prettyLogPath?: string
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
 * @param options - Bind address, isolated home directory, fixture mode, and log destinations.
 * @returns Running server handle with `apiUrl` and graceful `stop()`.
 */
export async function startApiServer(
  options: StartApiServerOptions = {},
): Promise<RunningApiServer> {
  const host = options.host ?? '127.0.0.1'
  const requestedPort = options.port ?? Number(process.env.DIFFAGENT_API_PORT ?? 1422)
  const homeDir = resolveHomeDir(options.homeDir)
  const fixture: MockFixtureMode =
    options.fixture ?? (process.env.DIFFAGENT_API_FIXTURE === 'empty' ? 'empty' : 'seeded')
  const testingEnabled = options.testingEnabled ?? process.env.DIFFAGENT_API_TESTING === '1'

  configureAppLogger({
    level: options.logLevel,
    stderr: options.stderrLogs ?? true,
    jsonlPath: options.jsonlLogPath ?? process.env.DIFFAGENT_API_LOG_PATH,
    prettyPath: options.prettyLogPath ?? process.env.DIFFAGENT_API_PRETTY_LOG_PATH,
  })

  const logger = createAppLogger(['api'])
  let serverPort = requestedPort
  const instance = createApiApp({
    homeDir,
    fixture,
    testingEnabled,
    apiBaseUrl: `http://${host}:${serverPort}/api`,
    logger,
  })

  if (fixture === 'seeded') {
    const bots = await instance.db.listBots()
    for (const bot of bots) {
      await instance.agentFs.scaffoldAgent(bot.slug, bot.soul)
    }
  }

  const server = Bun.serve({
    hostname: host,
    port: requestedPort,
    fetch: instance.app.fetch,
  })
  serverPort = server.port ?? requestedPort
  const url = `http://${host}:${serverPort}`
  const apiUrl = `${url}/api`

  logger
    .withMetadata({
      url,
      api_url: apiUrl,
      home_dir: homeDir,
      fixture,
      testing_enabled: testingEnabled,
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
