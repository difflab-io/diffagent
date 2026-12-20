import { cva, type VariantProps } from 'class-variance-authority'

/** Grouped CVA style definitions for `AvatarRail` slots with calm neutral selection. */
export const avatarRailStyles = {
  root: cva(
    'helical-avatar-rail flex h-full w-13 shrink-0 flex-col items-center justify-between border-r border-border bg-sidebar py-2.5 text-sidebar-foreground select-none',
    {
      variants: {
        density: {
          compact: 'gap-1.5 py-2',
          comfortable: 'gap-2.5 py-2.5',
        },
      },
      defaultVariants: {
        density: 'comfortable',
      },
    },
  ),
  itemButton: cva(
    'group relative flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
    {
      variants: {
        active: {
          true: 'bg-muted text-foreground',
          false: 'opacity-80 hover:bg-muted/70 hover:opacity-100',
        },
      },
      defaultVariants: {
        active: false,
      },
    },
  ),
  createButton: cva(
    'flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-dashed border-border text-muted-foreground transition-colors hover:border-foreground/30 hover:bg-muted/70 hover:text-foreground',
  ),
  footerButton: cva(
    'flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted/70 hover:text-foreground',
    {
      variants: {
        active: {
          true: 'bg-muted text-foreground',
          false: '',
        },
      },
      defaultVariants: {
        active: false,
      },
    },
  ),
}

export type AvatarRailVariants = VariantProps<typeof avatarRailStyles.root>
