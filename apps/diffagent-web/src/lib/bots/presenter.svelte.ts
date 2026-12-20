import type { BotRecord, CreateBotInput } from 'diffagent-db'
import { apiClient, type ApiClient } from '../clients/apiClient'
import { toBotDockItems, type BotDockItemViewModel } from './view-models'

// API -------------------------------------------------------------------------
/**
 * Reactive Svelte 5 presenter owning bot catalog state, active selection, creation modal state,
 * and derived dock view models.
 */
export class BotsPresenter {
  /** Ordered list of bots fetched from the Diffagent Hono API. */
  bots = $state<BotRecord[]>([])

  /** Whether initial bot loading is currently in flight. */
  loading = $state(true)

  /** Most recent bot API error surfaced in the shell, or `null` when healthy. */
  error = $state<string | null>(null)

  /** Active selected bot slug, or `null` when no bots exist. */
  activeBotId = $state<string | null>(null)

  /** Whether the minimal `Create bot` dialog is open. */
  createBotOpen = $state(false)

  private readonly api: ApiClient
  private loadSequence = 0

  /**
   * Initialize the bots presenter over `api`.
   *
   * @param api - Typed `ApiClient` targeting `DIFFAGENT_API_URL`.
   */
  constructor(api: ApiClient = apiClient) {
    this.api = api
  }

  /** Currently selected bot record, or `null` when none is selected. */
  get activeBot(): BotRecord | null {
    if (!this.activeBotId) return null
    return this.bots.find((bot) => bot.id === this.activeBotId) ?? null
  }

  /** Derived view models for rendering the left vertical `BotDock`. */
  get dockItems(): BotDockItemViewModel[] {
    return toBotDockItems(this.bots)
  }

  /** Load bots from the Hono API with a sequence guard against stale concurrent replies. */
  async loadBots(): Promise<void> {
    const seq = ++this.loadSequence
    this.loading = true
    this.error = null
    try {
      const list = await this.api.listBots()
      if (seq !== this.loadSequence) return
      this.bots = list
      if (list.length === 0) {
        this.activeBotId = null
      } else if (!this.activeBotId || !list.some((bot) => bot.id === this.activeBotId)) {
        this.activeBotId = list[0]!.id
      }
    } catch (err) {
      if (seq !== this.loadSequence) return
      this.error = err instanceof Error ? err.message : String(err)
    } finally {
      if (seq === this.loadSequence) {
        this.loading = false
      }
    }
  }

  /** Select a bot from the left dock by identifier. */
  selectBot(botId: string): boolean {
    if (!this.bots.some((bot) => bot.id === botId)) return false
    this.activeBotId = botId
    return true
  }

  /** Open the `Create bot` modal. */
  openCreateBot(): void {
    this.createBotOpen = true
  }

  /** Close the `Create bot` modal. */
  closeCreateBot(): void {
    this.createBotOpen = false
  }

  /** Create a bot through `POST /api/bots`, select it, and close the modal. */
  async createBot(input: CreateBotInput): Promise<BotRecord> {
    const { bot } = await this.api.createBot(input)
    this.bots = [...this.bots, bot]
    this.activeBotId = bot.id
    this.createBotOpen = false
    return bot
  }

  /** Replace an existing bot record in local state after a settings update. */
  upsertBot(updated: BotRecord): void {
    const exists = this.bots.some((bot) => bot.id === updated.id)
    this.bots = exists
      ? this.bots.map((bot) => (bot.id === updated.id ? updated : bot))
      : [...this.bots, updated]
  }

  /** Update a bot's unread count badge in the bot dock. */
  setBotUnreadCount(botId: string, unreadCount: number): void {
    this.bots = this.bots.map((bot) => (bot.id === botId ? { ...bot, unreadCount } : bot))
  }
}
