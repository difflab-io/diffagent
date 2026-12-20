# diffagent-db module architecture

## Overview

`libs/diffagent-db` defines the structured persistence contract (`DiffagentDbClient`), per-entity Zod domain models under `src/models/`, Difflab-aligned metrics schemas, and the deterministic in-memory `MockDiffagentDbClient` used during local Diffagent UI development. Replacing mock storage with SQLite or Postgres requires only a new `DiffagentDbClient` implementation without altering Hono routes or SvelteKit clients.

## Usage

- Import `DiffagentDbClient`, domain models, and Zod schemas from `diffagent-db` (or `diffagent-db/models`) inside backend services and typed frontend clients.
- Instantiate `MockDiffagentDbClient({ fixture: 'seeded' | 'empty', homeDir, apiBaseUrl })` for local development and isolated Playwright runs.
- Call `db.reset('empty')` or `db.reset('seeded')` through the test-only reset route between E2E scenarios.

## Design

### Components and Responsibilities

```mermaid
flowchart LR
    subgraph Clients["Module clients"]
        API["libs/diffagent-api"]
        WEB["apps/diffagent-web (types only)"]
    end
    subgraph Module["libs/diffagent-db"]
        MODELS["models/\nbot, message, session, metrics, connector, user-settings"]
        CLIENT["client.ts\nDiffagentDbClient interface"]
        MOCK["mock-client.ts\nMockDiffagentDbClient"]
        FIXTURES["fixtures.ts\nSeeded and empty states"]
        MOCK --> FIXTURES
        MOCK --> MODELS
        CLIENT --> MODELS
    end
    subgraph Deps["Callees and core deps"]
        ZOD["zod"]
        TSUTILS["libs/tsutils (model, logging)"]
    end
    API --> CLIENT
    API --> MOCK
    WEB --> MODELS
    MODELS --> ZOD
    MODELS --> TSUTILS
    MOCK --> TSUTILS
```

- `models/` splits entity schemas and `defineModel` contracts into focused per-entity files (`bot.ts`, `message.ts`, `session.ts`, `metrics.ts`, `connector.ts`, `user-settings.ts`, `common.ts`) re-exported from `models/index.ts`.
- `mock-client.ts` acquires a zero-config category logger via `tsutils/logging` without configuring sinks, following the LogLayer and LogTape split.
- Every read and write deep-clones returned records so callers cannot mutate internal mock state by reference.

### Interfaces and Contracts

```ts
export interface DiffagentDbClient {
  listBots(): Promise<BotRecord[]>
  getBot(botId: string): Promise<BotRecord | null>
  createBot(input: CreateBotInput): Promise<BotRecord>
  updateBot(botId: string, patch: UpdateBotInput): Promise<BotRecord | null>
  deleteBot(botId: string): Promise<boolean>
  queryMetrics(query: MetricsQuery): Promise<MetricsResponseDto>
  reset?(fixture?: 'seeded' | 'empty'): Promise<void>
}
```

## Implementation

| Path                                   | Role                                                                              |
| -------------------------------------- | --------------------------------------------------------------------------------- |
| `libs/diffagent-db/src/models/`        | Per-entity Zod schemas, `defineModel` definitions, and TypeScript types           |
| `libs/diffagent-db/src/client.ts`      | `DiffagentDbClient` persistence interface                                         |
| `libs/diffagent-db/src/fixtures.ts`    | Deterministic seeded and empty fixture builders                                   |
| `libs/diffagent-db/src/mock-client.ts` | In-memory `MockDiffagentDbClient` with scoped Difflab-aligned metrics aggregation |

## References

- [System architecture](../index.md).
- [tsutils module architecture](../tsutils/index.md).
- [diffagent-bot module architecture](../diffagent-bot/index.md).
- [diffagent-api module architecture](../diffagent-api/index.md).
