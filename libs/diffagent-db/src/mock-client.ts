import { buildDefaultSoul } from 'diffagent-bot'
import { createLibLogger } from 'tsutils/logging'
import type { DiffagentDbClient, MockFixtureMode } from './client.js'
import {
  createEmptyFixtureState,
  createSeededFixtureState,
  type MockDbSeedState,
} from './fixtures.js'
import {
  DEFAULT_BOT_MODEL,
  slugifyIdentifier,
  type AgentRunSummary,
  type ApprovalDecision,
  type ApprovalRequest,
  type BotConnectionPolicy,
  type BotRecord,
  type ChannelKind,
  type ChatMessageRecord,
  type ConnectorCategory,
  type ConnectorRecord,
  type ConnectorStatus,
  type CreateBotInput,
  type CreateCustomMcpInput,
  type MessageFeed,
  type MetricsCounters,
  type MetricsGranularity,
  type MetricsQuery,
  type MetricsResponseDto,
  type ModelUsage,
  type SessionDetail,
  type SessionFilter,
  type SessionSummary,
  type UpdateBotInput,
  type UserSettingsRecord,
} from './models/index.js'

// Constants -------------------------------------------------------------------
const logger = createLibLogger(['db'])

const DEFAULT_AVATAR_COLORS = [
  { primaryColor: '#2563eb', secondaryColor: '#93c5fd' },
  { primaryColor: '#7c3aed', secondaryColor: '#ddd6fe' },
  { primaryColor: '#059669', secondaryColor: '#a7f3d0' },
  { primaryColor: '#d97706', secondaryColor: '#fde68a' },
  { primaryColor: '#dc2626', secondaryColor: '#fecaca' },
] as const

// Types -----------------------------------------------------------------------
/** Configuration options for `MockDiffagentDbClient`. */
export interface MockDbClientOptions {
  fixture?: MockFixtureMode
  homeDir?: string
  apiBaseUrl?: string
  openRouterKeyConfigured?: boolean
}

// Helpers ---------------------------------------------------------------------
function clone<T>(value: T): T {
  return structuredClone(value)
}

function emptyCounters(): MetricsCounters {
  return {
    runs: 0,
    succeeded: 0,
    failed: 0,
    cancelled: 0,
    durationMs: 0,
    tokensInput: 0,
    tokensOutput: 0,
    tokensCached: 0,
    costUsdMicros: 0,
    custom: {},
  }
}

function addRunToCounters(counters: MetricsCounters, run: AgentRunSummary): void {
  counters.runs += 1
  if (run.status === 'succeeded') counters.succeeded += 1
  if (run.status === 'failed') counters.failed += 1
  if (run.status === 'cancelled') counters.cancelled += 1
  counters.durationMs += run.durationMs
  counters.tokensInput += run.tokensInput
  counters.tokensOutput += run.tokensOutput
  counters.tokensCached += run.tokensCached
  counters.costUsdMicros += run.costUsdMicros
}

function computePercentile(values: readonly number[], percentile: number): number {
  if (values.length === 0) return 0
  const sorted = [...values].sort((a, b) => a - b)
  const index = Math.min(sorted.length - 1, Math.max(0, Math.ceil(percentile * sorted.length) - 1))
  return sorted[index] ?? 0
}

function bucketStartForTimestamp(isoTimestamp: string, granularity: MetricsGranularity): string {
  const date = new Date(isoTimestamp)
  const year = date.getUTCFullYear()
  const month = String(date.getUTCMonth() + 1).padStart(2, '0')
  const day = String(date.getUTCDate()).padStart(2, '0')
  if (granularity === 'year') return `${year}-01-01`
  if (granularity === 'month') return `${year}-${month}-01`
  if (granularity === 'week') {
    const weekday = (date.getUTCDay() + 6) % 7
    const monday = new Date(Date.UTC(year, date.getUTCMonth(), date.getUTCDate() - weekday))
    return monday.toISOString().slice(0, 10)
  }
  return `${year}-${month}-${day}`
}

function toSessionSummary(detail: SessionDetail): SessionSummary {
  const { messages: _ignored, ...summary } = detail
  void _ignored
  return clone(summary)
}

// API -------------------------------------------------------------------------
/**
 * In-memory implementation of `DiffagentDbClient` backed by deterministic seeded fixtures.
 */
export class MockDiffagentDbClient implements DiffagentDbClient {
  private readonly options: MockDbClientOptions
  private state: MockDbSeedState

  /**
   * Initialize an isolated in-memory mock database client.
   *
   * @param options - Optional fixture mode and runtime metadata.
   */
  constructor(options: MockDbClientOptions = {}) {
    this.options = options
    this.state = this.buildState(options.fixture ?? 'seeded')
  }

  /** List all bots ordered by creation time. */
  async listBots(): Promise<BotRecord[]> {
    return clone(this.state.bots)
  }

  /** Fetch one bot by ID or slug, or `null` when missing. */
  async getBot(botId: string): Promise<BotRecord | null> {
    const bot = this.state.bots.find((item) => item.id === botId || item.slug === botId)
    return bot ? clone(bot) : null
  }

  /** Create a new bot with unique slug and starter `SOUL.md` content. */
  async createBot(input: CreateBotInput): Promise<BotRecord> {
    const baseSlug = input.slug ?? slugifyIdentifier(input.name)
    let slug = baseSlug
    let suffix = 2
    while (this.state.bots.some((item) => item.slug === slug)) {
      slug = `${baseSlug}-${suffix++}`
    }

    const now = new Date().toISOString()
    const palette = DEFAULT_AVATAR_COLORS[this.state.bots.length % DEFAULT_AVATAR_COLORS.length]!
    const bot: BotRecord = {
      id: slug,
      slug,
      name: input.name.trim(),
      model: input.model ?? this.state.userSettings.defaultModel ?? DEFAULT_BOT_MODEL,
      avatar: input.avatar ?? {
        id: `bot-${String((this.state.bots.length % 24) + 1).padStart(2, '0')}`,
        primaryColor: palette.primaryColor,
        secondaryColor: palette.secondaryColor,
        shape: 'squircle',
      },
      soul: input.soul ?? buildDefaultSoul(input.name.trim()),
      unreadCount: 0,
      lastReadMessageId: null,
      connections: [],
      createdAt: now,
      updatedAt: now,
    }

    this.state.bots.push(bot)
    this.state.messagesByBot[bot.id] = []
    this.state.sessionsByBot[bot.id] = []
    this.state.topToolsByBot[bot.id] = []
    logger.debug('db.bot.created {botId}', { botId: bot.id })
    return clone(bot)
  }

  /** Patch General metadata, `SOUL.md`, or avatar fields on a bot. */
  async updateBot(botId: string, patch: UpdateBotInput): Promise<BotRecord | null> {
    const bot = this.state.bots.find((item) => item.id === botId)
    if (!bot) return null
    if (patch.name !== undefined) bot.name = patch.name.trim()
    if (patch.model !== undefined) bot.model = patch.model.trim()
    if (patch.avatar !== undefined) bot.avatar = clone(patch.avatar)
    if (patch.soul !== undefined) bot.soul = patch.soul
    bot.updatedAt = new Date().toISOString()
    logger.debug('db.bot.updated {botId}', { botId })
    return clone(bot)
  }

  /** Delete a bot and its associated messages and sessions. */
  async deleteBot(botId: string): Promise<boolean> {
    const index = this.state.bots.findIndex((item) => item.id === botId)
    if (index === -1) return false
    this.state.bots.splice(index, 1)
    delete this.state.messagesByBot[botId]
    delete this.state.sessionsByBot[botId]
    delete this.state.topToolsByBot[botId]
    this.state.runs = this.state.runs.filter((run) => run.botId !== botId)
    logger.debug('db.bot.deleted {botId}', { botId })
    return true
  }

  /** Replace per-bot connector enablement and tool approval policies. */
  async updateBotConnections(
    botId: string,
    connections: BotConnectionPolicy[],
  ): Promise<BotRecord | null> {
    const bot = this.state.bots.find((item) => item.id === botId)
    if (!bot) return null
    bot.connections = clone(connections)
    bot.updatedAt = new Date().toISOString()
    logger.debug('db.bot.connections.updated {botId}', { botId, count: connections.length })
    return clone(bot)
  }

  /** Fetch the persistent message feed and first unread cursor for a bot. */
  async listMessages(botId: string): Promise<MessageFeed | null> {
    const bot = this.state.bots.find((item) => item.id === botId)
    if (!bot) return null
    const messages = this.state.messagesByBot[botId] ?? []
    let firstUnreadId: string | null = null
    if (bot.unreadCount > 0 && messages.length > 0) {
      const startIndex = Math.max(0, messages.length - bot.unreadCount)
      firstUnreadId = messages[startIndex]?.id ?? null
    }
    return {
      botId,
      messages: clone(messages),
      unreadCount: bot.unreadCount,
      firstUnreadId,
    }
  }

  /** Append one chat message and optionally increment the bot unread badge count. */
  async appendMessage(
    botId: string,
    message: ChatMessageRecord,
    options?: { markUnread?: boolean },
  ): Promise<ChatMessageRecord> {
    const bot = this.state.bots.find((item) => item.id === botId)
    if (!bot) {
      throw new Error(`Bot "${botId}" not found`)
    }
    const list = this.state.messagesByBot[botId] ?? []
    list.push(clone(message))
    this.state.messagesByBot[botId] = list
    if (options?.markUnread) {
      bot.unreadCount += 1
    } else {
      bot.lastReadMessageId = message.id
    }
    bot.updatedAt = message.createdAt
    return clone(message)
  }

  /** Clear a bot's unread count and advance its read cursor. */
  async markRead(
    botId: string,
    lastReadMessageId: string,
  ): Promise<{ unreadCount: number } | null> {
    const bot = this.state.bots.find((item) => item.id === botId)
    if (!bot) return null
    bot.lastReadMessageId = lastReadMessageId
    bot.unreadCount = 0
    return { unreadCount: 0 }
  }

  /** Resolve a pending inline tool approval card and optionally persist an `allow` policy. */
  async resolveApproval(
    botId: string,
    approvalId: string,
    decision: ApprovalDecision,
  ): Promise<ApprovalRequest | null> {
    const bot = this.state.bots.find((item) => item.id === botId)
    if (!bot) return null
    const messages = this.state.messagesByBot[botId] ?? []
    for (const msg of messages) {
      if (msg.approval && msg.approval.id === approvalId) {
        msg.approval.status = decision
        msg.approval.resolvedAt = new Date().toISOString()
        if (decision === 'always_allow') {
          const existing = bot.connections.find((c) => c.connectorId === msg.approval!.connectorId)
          if (existing) {
            existing.enabled = true
            existing.tools[msg.approval.toolName] = 'allow'
          } else {
            bot.connections.push({
              connectorId: msg.approval.connectorId,
              enabled: true,
              tools: { [msg.approval.toolName]: 'allow' },
            })
          }
        }
        return clone(msg.approval)
      }
    }
    return null
  }

  /** List multi-channel sessions matching optional channel and text filters. */
  async listSessions(botId: string, filter: SessionFilter = {}): Promise<SessionSummary[]> {
    const sessions = this.state.sessionsByBot[botId] ?? []
    const needle = filter.query?.trim().toLowerCase() ?? ''
    return sessions
      .filter((item) => {
        if (filter.channel && item.channel !== filter.channel) return false
        if (!needle) return true
        return (
          item.id.toLowerCase().includes(needle) ||
          item.title.toLowerCase().includes(needle) ||
          item.participant.toLowerCase().includes(needle) ||
          item.channelContext.toLowerCase().includes(needle)
        )
      })
      .map(toSessionSummary)
  }

  /** Fetch one session summary and its full message transcript. */
  async getSession(botId: string, sessionId: string): Promise<SessionDetail | null> {
    const sessions = this.state.sessionsByBot[botId] ?? []
    const found = sessions.find((item) => item.id === sessionId)
    return found ? clone(found) : null
  }

  /** Record a run into the in-memory metrics series. */
  async recordRun(run: {
    botId: string
    sessionId: string
    channel: ChannelKind
    model: string
    status: 'succeeded' | 'failed' | 'cancelled'
    durationMs: number
    tokensInput: number
    tokensOutput: number
    tokensCached: number
    costUsdMicros: number
  }): Promise<void> {
    this.state.runs.unshift({
      id: `run-${Date.now()}-${this.state.runs.length + 1}`,
      ...run,
      startedAt: new Date().toISOString(),
    })
  }

  /** Query scoped Difflab-aligned metrics counters, buckets, channel breakdowns, and model usage. */
  async queryMetrics(query: MetricsQuery): Promise<MetricsResponseDto> {
    const filtered = this.state.runs.filter((run) => {
      if (query.botId && run.botId !== query.botId) return false
      if (query.channel && run.channel !== query.channel) return false
      if (query.model && run.model !== query.model) return false
      const datePrefix = run.startedAt.slice(0, 10)
      if (query.from && datePrefix < query.from.slice(0, 10)) return false
      if (query.to && datePrefix > query.to.slice(0, 10)) return false
      return true
    })

    const totals = emptyCounters()
    const bucketMap = new Map<string, MetricsCounters>()
    const channelMap = new Map<ChannelKind, MetricsCounters>()
    const modelMap = new Map<string, ModelUsage>()
    const durations: number[] = []

    for (const run of filtered) {
      addRunToCounters(totals, run)
      durations.push(run.durationMs)

      const bucketKey = bucketStartForTimestamp(run.startedAt, query.granularity)
      const bucketCounters = bucketMap.get(bucketKey) ?? emptyCounters()
      addRunToCounters(bucketCounters, run)
      bucketMap.set(bucketKey, bucketCounters)

      const channelCounters = channelMap.get(run.channel) ?? emptyCounters()
      addRunToCounters(channelCounters, run)
      channelMap.set(run.channel, channelCounters)

      const modelEntry = modelMap.get(run.model) ?? {
        harness: 'pi-openrouter',
        model: run.model,
        tokensInput: 0,
        tokensOutput: 0,
        tokensCached: 0,
        costUsdMicros: 0,
        calls: 0,
      }
      modelEntry.tokensInput += run.tokensInput
      modelEntry.tokensOutput += run.tokensOutput
      modelEntry.tokensCached += run.tokensCached
      modelEntry.costUsdMicros += run.costUsdMicros
      modelEntry.calls += 1
      modelMap.set(run.model, modelEntry)
    }

    totals.custom = {
      p50DurationMs: computePercentile(durations, 0.5),
      p95DurationMs: computePercentile(durations, 0.95),
      sessions: new Set(filtered.map((run) => run.sessionId)).size,
    }

    const availableModels = Array.from(new Set(this.state.runs.map((run) => run.model))).sort()
    const topTools = query.botId
      ? clone(this.state.topToolsByBot[query.botId] ?? [])
      : clone(Object.values(this.state.topToolsByBot).flat())

    return {
      granularity: query.granularity,
      scope: {
        botId: query.botId ?? null,
        channel: query.channel ?? null,
        model: query.model ?? null,
      },
      availableModels,
      totals,
      buckets: Array.from(bucketMap.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([bucketStart, counters]) => ({ bucketStart, counters })),
      byChannel: Array.from(channelMap.entries()).map(([channel, counters]) => ({
        channel,
        counters,
      })),
      modelUsage: Array.from(modelMap.values()),
      topTools,
      recentRuns: clone(filtered.slice(0, 20)),
    }
  }

  /** List connectors optionally filtered by category. */
  async listConnectors(category?: ConnectorCategory): Promise<ConnectorRecord[]> {
    const items = category
      ? this.state.connectors.filter((item) => item.category === category)
      : this.state.connectors
    return clone(items)
  }

  /** Register a custom MCP server using only a validated credential reference. */
  async createCustomMcp(input: CreateCustomMcpInput): Promise<ConnectorRecord> {
    const baseId = slugifyIdentifier(input.name)
    let id = baseId
    let suffix = 2
    while (this.state.connectors.some((item) => item.id === id)) {
      id = `${baseId}-${suffix++}`
    }
    const connector: ConnectorRecord = {
      id,
      name: input.name.trim(),
      subtitle: input.transport === 'stdio' ? 'Custom stdio MCP' : 'Custom HTTP MCP',
      category: 'custom_mcp',
      status: 'connected',
      transport: input.transport,
      endpointOrCommand: input.endpointOrCommand.trim(),
      credentialRef: input.credentialRef.trim(),
      tools: [`${id}.query`],
    }
    this.state.connectors.push(connector)
    return clone(connector)
  }

  /** Update connection status on a connector. */
  async updateConnectorStatus(
    connectorId: string,
    status: ConnectorStatus,
  ): Promise<ConnectorRecord | null> {
    const connector = this.state.connectors.find((item) => item.id === connectorId)
    if (!connector) return null
    connector.status = status
    return clone(connector)
  }

  /** Read desktop user preferences. */
  async getUserSettings(): Promise<UserSettingsRecord> {
    return clone(this.state.userSettings)
  }

  /** Patch mutable desktop user preferences. */
  async updateUserSettings(
    patch: Partial<Pick<UserSettingsRecord, 'displayName' | 'defaultModel' | 'defaultWritePolicy'>>,
  ): Promise<UserSettingsRecord> {
    if (patch.displayName !== undefined) {
      this.state.userSettings.displayName = patch.displayName.trim()
    }
    if (patch.defaultModel !== undefined) {
      this.state.userSettings.defaultModel = patch.defaultModel.trim()
    }
    if (patch.defaultWritePolicy !== undefined) {
      this.state.userSettings.defaultWritePolicy = patch.defaultWritePolicy
    }
    return clone(this.state.userSettings)
  }

  /** Reset in-memory state to `seeded` or `empty` fixture data. */
  async reset(fixture: MockFixtureMode = 'seeded'): Promise<void> {
    this.state = this.buildState(fixture)
    logger.debug('db.reset {fixture}', { fixture })
  }

  private buildState(fixture: MockFixtureMode): MockDbSeedState {
    const opts = {
      homeDir: this.options.homeDir,
      apiBaseUrl: this.options.apiBaseUrl,
      openRouterKeyConfigured: this.options.openRouterKeyConfigured,
    }
    return fixture === 'empty' ? createEmptyFixtureState(opts) : createSeededFixtureState(opts)
  }
}
