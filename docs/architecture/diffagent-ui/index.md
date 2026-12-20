# diffagent-ui module architecture

## Overview

`libs/diffagent-ui` provides app-agnostic Svelte 5 primitives styled with `class-variance-authority` and `@cloudvoyant/helical-ui` semantic Tailwind tokens. Every primitive keeps a standalone `types.ts` contract and grouped `styles.ts` variants so components can upstream cleanly to `@cloudvoyant/helical-svelte`.

## Usage

- Import primitives directly from `diffagent-ui` inside `apps/diffagent-web`.
- Supply domain icons, avatars, or action controls through Svelte 5 snippets rather than importing application stores into `libs/diffagent-ui`.

## Design

### Components and Responsibilities

```mermaid
flowchart LR
    subgraph Clients["Module clients"]
        WEB["apps/diffagent-web (Shell and views)"]
    end
    subgraph Module["libs/diffagent-ui"]
        RAIL["avatar-rail/\nAvatarRail + unread badges + create slot"]
        TOP["top-bar/\nTopBar + centered Tabs + actions"]
        EMPTY["empty-state/\nEmptyState + optional actions snippet"]
    end
    subgraph Deps["Callees and core deps"]
        ARK["@ark-ui/svelte"]
        CVA["class-variance-authority"]
        HELICAL["@cloudvoyant/helical-ui (cn + tokens)"]
    end
    WEB --> RAIL
    WEB --> TOP
    WEB --> EMPTY
    RAIL --> ARK
    RAIL --> CVA
    RAIL --> HELICAL
    TOP --> ARK
    TOP --> CVA
    TOP --> HELICAL
    EMPTY --> ARK
    EMPTY --> CVA
    EMPTY --> HELICAL
```

- `AvatarRail` renders the top-to-bottom avatar list, active left pill indicator, unread badges, dashed `+` create slot, bottom Connectors button, and bottom-left user menu button without collapse or search controls.
- `TopBar` aligns brand identity and active entity title on the left, centered `tablist` buttons (`Chat`, `Stats`, `Sessions`), and far-right action buttons.
- `EmptyState` renders centered guidance and an optional `actions` snippet.

### Interfaces and Contracts

```ts
export interface AvatarRailItem {
  id: string
  label: string
  unreadCount?: number
  status?: 'online' | 'idle' | 'error'
}

export interface TopBarTab {
  id: string
  label: string
}
```

## Implementation

| Path                                 | Role                                         |
| ------------------------------------ | -------------------------------------------- |
| `libs/diffagent-ui/src/avatar-rail/` | `AvatarRail.svelte`, `styles.ts`, `types.ts` |
| `libs/diffagent-ui/src/top-bar/`     | `TopBar.svelte`, `styles.ts`, `types.ts`     |
| `libs/diffagent-ui/src/empty-state/` | `EmptyState.svelte`, `styles.ts`, `types.ts` |
| `libs/diffagent-ui/src/index.ts`     | Public barrel exports                        |

## References

- [System architecture](../index.md).
- [diffagent-web module architecture](../diffagent-web/index.md).
