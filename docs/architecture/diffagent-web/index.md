# diffagent-web module architecture

## Overview

`apps/diffagent-web` compiles to a static SvelteKit 5 bundle consumed by `apps/diffagent-desktop` and mounted in Playwright E2E runs. It composes `@cloudvoyant/helical-svelte` and `diffagent-ui` primitives into the footerless GrokBot console shell and talks strictly to `libs/diffagent-api` through `ApiClient`.

## Usage

- Run `premise run dev:api` and `premise run dev:web` to develop against the local Hono API proxy at `/api`.
- Set `DIFFAGENT_API_URL` or `VITE_DIFFAGENT_API_URL` to point the web bundle at a remote Diffagent server without rebuilding UI logic.

## Design

### Components and Responsibilities

```mermaid
flowchart LR
    subgraph Clients["Module clients"]
        HOST["apps/diffagent-desktop (Tauri webview)"]
        E2E["e2e/desktop (Playwright browser)"]
    end
    subgraph Module["apps/diffagent-web"]
        SHELL["Shell.svelte\nWires providers, rail, top bar, panes"]
        STORE["ConsoleStore\nReactive Svelte 5 bot and tab state"]
        HOTKEYS["HotkeyService\nWhichKey, CommandPalette, CommandMenu"]
        CREATE["CreateBotDialog.svelte\nMinimal name + avatar modal"]
        APICLIENT["ApiClient\nTyped HTTP/SSE boundary"]
        SHELL --> STORE
        SHELL --> HOTKEYS
        SHELL --> CREATE
        STORE --> APICLIENT
    end
    subgraph Deps["Callees and core deps"]
        UI["libs/diffagent-ui + @cloudvoyant/helical-svelte"]
        API["libs/diffagent-api (HTTP /api)"]
        IPC["Tauri IPC (app_info, app_frontend_ready)"]
    end
    HOST --> SHELL
    E2E --> SHELL
    SHELL --> UI
    APICLIENT --> API
    SHELL --> IPC
```

- `ConsoleStore` owns async bot loading with sequence-number cancellation guards so rapid reloads never overwrite newer state with stale responses.
- `HotkeyService` stays decoupled from `ConsoleStore` by receiving explicit shell callbacks (`onCreateBot`, `onToggleSettings`, `onOpenConnectors`, `onSelectTab`).
- `BotAvatarBadge` renders monogram, shape, and color avatars until Phase 7 replaces it with `libs/diffagent-avatar` pixel-art SVGs.

### Interfaces and Contracts

```ts
export type WorkspaceTab = 'chat' | 'stats' | 'sessions'
export type ConsoleSurface = 'bot' | 'connectors'

export class ConsoleStore {
  loadBots(): Promise<void>
  selectBot(botId: string): void
  setTab(tab: WorkspaceTab): void
  toggleSettings(): void
  openConnectors(): void
  createBot(input: CreateBotInput): Promise<BotRecord>
}
```

## Implementation

| Path                                                           | Role                                                     |
| -------------------------------------------------------------- | -------------------------------------------------------- |
| `apps/diffagent-web/src/lib/clients/apiClient.ts`              | Typed HTTP client targeting `DIFFAGENT_API_URL`          |
| `apps/diffagent-web/src/lib/services/consoleStore.svelte.ts`   | Reactive Svelte 5 view state store                       |
| `apps/diffagent-web/src/lib/services/hotkeyService.svelte.ts`  | `WhichKey`, `CommandPalette`, and `CommandMenu` bindings |
| `apps/diffagent-web/src/lib/components/Shell.svelte`           | Footerless GrokBot console shell                         |
| `apps/diffagent-web/src/lib/components/CreateBotDialog.svelte` | Minimal bot creation modal scaffolding `SOUL.md`         |

## References

- [System architecture](../index.md).
- [diffagent-ui module architecture](../diffagent-ui/index.md).
- [diffagent-api module architecture](../diffagent-api/index.md).
