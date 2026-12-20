import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { openAPIRouteHandler } from 'hono-openapi'
import { BotDiskStore } from 'diffagent-bot'
import { MockDiffagentDbClient, type DiffagentDbClient, type MockFixtureMode } from 'diffagent-db'
import { createAppLogger, type ILogLayer } from 'tsutils/server/logging'
import { loadApiEnv, type ApiEnv } from './env.js'
import {
  createErrorHandler,
  createLoggingMiddleware,
  createVersionMiddleware,
} from './middleware/index.js'
import { createBotRoutes, createHealthRoutes, createTestingRoutes } from './routes/index.js'
import { BotService, DIFFAGENT_API_VERSION, VersionService } from './services/index.js'

// Constants -------------------------------------------------------------------
/** Shared OpenAPI documentation metadata served at `GET /api/openapi`. */
export const OPENAPI_DOCUMENTATION = {
  info: {
    title: 'Diffagent API',
    version: DIFFAGENT_API_VERSION,
    description:
      'Swappable local-or-remote Hono HTTP and SSE API backing the Diffagent declarative bot console.',
  },
}

// Types -----------------------------------------------------------------------
/** Dependency configuration accepted by `createApiApp`. */
export interface CreateApiAppOptions {
  db?: DiffagentDbClient
  botStore?: BotDiskStore
  homeDir?: string
  fixture?: MockFixtureMode
  testingEnabled?: boolean
  apiBaseUrl?: string
  logger?: ILogLayer
}

/** Composed Hono application alongside its constructed service dependencies. */
export interface ApiAppInstance {
  app: Hono<ApiEnv>
  db: DiffagentDbClient
  botStore: BotDiskStore
  homeDir: string
  testingEnabled: boolean
}

// API -------------------------------------------------------------------------
/**
 * Compose the layered Hono `/api` application from middleware, services, and route groups.
 *
 * @param options - Optional storage, filesystem, home directory, and testing flags.
 * @returns Composed Hono app and underlying service instances.
 */
export function createApiApp(options: CreateApiAppOptions = {}): ApiAppInstance {
  const config = loadApiEnv({
    homeDir: options.homeDir,
    fixture: options.fixture,
    testingEnabled: options.testingEnabled,
  })
  const db =
    options.db ??
    new MockDiffagentDbClient({
      fixture: config.fixture,
      homeDir: config.homeDir,
      apiBaseUrl: options.apiBaseUrl,
      openRouterKeyConfigured: config.openRouterKeyConfigured,
    })
  const botStore = options.botStore ?? new BotDiskStore(config.homeDir)
  const versionService = new VersionService()
  const botService = new BotService(db, botStore)
  const logger = options.logger ?? createAppLogger(['api'])

  const app = new Hono<ApiEnv>().basePath('/api')

  app.use(
    '*',
    cors({ origin: '*', allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'] }),
  )
  app.use('*', createLoggingMiddleware(logger))
  app.use('*', createVersionMiddleware(versionService))
  app.onError(createErrorHandler(versionService))

  app.route('/health', createHealthRoutes(versionService, config.homeDir, config.testingEnabled))
  app.route('/bots', createBotRoutes(botService))

  if (config.testingEnabled) {
    app.route('/testing', createTestingRoutes(db, botStore))
  }

  app.get(
    '/openapi',
    openAPIRouteHandler(app, {
      documentation: OPENAPI_DOCUMENTATION,
    }),
  )

  return {
    app,
    db,
    botStore,
    homeDir: config.homeDir,
    testingEnabled: config.testingEnabled,
  }
}
