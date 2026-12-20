import { cva } from 'class-variance-authority'

/** Grouped CVA style definitions for `AvatarPicker` aligned to Difflab `WorkspaceSettingsDialog`. */
export const avatarPickerStyles = {
  root: cva(
    'flex flex-col gap-3 rounded-xl border border-border/60 bg-card/60 p-3 text-foreground',
  ),
}
