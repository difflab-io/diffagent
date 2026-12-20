import type { BotRecord, BotSkillRecord, CreateBotInput, UpdateBotInput } from 'diffagent-db'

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

// API -------------------------------------------------------------------------
/** Minimal fetch signature compatible with both browser `window.fetch` and Bun `fetch`. */
export type FetchFn = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>

/**
 * Typed HTTP client isolating `apps/diffagent-web` behind the swappable Hono `/api` boundary.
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
