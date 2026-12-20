import type { BotRecord } from 'diffagent-db'
import type { BotDockItem } from './BotDock.svelte'

// Types -----------------------------------------------------------------------
/** Presentation view model for one bot entry rendered inside the left `BotDock`. */
export type BotDockItemViewModel = BotDockItem

// API -------------------------------------------------------------------------
/**
 * Map persisted bot records into ordered view models for `BotDock`.
 *
 * @param bots - Ordered bot records returned by the Diffagent API.
 * @returns Dock item view models with unread badge counts and online status.
 */
export function toBotDockItems(bots: readonly BotRecord[]): BotDockItemViewModel[] {
  return bots.map((bot) => ({
    id: bot.id,
    label: bot.name,
    unreadCount: bot.unreadCount,
    status: 'online',
  }))
}
