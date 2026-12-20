// Types -----------------------------------------------------------------------
/** Semantic pixel slot character used inside 16x16 avatar grid rows. */
export type PixelSlot = '.' | 'O' | 'P' | 'S' | 'A' | 'E' | 'D'

/** Immutable definition of one 16x16 pixel-art agent avatar. */
export interface PixelAvatarDefinition {
  readonly id: string
  readonly name: string
  readonly license: 'CC0-1.0'
  readonly defaultPrimary: string
  readonly defaultSecondary: string
  readonly rows: readonly string[]
}

/** Input specification for rendering a customized pixel-art SVG avatar. */
export interface PixelAvatarSpec {
  id: string
  primaryColor: string
  secondaryColor: string
}

/** Named hex color swatch presented in primary and secondary avatar palettes. */
export interface ColorSwatch {
  readonly name: string
  readonly hex: string
}
