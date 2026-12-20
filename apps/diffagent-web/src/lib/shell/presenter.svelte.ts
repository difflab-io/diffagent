import {
  buildShellHeaderViewModel,
  type ShellHeaderViewModel,
  type ShellSurface,
  type WorkspaceTab,
} from './view-models'

// API -------------------------------------------------------------------------
/**
 * Reactive Svelte 5 presenter owning shell navigation state (active tab, surface, embedded right
 * sidebar, account menu, and user settings modal).
 */
export class ShellPresenter {
  /** Active centered navbar tab for the selected bot (`chat`, `stats`, or `sessions`). */
  activeTab = $state<WorkspaceTab>('chat')

  /** Active main surface (`bot` workspace or `connectors` hub). */
  surface = $state<ShellSurface>('bot')

  /** Whether the embedded right sidebar under the navbar is open. */
  rightSidebarOpen = $state(false)

  /** Whether the bottom-left user account menu popover is open. */
  userMenuOpen = $state(false)

  /** Whether the user settings dialog is open. */
  userSettingsOpen = $state(false)

  /** Compute derived header presentation flags for the active surface and selected bot name. */
  headerViewModel(activeBotName: string | null): ShellHeaderViewModel {
    return buildShellHeaderViewModel(this.surface, activeBotName)
  }

  /** Switch to the bot surface and close any open user menu. */
  showBotSurface(): void {
    this.surface = 'bot'
    this.userMenuOpen = false
  }

  /** Switch the active centered navbar tab (`chat`, `stats`, or `sessions`). */
  setTab(tab: WorkspaceTab): void {
    this.activeTab = tab
    this.surface = 'bot'
  }

  /** Toggle the embedded right sidebar open or closed. */
  toggleRightSidebar(canOpen = true): void {
    if (!canOpen) {
      this.rightSidebarOpen = false
      return
    }
    this.surface = 'bot'
    this.rightSidebarOpen = !this.rightSidebarOpen
  }

  /** Close the embedded right sidebar. */
  closeRightSidebar(): void {
    this.rightSidebarOpen = false
  }

  /** Open the Connectors surface from the left bot dock. */
  openConnectors(): void {
    this.surface = 'connectors'
    this.rightSidebarOpen = false
    this.userMenuOpen = false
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

  /** Close the user settings modal. */
  closeUserSettings(): void {
    this.userSettingsOpen = false
  }
}
