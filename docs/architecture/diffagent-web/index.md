# diffagent-web module architecture

## Overview

`apps/diffagent-web` compiles to a static SvelteKit 5 bundle consumed by `apps/diffagent-desktop` and mounted in Playwright E2E runs. Feature modules live under `src/lib/<feature>/` (`shell/`, `bots/`), colocating Svelte 5 components alongside reactive presenters (`presenter.svelte.ts`) and pure view-model mappers (`view-models.ts`). Components compose `@cloudvoyant/helical-svelte` primitives (`Navbar`, `Tabs`, `Dialog`, `Popover`, `Tooltip`, `WhichKey`, `CommandPalette`, `CommandMenu`) directly and communicate strictly with `libs/diffagent-api` through `ApiClient`. Dependency-injected domain services live exclusively inside `libs/diffagent-api/src/services/`.

## Usage

- Run `premise run dev:api` and `premise run dev:web` to develop against the local Hono API proxy at `/api`.
- Set `DIFFAGENT_API_URL` or `VITE_DIFFAGENT_API_URL` to point the web bundle at a remote Diffagent server without rebuilding UI logic.
- Consult [keybindings and commands](../../user-guide/keybindings.md) for user-facing shortcuts and command catalog entries.

## Design

### Components and Responsibilities

```mermaid
flowchart LR
    subgraph Clients["Module clients"]
        HOST["apps/diffagent-desktop (Tauri webview)"]
        E2E["e2e/desktop (Playwright browser)"]
    end
    subgraph Module["apps/diffagent-web"]
        SHELL["lib/shell/\nShell, RightSidebar, EmptyState, DiffagentLogo,\nShellPresenter, ShellHotkeysPresenter, view-models"]
        BOTS["lib/bots/\nBotDock, BotAvatarBadge, CreateBotDialog,\nBotsPresenter, view-models"]
        APICLIENT["lib/clients/apiClient.ts\nTyped HTTP/SSE boundary"]
        SHELL --> BOTS
        BOTS --> APICLIENT
    end
    subgraph Deps["Callees and core deps"]
        HELICAL["@cloudvoyant/helical-svelte (Navbar, Tabs, Dialog, WhichKey)"]
        API["libs/diffagent-api (HTTP /api)"]
        IPC["Tauri IPC (app_info, app_frontend_ready)"]
    end
    HOST --> SHELL
    E2E --> SHELL
    SHELL --> HELICAL
    APICLIENT --> API
    SHELL --> IPC
```

- `lib/shell/` owns the full application shell: Helical `Navbar` (`NavbarProvider`, `Navbar`, `NavbarBrand`, `NavbarActions`), centered workspace tabs (`Chat`, `Stats`, `Sessions`), embedded `RightSidebar` anchored beneath the navbar, `EmptyState`, `DiffagentLogo` (Diffy pixel-art owl mascot), `ShellPresenter`, `ShellHotkeysPresenter`, and header view models (`view-models.ts`).
- `lib/bots/` owns bot-specific features: `BotDock` (left vertical bot switcher, unread badges, create button, Connectors trigger, and account popover), `BotAvatarBadge`, `CreateBotDialog`, `BotsPresenter`, and dock view-model mappers (`view-models.ts`).
- `ShellHotkeysPresenter` stays decoupled from `BotsPresenter` and `ShellPresenter` via injected shell callbacks.

### Interfaces and Contracts

```ts
export type WorkspaceTab = 'chat' | 'stats' | 'sessions'
export type ShellSurface = 'bot' | 'connectors'

export class BotsPresenter {
  readonly dockItems: BotDockItemViewModel[]
  loadBots(): Promise<void>
  selectBot(botId: string): boolean
  createBot(input: CreateBotInput): Promise<BotRecord>
  upsertBot(updated: BotRecord): void
  setBotUnreadCount(botId: string, unreadCount: number): void
}

export class ShellPresenter {
  headerViewModel(activeBotName: string | null): ShellHeaderViewModel
  showBotSurface(): void
  setTab(tab: WorkspaceTab): void
  toggleRightSidebar(canOpen?: boolean): void
  openConnectors(): void
}
```

## Implementation

| Path                                                           | Role                                                          |
| -------------------------------------------------------------- | ------------------------------------------------------------- |
| `apps/diffagent-web/src/lib/shell/Shell.svelte`                | Full console shell with Helical `Navbar` and `RightSidebar`   |
| `apps/diffagent-web/src/lib/shell/RightSidebar.svelte`         | Embedded right sidebar anchored beneath the navbar            |
| `apps/diffagent-web/src/lib/shell/presenter.svelte.ts`         | Reactive shell tab, surface, and sidebar presenter            |
| `apps/diffagent-web/src/lib/shell/hotkeys.svelte.ts`           | `WhichKey`, `CommandPalette`, and `CommandMenu` presenter     |
| `apps/diffagent-web/src/lib/shell/view-models.ts`              | Workspace tab list and header presentation view models        |
| `apps/diffagent-web/src/lib/bots/BotDock.svelte`               | Left vertical bot dock with unread badges and account menu    |
| `apps/diffagent-web/src/lib/bots/presenter.svelte.ts`          | Reactive Svelte 5 bots presenter and API coordinator          |
| `apps/diffagent-web/src/lib/bots/view-models.ts`               | Bot dock item view-model mappers                              |
| `apps/diffagent-web/src/lib/bots/CreateBotDialog.svelte`       | Minimal bot creation modal scaffolding `SOUL.md`              |
| `apps/diffagent-web/src/lib/bots/BotSettingsDrawer.svelte`     | Embedded bot settings (`General` + `Connections`) sidebar     |
| `apps/diffagent-web/src/lib/chat/ChatView.svelte`              | Live SSE streaming chat surface with unread divider           |
| `apps/diffagent-web/src/lib/observability/SessionsView.svelte` | Multi-channel session search and transcript explorer          |
| `apps/diffagent-web/src/lib/observability/StatsView.svelte`    | Difflab-aligned KPI cards, charts, breakdowns, and CSV export |
| `apps/diffagent-web/src/lib/connectors/ConnectorsView.svelte`  | Square-tile Connectors hub and custom MCP registration        |
| `apps/diffagent-web/src/lib/connectors/ConnectorTile.svelte`   | Domain-specific connector status and action tile              |
| `apps/diffagent-web/src/lib/shell/UserSettingsDialog.svelte`   | Local desktop host metadata and profile settings dialog       |
| `apps/diffagent-web/src/lib/clients/apiClient.ts`              | Typed HTTP client targeting `DIFFAGENT_API_URL`               |

## References

- [System architecture](../index.md).
- [Keybindings and commands guide](../../user-guide/keybindings.md).
- [diffagent-ui module architecture](../diffagent-ui/index.md).
- [diffagent-api module architecture](../diffagent-api/index.md).
