import type {
  ApprovalDecision,
  ApprovalRequest,
  BotConnectionPolicy,
  BotRecord,
  ChatMessageRecord,
  ConnectorCategory,
  ConnectorRecord,
  ConnectorStatus,
  CreateBotInput,
  CreateCustomMcpInput,
  MessageFeed,
  MetricsQuery,
  MetricsResponseDto,
  SessionDetail,
  SessionFilter,
  SessionSummary,
  UpdateBotInput,
  UserSettingsRecord,
} from './models/index.js'

// Types -----------------------------------------------------------------------
/** Reset mode supported by local mock database fixtures in development and E2E tests. */
export type MockFixtureMode = 'seeded' | 'empty'

/**
 * Persistence boundary for all structured Diffagent state.
 *
 * Swap `MockDiffagentDbClient` for SQLite or Postgres without changing Hono routes or UI code.
 */
export interface DiffagentDbClient {
  /** List all configured bots ordered by creation timestamp. */
  listBots(): Promise<BotRecord[]>
  /** Fetch one bot by slug identifier, or `null` when absent. */
  getBot(botId: string): Promise<BotRecord | null>
  /** Create and persist a new bot record. */
  createBot(input: CreateBotInput): Promise<BotRecord>
  /** Patch editable General metadata or avatar fields on a bot. */
  updateBot(botId: string, patch: UpdateBotInput): Promise<BotRecord | null>
  /** Delete a bot and its associated messages and sessions. */
  deleteBot(botId: string): Promise<boolean>
  /** Replace the per-bot connector enablement and tool approval policy list. */
  updateBotConnections(botId: string, connections: BotConnectionPolicy[]): Promise<BotRecord | null>
  /** Fetch the persistent desktop chat stream and unread cursor for a bot. */
  listMessages(botId: string): Promise<MessageFeed | null>
  /** Append a chat message to a bot stream and update unread state when requested. */
  appendMessage(
    botId: string,
    message: ChatMessageRecord,
    options?: { markUnread?: boolean },
  ): Promise<ChatMessageRecord>
  /** Advance a bot's read cursor and reset its unread count to zero. */
  markRead(botId: string, lastReadMessageId: string): Promise<{ unreadCount: number } | null>
  /** Resolve a pending inline tool approval card and optionally persist an `allow` gate policy. */
  resolveApproval(
    botId: string,
    approvalId: string,
    decision: ApprovalDecision,
  ): Promise<ApprovalRequest | null>
  /** List multi-channel sessions for a bot with optional channel and search filters. */
  listSessions(botId: string, filter?: SessionFilter): Promise<SessionSummary[]>
  /** Fetch a single session summary and full message transcript. */
  getSession(botId: string, sessionId: string): Promise<SessionDetail | null>
  /** Record a completed or failed agent run into the metrics rollup store. */
  recordRun(run: {
    botId: string
    sessionId: string
    channel: 'desktop' | 'slack' | 'discord' | 'web'
    model: string
    status: 'succeeded' | 'failed' | 'cancelled'
    durationMs: number
    tokensInput: number
    tokensOutput: number
    tokensCached: number
    costUsdMicros: number
  }): Promise<void>
  /** Query scoped Difflab-aligned metrics counters, buckets, model usage, and tool summaries. */
  queryMetrics(query: MetricsQuery): Promise<MetricsResponseDto>
  /** List workspace connectors filtered optionally by category. */
  listConnectors(category?: ConnectorCategory): Promise<ConnectorRecord[]>
  /** Register a new custom MCP connector storing only a credential reference. */
  createCustomMcp(input: CreateCustomMcpInput): Promise<ConnectorRecord>
  /** Update connection status on an existing connector. */
  updateConnectorStatus(
    connectorId: string,
    status: ConnectorStatus,
  ): Promise<ConnectorRecord | null>
  /** Read desktop user preferences and active host configuration metadata. */
  getUserSettings(): Promise<UserSettingsRecord>
  /** Update mutable desktop user preferences. */
  updateUserSettings(
    patch: Partial<Pick<UserSettingsRecord, 'displayName' | 'defaultModel' | 'defaultWritePolicy'>>,
  ): Promise<UserSettingsRecord>
  /** Reset in-memory state to a deterministic fixture set when running mock storage. */
  reset?(fixture?: MockFixtureMode): Promise<void>
}
