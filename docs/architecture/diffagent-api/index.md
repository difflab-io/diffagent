# diffagent-api module architecture

## Overview

`libs/diffagent-api` implements the swappable Hono v4 OpenAPI server backing `apps/diffagent-web`. It runs locally over Bun for desktop development and E2E testing and exposes the exact HTTP and SSE contract required to swap in a remote Diffagent server via `DIFFAGENT_API_URL`.

## Usage

- Run `premise run dev:api` to start the local Bun Hono server on `127.0.0.1:1422` against the worktree's isolated `DIFFAGENT_HOME`.
- Call `createApiApp({ homeDir, fixture, testingEnabled })` in tests to exercise routes directly over `app.fetch`.
- Enable `DIFFAGENT_API_TESTING=1` strictly in isolated test harnesses to mount `POST /api/testing/reset`.

## Design

### Components and Responsibilities

```mermaid
flowchart LR
    subgraph Clients["Module clients"]
        WEB["apps/diffagent-web (ApiClient)"]
        E2E["e2e/desktop (Playwright fixtures)"]
    end
    subgraph Module["libs/diffagent-api"]
        MW["middleware/\nlogging, version, error"]
        ROUTES["routes/\nhealth, bots, testing, openapi"]
        SERVICES["services/\nBotService, AgentFsStore, VersionService"]
        DTOS["dtos/\nZod request/response schemas"]
        LOG["logging.ts\nLogLayer + LogTape JSONL and UTF-8 pretty log"]
        MW --> ROUTES
        ROUTES --> SERVICES
        ROUTES --> DTOS
        MW --> LOG
    end
    subgraph Deps["Callees and core deps"]
        DB["libs/diffagent-db"]
        DISK["$DIFFAGENT_HOME/agents/{slug}/"]
        HONO["hono + hono-openapi"]
    end
    WEB -->|"HTTP JSON + SSE"| MW
    E2E -->|"HTTP JSON + SSE"| MW
    SERVICES --> DB
    SERVICES --> DISK
    ROUTES --> HONO
```

- `routes/` stays thin with `describeRoute`, Zod `validator`, and HTTP status codes.
- `services/` owns business rules, `AgentFsStore` path-containment guards, and injectable loggers.
- `middleware/error.ts` annotates `error_code` on the active wide event for every `4xx` and `5xx` response.
- `logging.ts` configures LogTape sinks once at server startup, emitting both JSONL (`api.log`) and UTF-8 color-badge pretty logs (`api.pretty.log`) with zero raw ANSI escape codes.

### Interfaces and Contracts

```ts
export function createApiApp(options?: CreateApiAppOptions): ApiAppInstance
export function startApiServer(options?: StartApiServerOptions): Promise<RunningApiServer>

export class AgentFsStore {
  scaffoldAgent(slug: string, initialSoul: string): Promise<ScaffoldedAgentPaths>
  readSoulOrNull(slug: string): Promise<string | null>
  writeSoul(slug: string, content: string): Promise<string>
  listSkills(slug: string): Promise<BotSkillRecord[]>
  writeSkill(slug: string, skillName: string, content: string): Promise<BotSkillRecord>
  deleteSkill(slug: string, skillName: string): Promise<boolean>
}
```

## Implementation

| Path                                 | Role                                                                |
| ------------------------------------ | ------------------------------------------------------------------- |
| `libs/diffagent-api/src/routes/`     | Hono route groups (`health.ts`, `bots.ts`, `testing.ts`, `docs.ts`) |
| `libs/diffagent-api/src/services/`   | Domain services (`agent-fs.ts`, `bots.ts`, `version.ts`)            |
| `libs/diffagent-api/src/dtos/`       | Request and response Zod DTO schemas                                |
| `libs/diffagent-api/src/middleware/` | Wide-event logging, API version header, and error envelope handlers |
| `libs/diffagent-api/src/serve.ts`    | Standalone Bun HTTP server entrypoint                               |

## References

- [System architecture](../index.md).
- [diffagent-db module architecture](../diffagent-db/index.md).
- [Environment variables](../../environment.md).
