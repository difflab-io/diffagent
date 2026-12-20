# diffagent-ui module architecture

## Overview

`libs/diffagent-ui` holds strictly application-agnostic Svelte 5 primitives styled with `class-variance-authority` and `@cloudvoyant/helical-ui` semantic Tailwind tokens. Every component stays free of Diffagent domain logic so primitives can upstream cleanly to `@cloudvoyant/helical-svelte`, while application features (`shell/`, `bots/`, `chat/`, `observability/`, `connectors/`) live inside `apps/diffagent-web/src/lib/`.

## Usage

- Import generic reusable primitives from `diffagent-ui` inside `apps/diffagent-web`.
- Supply application icons, domain state, or actions through Svelte 5 snippets rather than importing app stores into `libs/diffagent-ui`.

## Design

### Components and Responsibilities

```mermaid
flowchart LR
    subgraph Clients["Module clients"]
        WEB["apps/diffagent-web (feature modules)"]
    end
    subgraph Module["libs/diffagent-ui"]
        CHAT["chat/\nChatComposer, ChatMessage, ScrollToBottomButton, UnreadDivider"]
    end
    subgraph Deps["Callees and core deps"]
        ARK["@ark-ui/svelte"]
        CVA["class-variance-authority"]
        HELICAL["@cloudvoyant/helical-ui (cn + tokens)"]
    end
    WEB --> CHAT
    CHAT --> ARK
    CHAT --> CVA
    CHAT --> HELICAL
```

- `chat/` provides app-agnostic Svelte 5 chat primitives (`ChatComposer`, `ChatMessage`, `ScrollToBottomButton`, `UnreadDivider`) with floating composer auto-expansion and editorial turn rendering.
- Application shell chrome (`lib/shell/`) and bot dock (`lib/bots/`) remain inside `apps/diffagent-web/src/lib/`.

### Interfaces and Contracts

```ts
// Generic UI primitives are exported from `libs/diffagent-ui/src/index.ts`.
export {}
```

## Implementation

| Path                             | Role                                         |
| -------------------------------- | -------------------------------------------- |
| `libs/diffagent-ui/src/index.ts` | Public barrel for app-agnostic UI primitives |

## References

- [System architecture](../index.md).
- [diffagent-web module architecture](../diffagent-web/index.md).
