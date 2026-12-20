import { cva, type VariantProps } from 'class-variance-authority'

/** Grouped CVA style definitions for `AvatarRail` slots aligned to Helical sidebar tokens. */
export const avatarRailStyles = {
  root: cva(
    'helical-avatar-rail flex h-full w-13 shrink-0 flex-col items-center justify-between border-r border-border bg-sidebar py-2 text-sidebar-foreground select-none',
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
    'group relative flex h-9 w-9 cursor-pointer items-center justify-center rounded-md transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
    {
      variants: {
        active: {
          true: 'bg-sidebar-accent text-sidebar-accent-foreground ring-1 ring-sidebar-ring',
          false: 'opacity-85 hover:bg-sidebar-accent/70 hover:opacity-100',
        },
      },
      defaultVariants: {
        active: false,
      },
    },
  ),
  createButton: cva(
    'flex h-9 w-9 cursor-pointer items-center justify-center rounded-md border border-dashed border-sidebar-border text-muted-foreground transition-colors hover:border-sidebar-ring hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
  ),
  footerButton: cva(
    'flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
    {
      variants: {
        active: {
          true: 'bg-sidebar-accent text-sidebar-accent-foreground ring-1 ring-sidebar-border',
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
