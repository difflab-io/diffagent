import { cva } from 'class-variance-authority'

/** Grouped CVA style definitions for `ConnectorTile` with balanced IDE card proportions. */
export const connectorTileStyles = {
  root: cva(
    'flex min-h-44 flex-col justify-between gap-3 rounded-xl border border-border/70 bg-card/60 p-4 text-foreground transition-colors hover:border-border',
  ),
}
