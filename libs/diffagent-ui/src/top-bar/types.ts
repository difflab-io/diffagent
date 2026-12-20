import type { Snippet } from 'svelte'
import type { TopBarVariants } from './styles'

/** Single centered workspace tab displayed in `TopBar`. */
export interface TopBarTab {
  /** Tab value key (for example `chat`, `stats`, `sessions`). */
  id: string
  /** Visible human-readable label. */
  label: string
}

/** Props for the full-width `TopBar` navigation primitive. */
export interface TopBarProps extends TopBarVariants {
  /** Brand label shown beside the logo on the left side. */
  brandLabel?: string
  /** Optional brand mark snippet rendered beside `brandLabel`. */
  brandIcon?: Snippet
  /** Active entity title shown beside the brand divider, or omitted on empty home. */
  title?: string | null
  /** Optional subtle badge shown next to the active title (for example `Local`). */
  badge?: string | null
  /** Centered tab definitions; hidden when empty. */
  tabs?: readonly TopBarTab[]
  /** Active tab identifier matching one entry in `tabs`. */
  activeTab?: string | null
  /** Callback invoked when the user switches tabs. */
  onTabChange?: (tabId: string) => void
  /** Optional avatar snippet rendered next to the active title. */
  avatar?: Snippet
  /** Optional far-right action snippet (for example `Settings` toggle). */
  actions?: Snippet
  /** Optional class override merged onto the root `<header>` element. */
  class?: string
}
