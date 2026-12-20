import { homedir } from 'node:os'
import { join } from 'node:path'
import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { openAPIRouteHandler } from 'hono-openapi'
import { MockDiffagentDbClient, type DiffagentDbClient, type MockFixtureMode } from 'diffagent-db'
import { createAppLogger, type ILogLayer } from './logging.js'
import {
  createErrorHandler,
  createLoggingMiddleware,
  createVersionMiddleware,
} from './middleware/index.js'
import { createBotRoutes, createHealthRoutes, createTestingRoutes } from './routes/index.js'
import {
  AgentFsStore,
  BotService,
  DIFFAGENT_API_VERSION,
  VersionService,
} from './services/index.js'
import type { ApiEnv } from './types.js'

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
  agentFs?: AgentFsStore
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
  agentFs: AgentFsStore
  homeDir: string
  testingEnabled: boolean
}

// Helpers ---------------------------------------------------------------------
/** Resolve the active `DIFFAGENT_HOME` directory from options or environment. */
export function resolveHomeDir(explicitHomeDir?: string): string {
  const envHome = process.env.DIFFAGENT_HOME?.trim()
  return explicitHomeDir?.trim() || envHome || join(homedir(), '.diffagent')
}

// API -------------------------------------------------------------------------
/**
 * Compose the layered Hono `/api` application from middleware, services, and route groups.
 *
 * @param options - Optional storage, filesystem, home directory, and testing flags.
 * @returns Composed Hono app and underlying service instances.
 */
export function createApiApp(options: CreateApiAppOptions = {}): ApiAppInstance {
  const homeDir = resolveHomeDir(options.homeDir)
  const testingEnabled = options.testingEnabled ?? process.env.DIFFAGENT_API_TESTING === '1'
  const db =
    options.db ??
    new MockDiffagentDbClient({
      fixture: options.fixture ?? 'seeded',
      homeDir,
      apiBaseUrl: options.apiBaseUrl,
      openRouterKeyConfigured: Boolean(process.env.OPENROUTER_API_KEY?.trim()),
    })
  const agentFs = options.agentFs ?? new AgentFsStore(homeDir)
  const versionService = new VersionService()
  const botService = new BotService(db, agentFs)
  const logger = options.logger ?? createAppLogger(['api'])

  const app = new Hono<ApiEnv>().basePath('/api')

  app.use(
    '*',
    cors({ origin: '*', allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'] }),
  )
  app.use('*', createLoggingMiddleware(logger))
  app.use('*', createVersionMiddleware(versionService))
  app.onError(createErrorHandler(versionService))

  app.route('/health', createHealthRoutes(versionService, homeDir, testingEnabled))
  app.route('/bots', createBotRoutes(botService))

  if (testingEnabled) {
    app.route('/testing', createTestingRoutes(db, agentFs))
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
    agentFs,
    homeDir,
    testingEnabled,
  }
}
