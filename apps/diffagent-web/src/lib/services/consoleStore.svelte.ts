import type { BotRecord, CreateBotInput } from 'diffagent-db'
import { apiClient, type ApiClient } from '../clients/apiClient'

// Types -----------------------------------------------------------------------
/** Active workspace tab displayed in the centered `TopBar` strip (no `Traces` tab). */
export type WorkspaceTab = 'chat' | 'stats' | 'sessions'

/** Primary content surface displayed beside the left `AvatarRail`. */
export type ConsoleSurface = 'bot' | 'connectors'

// API -------------------------------------------------------------------------
/**
 * Reactive Svelte 5 store managing bots, active workspace tab, unread counts, and shell overlays.
 *
 * Kept separate from `HotkeyService` so keyboard dispatch remains decoupled from view state.
 */
export class ConsoleStore {
  /** Ordered list of bots fetched from the Diffagent Hono API. */
  bots = $state<BotRecord[]>([])

  /** Whether initial bot loading is currently in flight. */
  loading = $state(true)

  /** Most recent API error surfaced in the shell, or `null` when healthy. */
  error = $state<string | null>(null)

  /** Active selected bot slug, or `null` when no bots exist. */
  activeBotId = $state<string | null>(null)

  /** Active centered top-bar tab for the selected bot (`chat`, `stats`, or `sessions`). */
  activeTab = $state<WorkspaceTab>('chat')

  /** Active main surface (`bot` workspace or square-tile `connectors` hub). */
  surface = $state<ConsoleSurface>('bot')

  /** Whether the right-hand bot `Settings` drawer is open. */
  settingsOpen = $state(false)

  /** Whether the minimal `Create bot` dialog is open. */
  createBotOpen = $state(false)

  /** Whether the bottom-left user account menu popover is open. */
  userMenuOpen = $state(false)

  /** Whether the user settings dialog is open. */
  userSettingsOpen = $state(false)

  private readonly api: ApiClient
  private loadSequence = 0

  /**
   * Initialize the console store over `api`.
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
        this.settingsOpen = false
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

  /** Select a bot from the left rail and switch back to the bot surface. */
  selectBot(botId: string): void {
    if (!this.bots.some((bot) => bot.id === botId)) return
    this.activeBotId = botId
    this.surface = 'bot'
    this.userMenuOpen = false
  }

  /** Switch the active centered top-bar tab (`chat`, `stats`, or `sessions`). */
  setTab(tab: WorkspaceTab): void {
    this.activeTab = tab
    this.surface = 'bot'
  }

  /** Toggle the right-hand bot `Settings` drawer open or closed. */
  toggleSettings(): void {
    if (!this.activeBot) return
    this.surface = 'bot'
    this.settingsOpen = !this.settingsOpen
  }

  /** Open the square-tile Connectors surface from the left rail. */
  openConnectors(): void {
    this.surface = 'connectors'
    this.settingsOpen = false
    this.userMenuOpen = false
  }

  /** Open the minimal `Create bot` modal. */
  openCreateBot(): void {
    this.createBotOpen = true
    this.userMenuOpen = false
  }

  /** Close the `Create bot` modal. */
  closeCreateBot(): void {
    this.createBotOpen = false
  }

  /** Toggle the bottom-left user account menu. */
  toggleUserMenu(): void {
    this.userMenuOpen = !this.userMenuOpen
  }

  /** Close the bottom-left user account menu. */
  closeUserMenu(): void {
    this.userMenuOpen = false
  }

  /** Open the user settings modal from the account menu. */
  openUserSettings(): void {
    this.userMenuOpen = false
    this.userSettingsOpen = true
  }

  /** Create a bot through `POST /api/bots`, select it on `Chat`, and close the modal. */
  async createBot(input: CreateBotInput): Promise<BotRecord> {
    const { bot } = await this.api.createBot(input)
    this.bots = [...this.bots, bot]
    this.activeBotId = bot.id
    this.activeTab = 'chat'
    this.surface = 'bot'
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

  /** Update a bot's unread count badge in the left rail. */
  setBotUnreadCount(botId: string, unreadCount: number): void {
    this.bots = this.bots.map((bot) => (bot.id === botId ? { ...bot, unreadCount } : bot))
  }
}
