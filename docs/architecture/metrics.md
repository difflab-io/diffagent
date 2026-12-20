# Diffagent metrics architecture

## Overview

Diffagent adopts a Difflab-aligned metrics contract (`GET /api/metrics`) so local and remote declarative bot runs aggregate into the same counter, bucket, model-usage, and CSV shapes used across Difflab analytics. Every completed, failed, or cancelled turn records into `DiffagentDbClient.recordRun`, and `StatsView.svelte` queries scoped rollups by bot, channel, model, and granularity (`day`, `week`, `month`, `year`).

## Usage

- Query JSON rollups via `GET /api/metrics?botId=support-triage&granularity=week&channel=slack&model=deepseek/deepseek-chat-v3-0324`.
- Export RFC 4180 CSV bucket rows via `GET /api/metrics?botId=support-triage&granularity=month&format=csv`.

## Design

### Components and Responsibilities

```mermaid
flowchart LR
    subgraph Clients["Module clients"]
        STATS["apps/diffagent-web (StatsView.svelte)"]
        CSV["CSV download clients"]
    end
    subgraph Module["Metrics pipeline"]
        ROUTE["libs/diffagent-api/src/routes/observability.ts\nGET /api/metrics"]
        SVC["libs/diffagent-api/src/services/observability.ts\nObservabilityService + formatMetricsCsv"]
        ROUTE --> SVC
    end
    subgraph Deps["Callees and core deps"]
        DB["libs/diffagent-db\nmetricsCountersSchema, modelUsageSchema, queryMetrics"]
    end
    STATS -->|"format=json"| ROUTE
    CSV -->|"format=csv"| ROUTE
    SVC --> DB
```

- Counters store exact integer micro-dollars (`costUsdMicros`) and separate `tokensInput`, `tokensOutput`, and `tokensCached` totals to avoid floating-point drift.
- Extended agent-specific metrics (`sessions`, `p50DurationMs`, `p95DurationMs`, `approvals`) live under `counters.custom` so the core `metricsCountersSchema` stays aligned with Difflab.
- CSV responses set `content-type: text/csv; charset=utf-8` and `content-disposition: attachment; filename="diffagent-metrics-<granularity>.csv"`.

### Interfaces and Contracts

```ts
export type MetricsGranularity = 'day' | 'week' | 'month' | 'year'

export interface MetricsCounters {
  runs: number
  succeeded: number
  failed: number
  cancelled: number
  durationMs: number
  tokensInput: number
  tokensOutput: number
  tokensCached: number
  costUsdMicros: number
  custom: Record<string, number>
}
```

## Implementation

| Path                                                     | Role                                                      |
| -------------------------------------------------------- | --------------------------------------------------------- |
| `libs/diffagent-db/src/schemas.ts`                       | Difflab-aligned Zod schemas for counters, buckets, usage  |
| `libs/diffagent-db/src/mock-client.ts`                   | Scoped rollup aggregation and percentile computation      |
| `libs/diffagent-api/src/routes/observability.ts`         | `GET /api/metrics` and `/api/bots/:botId/sessions` routes |
| `libs/diffagent-api/src/services/observability.ts`       | Domain query service and RFC 4180 CSV formatter           |
| `apps/diffagent-web/src/lib/components/StatsView.svelte` | KPI cards, Helical charts, breakdowns, and CSV export     |

## References

- [System architecture](index.md).
- [diffagent-db module architecture](diffagent-db/index.md).
- [diffagent-api module architecture](diffagent-api/index.md).
