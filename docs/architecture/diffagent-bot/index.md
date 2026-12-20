# diffagent-bot module architecture

## Overview

`libs/diffagent-bot` owns declarative bot definitions stored on disk under `$DIFFAGENT_HOME/agents/{slug}/`. It provides the starter `SOUL.md` directive template, strict slug and path-containment guards, and `BotDiskStore` for reading, writing, scaffolding, and removing bot directives and local skills (`skills/{skillName}/SKILL.md`). Separating bot disk operations into `diffagent-bot` keeps `diffagent-db` focused on persistence contracts and `diffagent-api` focused on HTTP routing and service orchestration.

## Requirement

### Functional

- Generate a clean default `SOUL.md` directive template for newly created bots.
- Scaffold `$DIFFAGENT_HOME/agents/{slug}/SOUL.md` and `skills/` directories on disk.
- Read, update, and remove bot directives (`SOUL.md`) and per-bot skills (`skills/{skillName}/SKILL.md`).

### Non-Functional

- Enforce strict slug validation and path-containment checks so untrusted identifiers can never escape `$DIFFAGENT_HOME/agents/`.
- Return `null` or empty collections for absent files (`ENOENT`) while propagating unexpected filesystem failures.

## Design

### Components and Responsibilities

```mermaid
flowchart LR
    subgraph Clients["Module clients"]
        API["libs/diffagent-api (BotService, testing routes)"]
        DB["libs/diffagent-db (MockDiffagentDbClient)"]
    end
    subgraph Module["libs/diffagent-bot"]
        STORE["store.ts\nBotDiskStore"]
        TEMPLATES["templates.ts\nbuildDefaultSoul, SAFE_BOT_SLUG_PATTERN"]
        ERRORS["errors.ts\nDiffagentBotError"]
        STORE --> TEMPLATES
        STORE --> ERRORS
    end
    subgraph Deps["Callees and core deps"]
        TSUTILS["libs/tsutils (server/logging)"]
        DISK["$DIFFAGENT_HOME/agents/{slug}/"]
    end
    API --> STORE
    DB --> TEMPLATES
    STORE --> TSUTILS
    STORE --> DISK
```

- `store.ts` implements `BotDiskStore` with methods for resolving directories, scaffolding bots, reading and writing directives (`SOUL.md`), and managing skills (`SKILL.md`).
- `templates.ts` defines `SAFE_BOT_SLUG_PATTERN` and `buildDefaultSoul(name)`.
- `errors.ts` defines `DiffagentBotError` (`invalid_slug` and `path_escape`) so callers such as `diffagent-api` map invalid disk identifiers cleanly to HTTP `400` responses.

### Interfaces and Contracts

```ts
export function buildDefaultSoul(name: string): string

export class BotDiskStore {
  constructor(homeDir: string, logger?: Logger)
  getAgentsRoot(): string
  resolveBotDir(slug: string): string
  scaffoldBot(slug: string, initialSoul?: string, displayName?: string): Promise<ScaffoldedBotPaths>
  readDirective(slug: string): Promise<string | null>
  writeDirective(slug: string, content: string): Promise<string>
  listSkills(slug: string): Promise<BotSkillFile[]>
  readSkill(slug: string, skillName: string): Promise<BotSkillFile | null>
  writeSkill(slug: string, skillName: string, content: string): Promise<BotSkillFile>
  deleteSkill(slug: string, skillName: string): Promise<boolean>
  deleteBotDir(slug: string): Promise<void>
  clearAllBots(): Promise<void>
}
```

## Implementation

| Path                                  | Role                                                               |
| ------------------------------------- | ------------------------------------------------------------------ |
| `libs/diffagent-bot/src/index.ts`     | Public re-exports for `BotDiskStore`, templates, errors, and types |
| `libs/diffagent-bot/src/store.ts`     | Disk store for `SOUL.md` directives and `skills/{name}/SKILL.md`   |
| `libs/diffagent-bot/src/templates.ts` | Safe slug regex and starter `SOUL.md` template builder             |
| `libs/diffagent-bot/src/errors.ts`    | `DiffagentBotError` domain exception and error codes               |

## References

- [System architecture](../index.md).
- [diffagent-db module architecture](../diffagent-db/index.md).
- [diffagent-api module architecture](../diffagent-api/index.md).
