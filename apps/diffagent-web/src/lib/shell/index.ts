export { default as DiffagentLogo } from './DiffagentLogo.svelte'
export { default as EmptyState } from './EmptyState.svelte'
export { default as RightSidebar } from './RightSidebar.svelte'
export { default as Shell } from './Shell.svelte'
export { ShellHotkeysPresenter, type HotkeyShellActions } from './hotkeys.svelte'
export { ShellPresenter } from './presenter.svelte'
export {
  buildShellHeaderViewModel,
  WORKSPACE_TABS,
  type ShellHeaderViewModel,
  type ShellSurface,
  type WorkspaceTab,
  type WorkspaceTabItem,
} from './view-models'
