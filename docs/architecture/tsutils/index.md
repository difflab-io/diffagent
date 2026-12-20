# tsutils module architecture

## Overview

`libs/tsutils` provides generic, non-domain TypeScript utilities shared across Diffagent libraries and applications. Runtime-specific helpers live in `src/client/` and `src/server/` subdirectories using matching module names so browser bundles never import Node-only modules.

## Usage

- Import runtime-neutral library loggers from `tsutils/logging` inside domain libraries (`diffagent-db`, `diffagent-gateway`, `diffagent-avatar`).
- Import browser-safe logging setup from `tsutils/client/logging` inside `apps/diffagent-web`.
- Import server logging and wide-event correlation helpers from `tsutils/server/logging` inside `libs/diffagent-api`.
- Import `defineModel` from `tsutils/model` and `tryValidate` from `tsutils/zodx` for Zod-backed domain models and config loaders.

## Design

### Components and Responsibilities

```mermaid
flowchart LR
    subgraph Clients["Module clients"]
        DB["libs/diffagent-db"]
        API["libs/diffagent-api"]
        WEB["apps/diffagent-web"]
    end
    subgraph Module["libs/tsutils"]
        SHARED["logging.ts\ncreateLibLogger, normalizeLogLevel"]
        CLIENT["client/logging.ts\nconfigureClientLogger"]
        SERVER["server/logging.ts\ncreateAppLogger, configureAppLogger, runWithWideEvent"]
        MODEL["model.ts + zodx.ts\ndefineModel, tryValidate"]
        CLIENT --> SHARED
        SERVER --> SHARED
        MODEL --> ZOD["zod"]
    end
    DB --> SHARED
    DB --> MODEL
    API --> SERVER
    API --> MODEL
    WEB --> CLIENT
```

- `logging.ts` exports shared log-level constants and zero-config `@logtape/logtape` category loggers.
- `client/logging.ts` configures browser console sinks without `node:*` imports.
- `server/logging.ts` configures pure JSONL sinks (`stderr` and optional file) and `AsyncLocalStorage` wide-event correlation via `LogLayer`. Human-readable pretty-log transformations stay outside `libs/tsutils` in `e2e/common/pretty-log.ts`.
- `zodx.ts` and `model.ts` provide `tryValidate` and `defineModel` matching Difflab's model conventions.

### Interfaces and Contracts

```ts
export function createLibLogger(scope: string | readonly string[]): Logger
export function configureClientLogger(options?: ClientLoggingConfig): void
export function configureAppLogger(options?: LoggingConfig): void
export function createAppLogger(scope: string | readonly string[]): ILogLayer
export function runWithWideEvent<T>(
  logger: ILogLayer,
  eventName: string,
  initialFields: Record<string, unknown>,
  fn: () => Promise<T>,
): Promise<T>
```

## Implementation

| Path                                 | Role                                                                   |
| ------------------------------------ | ---------------------------------------------------------------------- |
| `libs/tsutils/src/logging.ts`        | Shared log levels and zero-config category logger helper               |
| `libs/tsutils/src/client/logging.ts` | Browser-safe LogTape sink setup (`tsutils/client/logging`)             |
| `libs/tsutils/src/server/logging.ts` | Server JSONL logging and wide-event helpers (`tsutils/server/logging`) |
| `libs/tsutils/src/zodx.ts`           | Non-throwing Zod validation wrapper (`tryValidate`)                    |
| `libs/tsutils/src/model.ts`          | Typed Zod domain model builder (`defineModel`)                         |

## References

- [System architecture](../index.md).
- [diffagent-api module architecture](../diffagent-api/index.md).
- [diffagent-db module architecture](../diffagent-db/index.md).
