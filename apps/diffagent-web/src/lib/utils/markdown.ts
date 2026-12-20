import DOMPurify from 'dompurify'
import { marked } from 'marked'

// API -------------------------------------------------------------------------
/**
 * Render Markdown text into sanitized HTML safe for assistant chat messages.
 *
 * @param markdown - Raw Markdown string from an assistant turn.
 * @returns Sanitized HTML string.
 */
export function renderSafeMarkdown(markdown: string): string {
  const rawHtml = marked.parse(markdown, { async: false, breaks: true, gfm: true })
  if (typeof window === 'undefined') {
    return rawHtml
  }
  return DOMPurify.sanitize(rawHtml)
}

/**
 * Format duration in milliseconds into a compact badge string (for example `1.42s` or `380ms`).
 *
 * @param durationMs - Elapsed duration in milliseconds.
 * @returns Compact duration label, or `null` when unavailable.
 */
export function formatDurationBadge(durationMs: number | null | undefined): string | null {
  if (durationMs == null || durationMs <= 0) return null
  return durationMs >= 1000 ? `${(durationMs / 1000).toFixed(2)}s` : `${durationMs}ms`
}

/**
 * Format Difflab-aligned token totals into a compact chat badge (for example `2,840 tok`).
 *
 * @param usage - Token counts for a completed turn.
 * @returns Compact token label, or `null` when unavailable.
 */
export function formatTokensBadge(
  usage: { tokensInput: number; tokensOutput: number } | null | undefined,
): string | null {
  if (!usage) return null
  const total = usage.tokensInput + usage.tokensOutput
  if (total <= 0) return null
  return `${total.toLocaleString('en-US')} tok`
}

/**
 * Format Difflab-aligned `costUsdMicros` into a USD badge (for example `$0.0041`).
 *
 * @param costUsdMicros - Cost in millionths of a US dollar.
 * @returns Formatted dollar label, or `null` when zero or unavailable.
 */
export function formatCostMicros(costUsdMicros: number | null | undefined): string | null {
  if (costUsdMicros == null || costUsdMicros <= 0) return null
  const usd = costUsdMicros / 1_000_000
  return `$${usd.toFixed(usd >= 0.1 ? 2 : 4)}`
}

/**
 * Format an ISO timestamp into `HH:MM` local display time.
 *
 * @param iso - ISO 8601 timestamp string.
 * @returns Short time string.
 */
export function formatMessageTime(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false })
}
