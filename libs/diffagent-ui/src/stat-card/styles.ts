import { cva } from 'class-variance-authority'

/** Grouped CVA style definitions for `StatCard` aligned to Difflab `metricsStyles.kpiCard`. */
export const statCardStyles = {
  root: cva(
    'flex min-h-[82px] flex-col justify-between gap-1.5 rounded-xl border border-border/60 bg-card/60 px-4 py-3 text-foreground',
  ),
}
