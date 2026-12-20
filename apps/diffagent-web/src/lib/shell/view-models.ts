// Constants -------------------------------------------------------------------
/** Centered workspace tabs shown in the shell navbar when a bot is selected (no `Traces` tab). */
export const WORKSPACE_TABS: ReadonlyArray<WorkspaceTabItem> = [
  { id: 'chat', label: 'Chat' },
  { id: 'stats', label: 'Stats' },
  { id: 'sessions', label: 'Sessions' },
]

// Types -----------------------------------------------------------------------
/** Active workspace tab displayed in the centered navbar strip. */
export type WorkspaceTab = 'chat' | 'stats' | 'sessions'

/** Primary content surface displayed beside the left `BotDock`. */
export type ShellSurface = 'bot' | 'connectors'

/** Tab descriptor rendered inside the centered navbar tab strip. */
export interface WorkspaceTabItem {
  id: WorkspaceTab
  label: string
}

/** Derived navbar presentation state computed from the active surface and bot. */
export interface ShellHeaderViewModel {
  title: string | null
  showWorkspaceTabs: boolean
  showSettingsButton: boolean
  documentTitle: string
}

// API -------------------------------------------------------------------------
/**
 * Build the navbar and document-title view model for the shell header.
 *
 * @param surface - Active top-level surface (`bot` or `connectors`).
 * @param activeBotName - Selected bot name, or `null` when no bot is active.
 * @returns Header presentation flags and document title.
 */
export function buildShellHeaderViewModel(
  surface: ShellSurface,
  activeBotName: string | null,
): ShellHeaderViewModel {
  const hasBot = Boolean(activeBotName)
  return {
    title: surface === 'connectors' ? 'Connectors' : null,
    showWorkspaceTabs: surface === 'bot' && hasBot,
    showSettingsButton: surface === 'bot' && hasBot,
    documentTitle: activeBotName ? `${activeBotName} · Diffagent` : 'Diffagent',
  }
}
