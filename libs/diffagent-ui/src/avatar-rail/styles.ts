import { cva, type VariantProps } from 'class-variance-authority'

/** Grouped CVA style definitions for `AvatarRail` slots. */
export const avatarRailStyles = {
  root: cva(
    'helical-avatar-rail flex h-full w-14 shrink-0 flex-col items-center justify-between border-r border-border bg-sidebar py-3 select-none',
    {
      variants: {
        density: {
          compact: 'gap-2 py-2.5',
          comfortable: 'gap-3 py-3',
        },
      },
      defaultVariants: {
        density: 'comfortable',
      },
    },
  ),
  itemButton: cva(
    'group relative flex h-10 w-10 items-center justify-center rounded-xl transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
    {
      variants: {
        active: {
          true: 'ring-2 ring-primary ring-offset-2 ring-offset-sidebar',
          false: 'opacity-85 hover:opacity-100 hover:bg-accent/60',
        },
      },
      defaultVariants: {
        active: false,
      },
    },
  ),
  createButton: cva(
    'flex h-10 w-10 items-center justify-center rounded-xl border border-dashed border-border text-muted-foreground transition-colors hover:border-foreground/40 hover:bg-accent/50 hover:text-foreground',
  ),
  footerButton: cva(
    'flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground',
    {
      variants: {
        active: {
          true: 'bg-accent text-foreground ring-1 ring-border',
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
