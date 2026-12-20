/** Visual emphasis tone for `StatCard`. */
export type StatCardTone = 'default' | 'success' | 'warning' | 'danger'

/** Props for the app-agnostic `StatCard` KPI primitive. */
export interface StatCardProps {
  label: string
  value: string
  hint?: string | null
  badge?: string | null
  tone?: StatCardTone
  testId?: string
  class?: string
}
