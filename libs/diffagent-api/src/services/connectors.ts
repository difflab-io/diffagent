import type {
  ConnectorCategory,
  ConnectorRecord,
  ConnectorStatus,
  CreateCustomMcpInput,
  DiffagentDbClient,
  ToolGatePolicy,
  UserSettingsRecord,
} from 'diffagent-db'
import { createLibLogger, type Logger } from 'tsutils/server/logging'
import { ApiHttpError } from '../error.js'

// Helpers ---------------------------------------------------------------------
function actionToStatus(action: 'connect' | 'disconnect' | 'reconnect'): ConnectorStatus {
  if (action === 'disconnect') return 'disconnected'
  return 'connected'
}

// API -------------------------------------------------------------------------
/**
 * Domain service managing workspace connectors, custom MCP servers, and desktop user settings.
 */
export class ConnectorsService {
  private readonly db: DiffagentDbClient
  private readonly logger: Logger

  /**
   * Construct a connectors and user settings service over `DiffagentDbClient`.
   *
   * @param db - Persistence boundary.
   * @param logger - Optional category logger.
   */
  constructor(db: DiffagentDbClient, logger: Logger = createLibLogger(['api', 'connectors'])) {
    this.db = db
    this.logger = logger
  }

  /** List workspace connectors filtered optionally by category. */
  async listConnectors(category?: ConnectorCategory): Promise<ConnectorRecord[]> {
    return await this.db.listConnectors(category)
  }

  /** Register a new custom MCP server enforcing reference-only credentials. */
  async createCustomMcp(input: CreateCustomMcpInput): Promise<ConnectorRecord> {
    const created = await this.db.createCustomMcp(input)
    this.logger.info('connector.mcp.created {connectorId} {transport}', {
      connectorId: created.id,
      transport: created.transport,
    })
    return created
  }

  /** Apply `connect`, `disconnect`, or `reconnect` to an existing connector. */
  async applyAction(
    connectorId: string,
    action: 'connect' | 'disconnect' | 'reconnect',
  ): Promise<ConnectorRecord> {
    const nextStatus = actionToStatus(action)
    const updated = await this.db.updateConnectorStatus(connectorId, nextStatus)
    if (!updated) {
      throw new ApiHttpError(404, 'not_found', `Connector "${connectorId}" not found`)
    }
    this.logger.info('connector.status.updated {connectorId} {status}', {
      connectorId,
      status: updated.status,
    })
    return updated
  }

  /** Read desktop user settings including home directory, API URL, and provider status. */
  async getUserSettings(): Promise<UserSettingsRecord> {
    return await this.db.getUserSettings()
  }

  /** Update mutable desktop user settings such as default write-tool gate policy. */
  async updateUserSettings(patch: {
    displayName?: string
    defaultModel?: string
    defaultWritePolicy?: ToolGatePolicy
  }): Promise<UserSettingsRecord> {
    const updated = await this.db.updateUserSettings(patch)
    this.logger.info('user.settings.updated {defaultWritePolicy}', {
      defaultWritePolicy: updated.defaultWritePolicy,
    })
    return updated
  }
}
