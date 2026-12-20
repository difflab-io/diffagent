# diffagent-db module architecture

## Overview

`libs/diffagent-db` defines the structured persistence contract (`DiffagentDbClient`), Zod domain and Difflab-aligned metrics schemas, and the deterministic in-memory `MockDiffagentDbClient` used during local Diffagent UI development. Replacing mock storage with SQLite or Postgres requires only a new `DiffagentDbClient` implementation without altering Hono routes or SvelteKit clients.

## Usage

- Import `DiffagentDbClient` and Zod schemas from `diffagent-db` inside backend services and typed frontend clients.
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
        SCHEMAS["schemas.ts\nZod models + Difflab-aligned metrics"]
        CLIENT["client.ts\nDiffagentDbClient interface"]
        MOCK["mock-client.ts\nMockDiffagentDbClient"]
        FIXTURES["fixtures.ts\nSeeded and empty states"]
        MOCK --> FIXTURES
        MOCK --> SCHEMAS
        CLIENT --> SCHEMAS
    end
    subgraph Deps["Callees and core deps"]
        ZOD["zod"]
        LOGTAPE["@logtape/logtape"]
    end
    API --> CLIENT
    API --> MOCK
    WEB --> SCHEMAS
    SCHEMAS --> ZOD
    MOCK --> LOGTAPE
```

- `schemas.ts` owns strict Zod validation for bots, messages, unread cursors, approvals, multi-channel sessions, connectors, user preferences, and Difflab-aligned metrics counters (`runs`, `succeeded`, `failed`, `cancelled`, `durationMs`, `tokensInput`, `tokensOutput`, `tokensCached`, `costUsdMicros`, `custom`).
- `mock-client.ts` acquires a zero-config `@logtape/logtape` category logger (`['diffagent', 'db']`) without configuring sinks, following the LogLayer and LogTape split.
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
| `libs/diffagent-db/src/schemas.ts`     | Zod schemas, slug helper, and TypeScript types                                    |
| `libs/diffagent-db/src/client.ts`      | `DiffagentDbClient` persistence interface                                         |
| `libs/diffagent-db/src/fixtures.ts`    | Deterministic seeded and empty fixture builders plus `SOUL.md` template           |
| `libs/diffagent-db/src/mock-client.ts` | In-memory `MockDiffagentDbClient` with scoped Difflab-aligned metrics aggregation |

## References

- [System architecture](../index.md).
- [diffagent-api module architecture](../diffagent-api/index.md).
