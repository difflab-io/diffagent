import { describe, expect, it } from 'bun:test'
import { MockDiffagentDbClient } from './mock-client.js'

describe('given a MockDiffagentDbClient with seeded runs', () => {
  describe('when querying Difflab-aligned metrics across granularities and filters', () => {
    it('then totals, buckets, modelUsage, and p50/p95 counters reflect the filtered scope', async () => {
      // Arrange
      const db = new MockDiffagentDbClient({ fixture: 'seeded' })

      // Act
      const allMetrics = await db.queryMetrics({
        botId: 'support-triage',
        granularity: 'day',
        format: 'json',
      })
      const slackMetrics = await db.queryMetrics({
        botId: 'support-triage',
        channel: 'slack',
        granularity: 'week',
        format: 'json',
      })

      // Assert
      expect(allMetrics.scope.botId).toBe('support-triage')
      expect(allMetrics.totals.runs).toBe(4)
      expect(allMetrics.totals.succeeded).toBe(3)
      expect(allMetrics.totals.failed).toBe(1)
      expect(allMetrics.totals.costUsdMicros).toBe(19400)
      expect(allMetrics.buckets.length).toBeGreaterThanOrEqual(4)
      expect(allMetrics.modelUsage.length).toBeGreaterThanOrEqual(2)
      expect(allMetrics.totals.custom.p50DurationMs).toBeGreaterThan(0)
      expect(slackMetrics.totals.runs).toBe(1)
      expect(slackMetrics.byChannel.map((entry) => entry.channel)).toEqual(['slack'])
    })

    it('then resetting to empty clears bots and runs while keeping connectors', async () => {
      // Arrange
      const db = new MockDiffagentDbClient({ fixture: 'seeded' })

      // Act
      await db.reset('empty')
      const [bots, connectors, metrics] = await Promise.all([
        db.listBots(),
        db.listConnectors(),
        db.queryMetrics({ granularity: 'week', format: 'json' }),
      ])

      // Assert
      expect(bots).toHaveLength(0)
      expect(connectors.length).toBeGreaterThan(0)
      expect(metrics.totals.runs).toBe(0)
    })
  })
})
