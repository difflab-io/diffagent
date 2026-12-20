import type {
  DiffagentDbClient,
  MetricsQuery,
  MetricsResponseDto,
  SessionDetail,
  SessionFilter,
  SessionSummary,
} from 'diffagent-db'
import { createLibLogger, type Logger } from 'tsutils/server/logging'
import { ApiHttpError } from '../error.js'
import type { BotDiskStore } from 'diffagent-bot'

// Constants -------------------------------------------------------------------
const METRICS_CSV_HEADER = [
  'bucket_start',
  'runs',
  'succeeded',
  'failed',
  'cancelled',
  'duration_ms',
  'tokens_input',
  'tokens_output',
  'tokens_cached',
  'cost_usd_micros',
].join(',')

// Helpers ---------------------------------------------------------------------
function csvCell(value: string | number): string {
  const raw = String(value)
  if (raw.includes(',') || raw.includes('"') || raw.includes('\n')) {
    return `"${raw.replaceAll('"', '""')}"`
  }
  return raw
}

/**
 * Format a Difflab-aligned `MetricsResponseDto` into RFC 4180 CSV bucket rows.
 *
 * @param metrics - Scoped metrics response returned by `DiffagentDbClient.queryMetrics`.
 * @returns UTF-8 CSV document with header and bucket rows.
 */
export function formatMetricsCsv(metrics: MetricsResponseDto): string {
  const rows = metrics.buckets.map((bucket) =>
    [
      csvCell(bucket.bucketStart),
      bucket.counters.runs,
      bucket.counters.succeeded,
      bucket.counters.failed,
      bucket.counters.cancelled,
      bucket.counters.durationMs,
      bucket.counters.tokensInput,
      bucket.counters.tokensOutput,
      bucket.counters.tokensCached,
      bucket.counters.costUsdMicros,
    ].join(','),
  )
  return `${[METRICS_CSV_HEADER, ...rows].join('\n')}\n`
}

// API -------------------------------------------------------------------------
/**
 * Domain service serving multi-channel bot sessions and Difflab-aligned metrics rollups.
 */
export class ObservabilityService {
  private readonly db: DiffagentDbClient
  private readonly botStore: BotDiskStore
  private readonly logger: Logger

  /**
   * Construct an observability service over persistence and bot slug validation.
   *
   * @param db - Persistence boundary (`DiffagentDbClient`).
   * @param botStore - Bot disk store used to validate safe bot slugs.
   * @param logger - Optional category logger.
   */
  constructor(
    db: DiffagentDbClient,
    botStore: BotDiskStore,
    logger: Logger = createLibLogger(['api', 'observability']),
  ) {
    this.db = db
    this.botStore = botStore
    this.logger = logger
  }

  /** List multi-channel sessions for one bot, throwing `404` when the bot does not exist. */
  async listSessions(botId: string, filter?: SessionFilter): Promise<SessionSummary[]> {
    this.botStore.resolveBotDir(botId)
    const bot = await this.db.getBot(botId)
    if (!bot) {
      throw new ApiHttpError(404, 'not_found', `Bot "${botId}" not found`)
    }
    const sessions = await this.db.listSessions(botId, filter)
    this.logger.debug('observability.sessions.listed {botId} {count}', {
      botId,
      count: sessions.length,
    })
    return sessions
  }

  /** Fetch one session detail and full transcript, throwing `404` when missing. */
  async getSessionOrThrow(botId: string, sessionId: string): Promise<SessionDetail> {
    this.botStore.resolveBotDir(botId)
    const session = await this.db.getSession(botId, sessionId)
    if (!session) {
      throw new ApiHttpError(
        404,
        'not_found',
        `Session "${sessionId}" not found for bot "${botId}"`,
      )
    }
    return session
  }

  /** Query Difflab-aligned metrics counters, buckets, channel breakdowns, and model usage. */
  async queryMetrics(query: MetricsQuery): Promise<MetricsResponseDto> {
    if (query.botId) {
      this.botStore.resolveBotDir(query.botId)
    }
    const metrics = await this.db.queryMetrics(query)
    this.logger.debug('observability.metrics.queried {granularity} {runs}', {
      granularity: metrics.granularity,
      runs: metrics.totals.runs,
    })
    return metrics
  }
}
