import type { Snippet } from 'svelte'
import type { AvatarRailVariants } from './styles'

/** One selectable item rendered inside the vertical avatar rail. */
export interface AvatarRailItem {
  /** Unique item identifier. */
  id: string
  /** Accessible label and tooltip title for the item. */
  label: string
  /** Unread counter badge rendered when greater than zero. */
  unreadCount?: number
  /** Optional live status dot indicator (`online`, `idle`, `error`). */
  status?: 'online' | 'idle' | 'error'
}

/** Props for the GrokBot-style top-to-bottom `AvatarRail` navigation primitive. */
export interface AvatarRailProps extends AvatarRailVariants {
  /** Ordered list of selectable items displayed in the upper section of the rail. */
  items: readonly AvatarRailItem[]
  /** Currently active item identifier, or `null` when none is selected. */
  activeId: string | null
  /** Callback invoked when the user activates an item in the rail. */
  onSelect: (id: string) => void
  /** Callback invoked when the user clicks the dashed `+` creation slot. */
  onCreate: () => void
  /** Accessible label for the creation slot button. */
  createLabel?: string
  /** Whether the secondary apps/connectors surface is currently active. */
  appsActive?: boolean
  /** Callback invoked when the user clicks the bottom apps/connectors icon. */
  onOpenApps?: () => void
  /** Accessible label for the apps/connectors button. */
  appsLabel?: string
  /** Initials rendered inside the bottom-left user avatar button. */
  userInitials?: string
  /** Accessible label for the bottom-left user avatar button. */
  userLabel?: string
  /** Callback invoked when the user clicks the bottom-left user avatar button. */
  onOpenUserMenu?: () => void
  /** Optional controlled open state when rendering a Helical `Popover` user menu. */
  userMenuOpen?: boolean
  /** Optional open-state callback for the Helical `Popover` user menu. */
  onUserMenuOpenChange?: (open: boolean) => void
  /** Optional Helical `Popover` content snippet rendered for the user account menu. */
  userMenu?: Snippet
  /** Custom avatar renderer receiving each `AvatarRailItem`. */
  renderAvatar?: Snippet<[AvatarRailItem]>
  /** Optional class override merged onto the root `<nav>` element. */
  class?: string
}
