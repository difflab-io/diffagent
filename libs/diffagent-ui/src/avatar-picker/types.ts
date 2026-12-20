/** Rendered pixel-art avatar choice displayed inside `AvatarPicker`. */
export interface AvatarPickerOption {
  id: string
  name: string
  svg: string
}

/** Named hex color swatch option inside `AvatarPicker`. */
export interface AvatarColorSwatch {
  name: string
  hex: string
}

/** Props for the app-agnostic `AvatarPicker` primitive. */
export interface AvatarPickerProps {
  avatars: readonly AvatarPickerOption[]
  selectedId: string
  previewSvg: string
  primaryColor: string
  secondaryColor: string
  primarySwatches: readonly AvatarColorSwatch[]
  secondarySwatches: readonly AvatarColorSwatch[]
  onSelectAvatar: (avatarId: string) => void
  onPrimaryColorChange: (hex: string) => void
  onSecondaryColorChange: (hex: string) => void
  class?: string
}
