import type { Snippet } from 'svelte'
import type { EmptyStateVariants } from './styles'

/** Props for the app-agnostic `EmptyState` placeholder primitive. */
export interface EmptyStateProps extends EmptyStateVariants {
  /** Primary heading displayed inside the empty pane. */
  title: string
  /** Optional supporting guidance displayed beneath the heading. */
  description?: string
  /** Optional action buttons rendered below the description. */
  actions?: Snippet
  /** Optional class override merged onto the root element. */
  class?: string
}
