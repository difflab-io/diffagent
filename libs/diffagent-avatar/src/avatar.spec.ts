import { describe, expect, it } from 'bun:test'
import { getAvatarById, listAvatars, renderAvatarSvg } from './index.js'

describe('given the pixel-art avatar catalog', () => {
  describe('when listing avatars', () => {
    it('then at least 24 unique 16x16 definitions exist with both primary and secondary slots', () => {
      // Arrange
      const avatars = listAvatars()

      // Act
      const uniqueIds = new Set(avatars.map((item) => item.id))
      const uniqueGrids = new Set(avatars.map((item) => item.rows.join('\n')))

      // Assert
      expect(avatars.length).toBeGreaterThanOrEqual(24)
      expect(uniqueIds.size).toBe(avatars.length)
      expect(uniqueGrids.size).toBe(avatars.length)
      for (const avatar of avatars) {
        expect(avatar.rows).toHaveLength(16)
        expect(avatar.license).toBe('CC0-1.0')
        const joined = avatar.rows.join('')
        expect(joined).toContain('P')
        expect(joined).toContain('S')
        for (const row of avatar.rows) {
          expect(row).toHaveLength(16)
        }
      }
    })
  })

  describe('when swapping primary and secondary colors', () => {
    it('then rendered SVGs apply crispEdges and both custom colors', () => {
      // Arrange
      const spec = {
        id: 'bot-07',
        primaryColor: '#dc2626',
        secondaryColor: '#fde68a',
      }

      // Act
      const svg = renderAvatarSvg(spec, 48)

      // Assert
      expect(svg).toContain('shape-rendering="crispEdges"')
      expect(svg).toContain('width="48" height="48"')
      expect(svg).toContain('fill="#dc2626"')
      expect(svg).toContain('fill="#fde68a"')
      expect(svg).toContain('aria-label="Crown Royal"')
    })

    it('then invalid hex inputs sanitize safely and outputs are deterministic golden SVGs', () => {
      // Arrange
      const safeSpec = {
        id: 'bot-01',
        primaryColor: '#2563eb',
        secondaryColor: '#93c5fd',
      }
      const maliciousSpec = {
        id: 'bot-01',
        primaryColor: 'red"><script>alert(1)</script>',
        secondaryColor: 'javascript:evil',
      }

      // Act
      const first = renderAvatarSvg(safeSpec, 36)
      const second = renderAvatarSvg(safeSpec, 36)
      const sanitized = renderAvatarSvg(maliciousSpec, 36)
      const fallback = getAvatarById('unknown-bot')

      // Assert
      expect(first).toBe(second)
      expect(sanitized).toBe(first)
      expect(sanitized).not.toContain('<script>')
      expect(fallback.id).toBe('bot-01')
    })
  })
})
