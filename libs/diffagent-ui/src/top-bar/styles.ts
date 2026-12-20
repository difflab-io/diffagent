import { cva, type VariantProps } from 'class-variance-authority'

/** Grouped CVA style definitions for `TopBar` slots. */
export const topBarStyles = {
  root: cva(
    'helical-top-bar grid h-11 shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-3 border-b border-border bg-background px-3.5 text-foreground select-none',
    {
      variants: {
        insetTrafficLights: {
          true: 'pl-18',
          false: 'pl-3.5',
        },
      },
      defaultVariants: {
        insetTrafficLights: false,
      },
    },
  ),
  tabList: cva(
    'inline-flex items-center gap-0.5 rounded-lg border border-border bg-muted/50 p-0.5',
  ),
  tabButton: cva(
    'rounded-md px-3 py-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring',
    {
      variants: {
        active: {
          true: 'bg-background text-foreground shadow-xs',
          false: 'text-muted-foreground hover:text-foreground',
        },
      },
      defaultVariants: {
        active: false,
      },
    },
  ),
}

export type TopBarVariants = VariantProps<typeof topBarStyles.root>
