import { createLibLogger } from 'tsutils/logging'
import { AVATAR_CATALOG } from './catalog.js'
import type { ColorSwatch, PixelAvatarDefinition, PixelAvatarSpec } from './types.js'

// Constants -------------------------------------------------------------------
const logger = createLibLogger(['avatar'])
const HEX_COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/
const OUTLINE_COLOR = '#18181b'
const ACCENT_COLOR = '#ffffff'
const EYE_COLOR = '#0f172a'

/** Curated primary color swatches for pixel-art bot bodies. */
export const PRIMARY_COLOR_SWATCHES: readonly ColorSwatch[] = [
  { name: 'Cobalt', hex: '#2563eb' },
  { name: 'Violet', hex: '#7c3aed' },
  { name: 'Emerald', hex: '#059669' },
  { name: 'Crimson', hex: '#dc2626' },
  { name: 'Amber', hex: '#d97706' },
  { name: 'Cyan', hex: '#0891b2' },
  { name: 'Magenta', hex: '#db2777' },
  { name: 'Slate', hex: '#334155' },
]

/** Curated secondary color swatches for visors, accents, and trim. */
export const SECONDARY_COLOR_SWATCHES: readonly ColorSwatch[] = [
  { name: 'Sky', hex: '#93c5fd' },
  { name: 'Lavender', hex: '#ddd6fe' },
  { name: 'Mint', hex: '#a7f3d0' },
  { name: 'Gold', hex: '#fde68a' },
  { name: 'Rose', hex: '#fbcfe8' },
  { name: 'Ice', hex: '#a5f3fc' },
  { name: 'Lime', hex: '#bef264' },
  { name: 'Silver', hex: '#e2e8f0' },
]

// Helpers ---------------------------------------------------------------------
function sanitizeHex(value: string, fallback: string): string {
  const trimmed = value.trim()
  return HEX_COLOR_PATTERN.test(trimmed) ? trimmed.toLowerCase() : fallback
}

function darkenHex(hex: string, factor = 0.72): string {
  const clean = hex.slice(1)
  const r = Math.max(0, Math.min(255, Math.round(Number.parseInt(clean.slice(0, 2), 16) * factor)))
  const g = Math.max(0, Math.min(255, Math.round(Number.parseInt(clean.slice(2, 4), 16) * factor)))
  const b = Math.max(0, Math.min(255, Math.round(Number.parseInt(clean.slice(4, 6), 16) * factor)))
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`
}

function buildSlotPalette(primaryColor: string, secondaryColor: string): Record<string, string> {
  return {
    O: OUTLINE_COLOR,
    P: primaryColor,
    S: secondaryColor,
    A: ACCENT_COLOR,
    E: EYE_COLOR,
    D: darkenHex(primaryColor),
  }
}

function renderRowRects(row: string, y: number, palette: Record<string, string>): string[] {
  const rects: string[] = []
  let x = 0
  while (x < row.length) {
    const slot = row[x]!
    const fill = palette[slot]
    if (!fill) {
      x += 1
      continue
    }
    let runEnd = x + 1
    while (runEnd < row.length && row[runEnd] === slot) {
      runEnd += 1
    }
    rects.push(`<rect x="${x}" y="${y}" width="${runEnd - x}" height="1" fill="${fill}"/>`)
    x = runEnd
  }
  return rects
}

// API -------------------------------------------------------------------------
/** Return all 24 curated 16x16 pixel-art avatar definitions. */
export function listAvatars(): readonly PixelAvatarDefinition[] {
  return AVATAR_CATALOG
}

/**
 * Look up a pixel-art avatar definition by ID, falling back to `bot-01` when unknown.
 *
 * @param id - Avatar identifier (`bot-01` through `bot-24`).
 * @returns Matching `PixelAvatarDefinition`.
 */
export function getAvatarById(id: string): PixelAvatarDefinition {
  const match = AVATAR_CATALOG.find((item) => item.id === id)
  if (!match) {
    logger.debug('avatar.fallback {requestedId}', { requestedId: id })
    return AVATAR_CATALOG[0]!
  }
  return match
}

/**
 * Render a deterministic, XSS-safe crisp pixel-art SVG with custom primary and secondary colors.
 *
 * @param spec - Avatar ID, primary hex color, and secondary hex color.
 * @param size - Output SVG width and height in pixels (defaults to `40`).
 * @returns Compact SVG string with `shape-rendering="crispEdges"`.
 */
export function renderAvatarSvg(spec: PixelAvatarSpec, size = 40): string {
  const avatar = getAvatarById(spec.id)
  const primary = sanitizeHex(spec.primaryColor, avatar.defaultPrimary)
  const secondary = sanitizeHex(spec.secondaryColor, avatar.defaultSecondary)
  const clampedSize = Math.max(12, Math.min(256, Math.round(size)))
  const palette = buildSlotPalette(primary, secondary)

  const rects: string[] = []
  for (let y = 0; y < avatar.rows.length; y += 1) {
    rects.push(...renderRowRects(avatar.rows[y]!, y, palette))
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="${clampedSize}" height="${clampedSize}" shape-rendering="crispEdges" role="img" aria-label="${avatar.name}">${rects.join('')}</svg>`
}
