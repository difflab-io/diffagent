import { cva, type VariantProps } from 'class-variance-authority'

/** Grouped CVA style definitions for `TopBar` slots matching Difflab dense IDE chrome. */
export const topBarStyles = {
  root: cva(
    'helical-top-bar relative flex h-9 shrink-0 items-center justify-between border-b border-border bg-sidebar px-3 text-xs text-sidebar-foreground select-none',
    {
      variants: {
        insetTrafficLights: {
          true: 'pl-18',
          false: 'pl-3',
        },
      },
      defaultVariants: {
        insetTrafficLights: false,
      },
    },
  ),
  tabsTrack: cva('inline-flex items-center rounded-md border border-border/70 bg-muted/40 p-0.5'),
  tabsList: cva(
    'inline-flex items-center gap-0 rounded-sm p-0 [&_[data-part=indicator]]:rounded-sm [&_[data-part=indicator]]:bg-background [&_[data-part=indicator]]:shadow-xs',
  ),
  tabTrigger: cva(
    'h-5 sm:h-5 cursor-pointer rounded-sm border-0 px-2.5 text-[11px] font-medium text-muted-foreground hover:text-foreground aria-selected:font-semibold aria-selected:text-foreground',
  ),
}

export type TopBarVariants = VariantProps<typeof topBarStyles.root>
