# diffagent-avatar module architecture

## Overview

`libs/diffagent-avatar` isolates the curated catalog of 24 modifiable 16x16 pixel-art agent avatars (`bot-01` through `bot-24`) behind a pure, deterministic SVG renderer. Every avatar uses semantic pixel slots (`O` outline, `P` primary, `S` secondary, `A` highlight, `E` eye core, `D` derived shadow) inspired by CC0 1.0 pixel-art proportions so users can swap both primary and secondary hex colors live with crisp `shape-rendering="crispEdges"` vector output.

## Usage

- Call `listAvatars()` to render the 24-avatar picker grid in `CreateBotDialog.svelte` and `BotSettingsDrawer.svelte`.
- Call `renderAvatarSvg({ id, primaryColor, secondaryColor }, size)` to generate compact, XSS-safe pixel-art SVG markup for any UI surface (`AvatarRail`, `TopBar`, `ChatView`, `SessionsView`).

## Design

### Components and Responsibilities

```mermaid
flowchart LR
    subgraph Clients["Module clients"]
        WEB["apps/diffagent-web\nBotAvatarBadge, CreateBotDialog, BotSettingsDrawer"]
        PICKER["libs/diffagent-ui\nAvatarPicker (receives pre-rendered SVG options)"]
    end
    subgraph Module["libs/diffagent-avatar"]
        CATALOG["catalog.ts\n24 curated 16x16 semantic-slot pixel grids"]
        RENDER["render.ts\nHex sanitization, shading, horizontal RLE SVG renderer"]
        TYPES["types.ts\nPixelAvatarDefinition, PixelAvatarSpec, ColorSwatch"]
        RENDER --> CATALOG
        RENDER --> TYPES
    end
    subgraph Deps["Callees and core deps"]
        LOG["@logtape/logtape\nZero-config fallback debug logging"]
    end
    WEB --> RENDER
    WEB --> PICKER
    RENDER --> LOG
```

- `catalog.ts` stores 24 distinct 16x16 grids tagged `CC0-1.0` so custom avatar authoring can emit the exact same `rows` format in a future release.
- `render.ts` validates `#RRGGBB` hex inputs against a strict regex before interpolation, derives darker `D` shadow pixels automatically from `primaryColor`, and merges horizontal adjacent runs into minimal `<rect>` elements.
- `libs/diffagent-avatar` emits zero-config `@logtape/logtape` debug logs on fallback lookups without importing `LogLayer`.

### Interfaces and Contracts

```ts
export interface PixelAvatarSpec {
  id: string
  primaryColor: string
  secondaryColor: string
}

export function listAvatars(): readonly PixelAvatarDefinition[]
export function getAvatarById(id: string): PixelAvatarDefinition
export function renderAvatarSvg(spec: PixelAvatarSpec, size?: number): string
```

## Implementation

| Path                                       | Role                                                          |
| ------------------------------------------ | ------------------------------------------------------------- |
| `libs/diffagent-avatar/src/types.ts`       | Semantic slot, avatar definition, spec, and swatch interfaces |
| `libs/diffagent-avatar/src/catalog.ts`     | 24 curated 16x16 pixel-art agent grids (`bot-01`..`bot-24`)   |
| `libs/diffagent-avatar/src/render.ts`      | Sanitized color palette resolution and `crispEdges` renderer  |
| `libs/diffagent-avatar/src/avatar.spec.ts` | 16x16 uniqueness, color swap, sanitization, and golden checks |

## References

- [System architecture](../index.md).
- [diffagent-ui module architecture](../diffagent-ui/index.md).
- [diffagent-web module architecture](../diffagent-web/index.md).
