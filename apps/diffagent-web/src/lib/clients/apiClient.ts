import type {
  ApprovalDecision,
  ApprovalRequest,
  BotConnectionPolicy,
  BotRecord,
  BotSkillRecord,
  ChannelKind,
  ChatMessageRecord,
  ConnectorCategory,
  ConnectorRecord,
  CreateBotInput,
  CreateCustomMcpInput,
  ExecutionStep,
  MessageFeed,
  MetricsGranularity,
  MetricsResponseDto,
  SessionDetail,
  SessionSummary,
  ToolGatePolicy,
  UpdateBotInput,
  UserSettingsRecord,
} from 'diffagent-db'

// Constants -------------------------------------------------------------------
const DEFAULT_API_BASE_URL = '/api'

// Types -----------------------------------------------------------------------
/** Health status payload returned by `GET /api/health`. */
export interface ApiHealth {
  status: 'ok'
  version: string
  homeDir: string
  testingEnabled: boolean
}

/** Envelope returned by single-bot API endpoints. */
export interface BotPayload {
  bot: BotRecord
  agentDir?: string
}

/** Parsed Server-Sent Event frame emitted by `POST /api/bots/:botId/chat/stream`. */
export type ChatStreamEvent =
  | { event: 'message_start'; data: { userMessage: ChatMessageRecord; assistantMessageId: string } }
  | { event: 'step_start'; data: { step: ExecutionStep } }
  | { event: 'step_end'; data: { stepId: string; durationMs: number; summary: string } }
  | { event: 'text_delta'; data: { delta: string } }
  | { event: 'approval_required'; data: { approval: ApprovalRequest } }
  | { event: 'turn_complete'; data: { message: ChatMessageRecord } }
  | { event: 'turn_error'; data: { code: string; message: string } }

/** Minimal fetch signature compatible with both browser `window.fetch` and Bun `fetch`. */
export type FetchFn = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>

/** Structured error thrown when the Diffagent Hono API responds with a 4xx or 5xx status. */
export class ApiClientError extends Error {
  readonly status: number
  readonly code: string

  /**
   * Create a typed HTTP error from a failed Diffagent API response.
   *
   * @param status - HTTP status code returned by the API.
   * @param code - Machine-readable API error code.
   * @param message - Human-readable failure explanation.
   */
  constructor(status: number, code: string, message: string) {
    super(message)
    this.name = 'ApiClientError'
    this.status = status
    this.code = code
  }
}

// Helpers ---------------------------------------------------------------------
function normalizeBaseUrl(raw: string): string {
  return raw.replace(/\/+$/, '') || DEFAULT_API_BASE_URL
}

/**
 * Resolve the active Diffagent Hono API base URL from runtime override, Vite env, or `/api`.
 *
 * @returns Normalized base URL without a trailing slash.
 */
export function resolveApiBaseUrl(): string {
  if (typeof window !== 'undefined') {
    const runtimeOverride = (window as unknown as { __DIFFAGENT_API_URL__?: string })
      .__DIFFAGENT_API_URL__
    if (runtimeOverride && runtimeOverride.trim().length > 0) {
      return normalizeBaseUrl(runtimeOverride.trim())
    }
  }
  const envUrl =
    typeof import.meta !== 'undefined'
      ? (import.meta.env?.VITE_DIFFAGENT_API_URL as string | undefined)
      : undefined
  if (envUrl && envUrl.trim().length > 0) {
    return normalizeBaseUrl(envUrl.trim())
  }
  return DEFAULT_API_BASE_URL
}

function parseSseBlock(block: string): ChatStreamEvent | null {
  let eventName = ''
  const dataLines: string[] = []
  for (const rawLine of block.split('\n')) {
    const line = rawLine.replace(/\r$/, '')
    if (line.startsWith('event:')) {
      eventName = line.slice(6).trim()
    } else if (line.startsWith('data:')) {
      dataLines.push(line.slice(5).trimStart())
    }
  }
  if (!eventName || dataLines.length === 0) return null
  return {
    event: eventName,
    data: JSON.parse(dataLines.join('\n')),
  } as ChatStreamEvent
}

function buildMetricsSearchParams(
  query: {
    botId?: string
    channel?: ChannelKind
    model?: string
    granularity?: MetricsGranularity
    from?: string
    to?: string
  },
  format: 'json' | 'csv',
): URLSearchParams {
  const params = new URLSearchParams()
  if (query.botId) params.set('botId', query.botId)
  if (query.channel) params.set('channel', query.channel)
  if (query.model) params.set('model', query.model)
  params.set('granularity', query.granularity ?? 'week')
  if (query.from) params.set('from', query.from)
  if (query.to) params.set('to', query.to)
  params.set('format', format)
  return params
}

// API -------------------------------------------------------------------------
/**
 * Typed HTTP and SSE client isolating `apps/diffagent-web` behind the swappable Hono `/api` boundary.
 */
export class ApiClient {
  private readonly getBaseUrl: () => string
  private readonly fetchImpl: FetchFn

  /**
   * Construct a client targeting an explicit base URL or the runtime-resolved `DIFFAGENT_API_URL`.
   *
   * @param baseUrl - Optional explicit base URL (for example `http://127.0.0.1:1422/api` or remote host).
   * @param fetchImpl - Optional custom `fetch` implementation.
   */
  constructor(baseUrl?: string, fetchImpl: FetchFn = (input, init) => fetch(input, init)) {
    this.getBaseUrl = baseUrl ? () => normalizeBaseUrl(baseUrl) : resolveApiBaseUrl
    this.fetchImpl = fetchImpl
  }

  /** Return the active normalized base URL used for outgoing requests. */
  get baseUrl(): string {
    return this.getBaseUrl()
  }

  /** Fetch API health, version, and isolated home directory. */
  async getHealth(): Promise<ApiHealth> {
    return await this.requestJson<ApiHealth>('GET', '/health')
  }

  /** List all configured declarative bots. */
  async listBots(): Promise<BotRecord[]> {
    const payload = await this.requestJson<{ bots: BotRecord[] }>('GET', '/bots')
    return payload.bots
  }

  /** Fetch one declarative bot by slug. */
  async getBot(botId: string): Promise<BotPayload> {
    return await this.requestJson<BotPayload>('GET', `/bots/${encodeURIComponent(botId)}`)
  }

  /** Create a declarative bot and scaffold its local `SOUL.md` and `skills/` directory. */
  async createBot(input: CreateBotInput): Promise<BotPayload> {
    return await this.requestJson<BotPayload>('POST', '/bots', input)
  }

  /** Patch General metadata, avatar, or `SOUL.md` on a bot. */
  async updateBot(botId: string, patch: UpdateBotInput): Promise<BotPayload> {
    return await this.requestJson<BotPayload>('PATCH', `/bots/${encodeURIComponent(botId)}`, patch)
  }

  /** Replace per-bot connector enablement and tool approval policies. */
  async updateBotConnections(
    botId: string,
    connections: BotConnectionPolicy[],
  ): Promise<BotPayload> {
    return await this.requestJson<BotPayload>(
      'PATCH',
      `/bots/${encodeURIComponent(botId)}/connections`,
      { connections },
    )
  }

  /** Delete a bot and remove its local agent directory. */
  async deleteBot(botId: string): Promise<void> {
    await this.requestVoid('DELETE', `/bots/${encodeURIComponent(botId)}`)
  }

  /** List skills stored under `$DIFFAGENT_HOME/agents/{botId}/skills/{skillName}/SKILL.md`. */
  async listSkills(botId: string): Promise<BotSkillRecord[]> {
    const payload = await this.requestJson<{ skills: BotSkillRecord[] }>(
      'GET',
      `/bots/${encodeURIComponent(botId)}/skills`,
    )
    return payload.skills
  }

  /** Create or update `$DIFFAGENT_HOME/agents/{botId}/skills/{skillName}/SKILL.md`. */
  async putSkill(botId: string, skillName: string, content: string): Promise<BotSkillRecord> {
    const payload = await this.requestJson<{ skill: BotSkillRecord }>(
      'PUT',
      `/bots/${encodeURIComponent(botId)}/skills/${encodeURIComponent(skillName)}`,
      { content },
    )
    return payload.skill
  }

  /** Delete `$DIFFAGENT_HOME/agents/{botId}/skills/{skillName}/`. */
  async deleteSkill(botId: string, skillName: string): Promise<void> {
    await this.requestVoid(
      'DELETE',
      `/bots/${encodeURIComponent(botId)}/skills/${encodeURIComponent(skillName)}`,
    )
  }

  /** Fetch persistent desktop chat messages and unread metadata for a bot. */
  async listMessages(botId: string): Promise<MessageFeed> {
    return await this.requestJson<MessageFeed>('GET', `/bots/${encodeURIComponent(botId)}/messages`)
  }

  /**
   * Send a prompt to a bot and yield live SSE events over `POST /api/bots/:botId/chat/stream`.
   *
   * @param botId - Target bot slug.
   * @param content - User prompt text.
   * @param signal - Optional `AbortSignal` to cancel an in-flight stream.
   */
  async *streamChat(
    botId: string,
    content: string,
    signal?: AbortSignal,
  ): AsyncIterable<ChatStreamEvent> {
    const url = `${this.getBaseUrl()}/bots/${encodeURIComponent(botId)}/chat/stream`
    const response = await this.fetchImpl(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'text/event-stream' },
      body: JSON.stringify({ content }),
      signal,
    })

    if (!response.ok || !response.body) {
      let code = 'upstream_error'
      let message = `HTTP ${response.status}`
      try {
        const parsed = (await response.json()) as { error?: { code?: string; message?: string } }
        if (parsed.error?.code) code = parsed.error.code
        if (parsed.error?.message) message = parsed.error.message
      } catch {
        // Keep HTTP fallback message.
      }
      throw new ApiClientError(response.status, code, message)
    }

    const reader = response.body.getReader()
    const decoder = new TextDecoder()
    let buffer = ''

    try {
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })
        const parts = buffer.split(/\r?\n\r?\n/)
        buffer = parts.pop() ?? ''
        for (const block of parts) {
          const parsed = parseSseBlock(block)
          if (parsed) yield parsed
        }
      }
      if (buffer.trim().length > 0) {
        const trailing = parseSseBlock(buffer)
        if (trailing) yield trailing
      }
    } finally {
      reader.releaseLock()
    }
  }

  /** Advance a bot's read cursor and clear its left-rail unread badge. */
  async markRead(botId: string, lastReadMessageId: string): Promise<{ unreadCount: number }> {
    return await this.requestJson<{ unreadCount: number }>(
      'POST',
      `/bots/${encodeURIComponent(botId)}/read`,
      { lastReadMessageId },
    )
  }

  /** Resolve a pending inline tool approval card on a bot's chat stream. */
  async resolveApproval(
    botId: string,
    approvalId: string,
    decision: ApprovalDecision,
  ): Promise<ApprovalRequest> {
    const payload = await this.requestJson<{ approval: ApprovalRequest }>(
      'POST',
      `/bots/${encodeURIComponent(botId)}/approvals/${encodeURIComponent(approvalId)}`,
      { decision },
    )
    return payload.approval
  }

  /** List multi-channel sessions for a bot filtered optionally by channel or search query. */
  async listSessions(
    botId: string,
    filter?: { channel?: ChannelKind; q?: string },
  ): Promise<SessionSummary[]> {
    const params = new URLSearchParams()
    if (filter?.channel) params.set('channel', filter.channel)
    if (filter?.q?.trim()) params.set('q', filter.q.trim())
    const suffix = params.size > 0 ? `?${params.toString()}` : ''
    const payload = await this.requestJson<{ sessions: SessionSummary[] }>(
      'GET',
      `/bots/${encodeURIComponent(botId)}/sessions${suffix}`,
    )
    return payload.sessions
  }

  /** Fetch one session detail including its complete transcript and execution steps. */
  async getSession(botId: string, sessionId: string): Promise<SessionDetail> {
    const payload = await this.requestJson<{ session: SessionDetail }>(
      'GET',
      `/bots/${encodeURIComponent(botId)}/sessions/${encodeURIComponent(sessionId)}`,
    )
    return payload.session
  }

  /** Query Difflab-aligned metrics counters, buckets, channel breakdowns, and model usage. */
  async queryMetrics(query: {
    botId?: string
    channel?: ChannelKind
    model?: string
    granularity?: MetricsGranularity
    from?: string
    to?: string
  }): Promise<MetricsResponseDto> {
    const params = buildMetricsSearchParams(query, 'json')
    return await this.requestJson<MetricsResponseDto>('GET', `/metrics?${params.toString()}`)
  }

  /** Build the direct CSV download URL for `GET /api/metrics?format=csv`. */
  buildMetricsCsvUrl(query: {
    botId?: string
    channel?: ChannelKind
    model?: string
    granularity?: MetricsGranularity
    from?: string
    to?: string
  }): string {
    const params = buildMetricsSearchParams(query, 'csv')
    return `${this.getBaseUrl()}/metrics?${params.toString()}`
  }

  /** List workspace connectors filtered optionally by category. */
  async listConnectors(category?: ConnectorCategory): Promise<ConnectorRecord[]> {
    const suffix = category ? `?category=${encodeURIComponent(category)}` : ''
    const payload = await this.requestJson<{ connectors: ConnectorRecord[] }>(
      'GET',
      `/connectors${suffix}`,
    )
    return payload.connectors
  }

  /** Register a new custom MCP server enforcing `env:` or `keychain:` credential references. */
  async createCustomMcp(input: CreateCustomMcpInput): Promise<ConnectorRecord> {
    const payload = await this.requestJson<{ connector: ConnectorRecord }>(
      'POST',
      '/connectors/mcp',
      input,
    )
    return payload.connector
  }

  /** Connect, disconnect, or reconnect an existing workspace connector. */
  async patchConnector(
    connectorId: string,
    action: 'connect' | 'disconnect' | 'reconnect',
  ): Promise<ConnectorRecord> {
    const payload = await this.requestJson<{ connector: ConnectorRecord }>(
      'PATCH',
      `/connectors/${encodeURIComponent(connectorId)}`,
      { action },
    )
    return payload.connector
  }

  /** Fetch desktop user settings, active API URL, home directory, and provider status. */
  async getUserSettings(): Promise<UserSettingsRecord> {
    const payload = await this.requestJson<{ settings: UserSettingsRecord }>(
      'GET',
      '/user/settings',
    )
    return payload.settings
  }

  /** Update mutable desktop user preferences and default write-tool approval gate. */
  async updateUserSettings(patch: {
    displayName?: string
    defaultModel?: string
    defaultWritePolicy?: ToolGatePolicy
  }): Promise<UserSettingsRecord> {
    const payload = await this.requestJson<{ settings: UserSettingsRecord }>(
      'PATCH',
      '/user/settings',
      patch,
    )
    return payload.settings
  }

  private async requestJson<T>(method: string, path: string, body?: unknown): Promise<T> {
    const response = await this.send(method, path, body)
    return (await response.json()) as T
  }

  private async requestVoid(method: string, path: string, body?: unknown): Promise<void> {
    await this.send(method, path, body)
  }

  private async send(method: string, path: string, body?: unknown): Promise<Response> {
    const url = `${this.getBaseUrl()}${path}`
    const response = await this.fetchImpl(url, {
      method,
      headers: body !== undefined ? { 'content-type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })

    if (!response.ok) {
      let code = 'upstream_error'
      let message = `HTTP ${response.status}`
      try {
        const parsed = (await response.json()) as { error?: { code?: string; message?: string } }
        if (parsed.error?.code) code = parsed.error.code
        if (parsed.error?.message) message = parsed.error.message
      } catch {
        // Keep HTTP fallback message when response body is not JSON.
      }
      throw new ApiClientError(response.status, code, message)
    }

    return response
  }
}

/** Default singleton `ApiClient` wired to `resolveApiBaseUrl()`. */
export const apiClient = new ApiClient()
