# diffagent-gateway module architecture

## Overview

`libs/diffagent-gateway` isolates all live LLM streaming behind the `AgentGateway` contract using `@mariozechner/pi-ai` and OpenRouter (`OPENROUTER_API_KEY`). Replacing Pi SDK + OpenRouter with a full multi-step local or cloud agent runtime changes only this library without touching Hono routes or SvelteKit chat views.

## Usage

- Set `OPENROUTER_API_KEY` in the environment to stream live turns against OpenRouter (`deepseek/deepseek-chat-v3-0324` by default, overridable via `DIFFAGENT_DEFAULT_MODEL`).
- Inject `createOpenRouterGateway()` into `libs/diffagent-api` (`createApiApp({ gateway })`).
- Pass a bot's `SOUL.md`, disk `skills/{skillName}/SKILL.md` records, and recent message history into `gateway.streamTurn(input, signal)`.

## Design

### Components and Responsibilities

```mermaid
flowchart LR
    subgraph Clients["Module clients"]
        API["libs/diffagent-api (ChatService)"]
    end
    subgraph Module["libs/diffagent-gateway"]
        IFACE["types.ts\nAgentGateway + GatewayStreamEvent"]
        OR["openrouter.ts\nPiOpenRouterGateway + buildSystemPrompt"]
        OR --> IFACE
    end
    subgraph Deps["Callees and core deps"]
        PI["@mariozechner/pi-ai"]
        OPENROUTER["OpenRouter API"]
        LOGTAPE["@logtape/logtape"]
    end
    API --> IFACE
    API --> OR
    OR --> PI
    PI --> OPENROUTER
    OR --> LOGTAPE
```

- `buildSystemPrompt(soul, skills)` combines the bot's local `SOUL.md` with installed `skills/*/SKILL.md` entries before sending the prompt to Pi SDK.
- If `OPENROUTER_API_KEY` is unset, `PiOpenRouterGateway` emits one structured `turn_error` (`code: 'provider_unconfigured'`) and returns cleanly without throwing.
- Token counts (`input`, `output`, `cacheRead`) and USD cost are normalized into Difflab-aligned `ModelUsageTotals` (`tokensInput`, `tokensOutput`, `tokensCached`, `costUsdMicros`).
- Logging uses a zero-config `@logtape/logtape` category logger (`['diffagent', 'gateway']`) so the host server configures sinks once.

### Interfaces and Contracts

```ts
export interface AgentGateway {
  streamTurn(input: GatewayTurnInput, signal?: AbortSignal): AsyncIterable<GatewayStreamEvent>
}

export function buildSystemPrompt(soul: string, skills: readonly BotSkillRecord[]): string
export function createOpenRouterGateway(options?: PiOpenRouterGatewayOptions): AgentGateway
```

## Implementation

| Path                                         | Role                                                                    |
| -------------------------------------------- | ----------------------------------------------------------------------- |
| `libs/diffagent-gateway/src/types.ts`        | `AgentGateway`, `GatewayTurnInput`, and `GatewayStreamEvent` contracts  |
| `libs/diffagent-gateway/src/openrouter.ts`   | `PiOpenRouterGateway`, OpenRouter model resolution, and prompt assembly |
| `libs/diffagent-gateway/src/gateway.spec.ts` | Missing-key and live OpenRouter streaming tests                         |

## References

- [System architecture](../index.md).
- [diffagent-api module architecture](../diffagent-api/index.md).
- [Environment variables](../../environment.md).
