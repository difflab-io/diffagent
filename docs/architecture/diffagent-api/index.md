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
        ENV["env.ts\nApiEnv + c12/Zod config"]
        ERR["error.ts\nApiHttpError + ApiConfigError"]
        MW["middleware/\nlogging, version, error"]
        ROUTES["routes/\nhealth, bots, testing, openapi"]
        SERVICES["services/\nBotService, VersionService"]
        DTOS["dtos/\nZod request/response schemas"]
        MW --> ROUTES
        ROUTES --> SERVICES
        ROUTES --> DTOS
        MW --> ERR
        SERVICES --> ERR
    end
    subgraph Deps["Callees and core deps"]
        TSUTILS["libs/tsutils (server/logging, zodx)"]
        BOT["libs/diffagent-bot (BotDiskStore)"]
        DB["libs/diffagent-db"]
        HONO["hono + hono-openapi + c12"]
    end
    WEB -->|"HTTP JSON + SSE"| MW
    E2E -->|"HTTP JSON + SSE"| MW
    ENV --> TSUTILS
    ENV --> HONO
    MW --> TSUTILS
    SERVICES --> DB
    SERVICES --> BOT
    ROUTES --> HONO
```

- `env.ts` defines Hono's `ApiEnv` bindings and validates environment variables plus optional `diffagent.config.*` files with `c12` and Zod.
- `error.ts` owns `ApiErrorCode`, `ApiHttpError`, and `ApiConfigError`.
- `routes/` stays thin with `describeRoute`, Zod `validator`, and HTTP status codes.
- `services/` owns business rules, injects `BotDiskStore` from `diffagent-bot` and `DiffagentDbClient` from `diffagent-db`, and logs via `tsutils/server/logging`.
- `middleware/error.ts` annotates `error_code` on the active wide event for every `4xx` and `5xx` response.
- Runtime logs emit structured JSONL only through `tsutils/server/logging`; `e2e/common/pretty-log.ts` transforms JSONL logs into UTF-8 badge pretty logs for test inspection.

### Interfaces and Contracts

```ts
export function loadApiEnv(options?: LoadApiEnvOptions): DiffagentApiConfig
export function loadApiConfig(
  cwd?: string,
  options?: LoadApiEnvOptions,
): Promise<DiffagentApiConfig>
export function createApiApp(options?: CreateApiAppOptions): ApiAppInstance
export function startApiServer(options?: StartApiServerOptions): Promise<RunningApiServer>
```

## Implementation

| Path                                 | Role                                                                |
| ------------------------------------ | ------------------------------------------------------------------- |
| `libs/diffagent-api/src/env.ts`      | Hono `ApiEnv` bindings and `c12`/Zod configuration loaders          |
| `libs/diffagent-api/src/error.ts`    | `ApiErrorCode`, `ApiHttpError`, and `ApiConfigError`                |
| `libs/diffagent-api/src/routes/`     | Hono route groups (`health.ts`, `bots.ts`, `testing.ts`, `docs.ts`) |
| `libs/diffagent-api/src/services/`   | Domain services (`bots.ts`, `version.ts`)                           |
| `libs/diffagent-api/src/dtos/`       | Request and response Zod DTO schemas                                |
| `libs/diffagent-api/src/middleware/` | Wide-event logging, API version header, and error envelope handlers |
| `libs/diffagent-api/src/serve.ts`    | Standalone Bun HTTP server entrypoint                               |

## References

- [System architecture](../index.md).
- [tsutils module architecture](../tsutils/index.md).
- [diffagent-bot module architecture](../diffagent-bot/index.md).
- [diffagent-db module architecture](../diffagent-db/index.md).
- [Environment variables](../../environment.md).
