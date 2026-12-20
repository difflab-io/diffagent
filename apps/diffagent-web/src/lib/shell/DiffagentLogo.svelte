<script lang="ts">
  // Constants -----------------------------------------------------------------
  /** Diffy — 16x16 purple pixel-art owl mascot with V-crest ears and glowing eyes. */
  const MASCOT_ROWS: readonly string[] = [
    '.OOO........OOO.',
    '.OPOO......OOPO.',
    '.OPSPOOOOOOPSPO.',
    '..OPPPPPPPPPPO..',
    '..OPPLPPPPLPPO..',
    '.OPOAAOOOOAAOPO.',
    '.OPOAEPOOPEAOPO.',
    '.OPOEEOYYOEEOPO.',
    '.OPPPOOYOOOPPPO.',
    '.ODPPPPOOPPPPDO.',
    '.ODPPSSSSSSPPDO.',
    '..ODPSSLSSPPDO..',
    '..ODDPSSSSPDDO..',
    '...ODDDDDDDDO...',
    '....OOYOOYOO....',
    '....OO....OO....',
  ]

  const PALETTE: Readonly<Record<string, string>> = {
    O: '#18181b',
    P: '#7c3aed',
    D: '#5b21b6',
    S: '#ddd6fe',
    L: '#a78bfa',
    E: '#0f172a',
    A: '#ffffff',
    Y: '#fbbf24',
  }

  interface PixelRect {
    x: number
    y: number
    w: number
    fill: string
  }

  const PIXEL_RECTS: readonly PixelRect[] = MASCOT_ROWS.flatMap((row, y) => {
    const rects: PixelRect[] = []
    let x = 0
    while (x < row.length) {
      const slot = row[x]!
      const fill = PALETTE[slot]
      if (!fill) {
        x += 1
        continue
      }
      let end = x + 1
      while (end < row.length && row[end] === slot) end += 1
      rects.push({ x, y, w: end - x, fill })
      x = end
    }
    return rects
  })

  // Props ---------------------------------------------------------------------
  interface DiffagentLogoProps {
    class?: string
  }

  let { class: className = 'size-5' }: DiffagentLogoProps = $props()
</script>

<svg
  xmlns="http://www.w3.org/2000/svg"
  viewBox="0 0 16 16"
  shape-rendering="crispEdges"
  class="{className} shrink-0"
  aria-hidden="true"
  data-testid="diffagent-logo"
  data-mascot="diffy"
>
  {#each PIXEL_RECTS as rect (`${rect.x}-${rect.y}`)}
    <rect x={rect.x} y={rect.y} width={rect.w} height="1" fill={rect.fill} />
  {/each}
</svg>
