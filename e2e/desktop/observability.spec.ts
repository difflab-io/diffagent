import { hasNoAnsiEscapes } from '../common/pretty-log'
import { expect, launchDesktopSession, test, type DesktopSession } from './fixtures'

test.describe.serial(
  'Given a bot has activity across multiple channels',
  { tag: ['@desktop', '@observability'] },
  () => {
    let session: DesktopSession

    test.beforeAll(async ({ browser }, testInfo) => {
      session = await launchDesktopSession(browser, testInfo, {
        suite: 'sessions-and-stats',
        fixture: 'seeded',
      })
    })

    test.afterAll(async () => {
      await session?.close()
    })

    test.describe('When the user opens the Sessions tab', () => {
      test('filters sessions by channel and displays the full transcript without a Traces link', async () => {
        // Arrange
        const { page, desktop } = session
        await page.getByRole('tab', { name: 'Sessions' }).click()
        await expect(page.getByTestId('sessions-view')).toBeVisible()
        const allRows = page.locator('[data-testid^="session-row-"]')
        await expect(allRows).toHaveCount(4)

        // Act
        await page.getByTestId('sessions-channel-slack').click()
        await expect(allRows).toHaveCount(1)
        await allRows.first().click()

        // Assert
        await expect(page.getByTestId('session-detail-header')).toContainText(/slack/i)
        await expect(
          page.getByTestId('session-transcript-messages').locator('[data-slot="chat-message"]'),
        ).toHaveCount(2)
        await expect(page.getByRole('link', { name: /trace/i })).toHaveCount(0)
        await desktop.saveScreenshot('01-sessions-filtered-transcript')
      })

      test('searches across all channels by query text', async () => {
        // Arrange
        const { page } = session
        const allRows = page.locator('[data-testid^="session-row-"]')

        // Act
        await page.getByTestId('sessions-channel-all').click()
        await expect(allRows).toHaveCount(4)
        await page.getByTestId('sessions-search').fill('Discord')

        // Assert
        await expect(allRows).toHaveCount(1)
      })
    })

    test.describe('When the user opens the Stats tab', () => {
      test('shows KPI cards, charts, channel and model breakdowns, and top tools', async () => {
        // Arrange
        const { page, desktop } = session

        // Act
        await page.getByRole('tab', { name: 'Stats' }).click()
        await expect(page.getByTestId('stats-view')).toBeVisible()
        await desktop.saveScreenshot('02-stats-week-overview')

        const initialMetrics = await (
          await fetch(`${desktop.apiUrl}/metrics?botId=support-triage&granularity=week`)
        ).json()
        await desktop.savePayload('01-metrics-week', initialMetrics)

        // Assert
        await expect(page.getByTestId('stats-kpi-grid')).toBeVisible()
        await expect(page.getByTestId('stats-runs-chart')).toBeVisible()
        await expect(page.getByTestId('stats-tokens-chart')).toBeVisible()
        await expect(page.getByTestId('stats-channel-breakdown')).toBeVisible()
        await expect(page.getByTestId('stats-model-usage')).toBeVisible()
        await expect(page.getByTestId('stats-top-tools')).toBeVisible()
      })

      test('updates metrics when changing granularity or channel and exports CSV', async () => {
        // Arrange
        const { page, desktop } = session

        // Act
        await page.getByTestId('stats-granularity-month').click()
        await page.getByTestId('stats-channel-select').click()
        await page.getByTestId('stats-channel-option-slack').click()
        await expect(page.getByTestId('stats-granularity-month')).toHaveAttribute(
          'data-state',
          'on',
        )
        await expect(page.getByTestId('kpi-runs')).toBeVisible()
        await desktop.saveScreenshot('03-stats-filtered-slack')

        const csvHref = await page.getByTestId('stats-export-csv').getAttribute('href')
        expect(csvHref).toBeTruthy()
        const csvResponse = await fetch(csvHref!)
        const csvText = await csvResponse.text()
        await desktop.savePayload('02-metrics-csv-meta', {
          status: csvResponse.status,
          contentType: csvResponse.headers.get('content-type'),
          contentDisposition: csvResponse.headers.get('content-disposition'),
          preview: csvText.split('\n').slice(0, 5),
        })

        // Assert
        expect(csvResponse.status).toBe(200)
        expect(csvResponse.headers.get('content-type')).toContain('text/csv')
        expect(csvResponse.headers.get('content-disposition')).toBe(
          'attachment; filename="diffagent-metrics-month.csv"',
        )
        expect(csvText).toContain(
          'bucket_start,runs,succeeded,failed,cancelled,duration_ms,tokens_input,tokens_output,tokens_cached,cost_usd_micros',
        )
        const prettyLog = await desktop.writePrettyLog()
        expect(prettyLog).toContain('path=/api/metrics')
        expect(hasNoAnsiEscapes(prettyLog)).toBe(true)
      })
    })
  },
)
