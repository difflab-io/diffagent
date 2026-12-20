import { hasNoAnsiEscapes } from '../common/pretty-log'
import { expect, launchDesktopSession, test, type DesktopSession } from './fixtures'

const HAS_OPENROUTER_KEY = Boolean(process.env.OPENROUTER_API_KEY?.trim())

test.describe.serial('Given the user opens a bot chat', { tag: ['@desktop', '@chat'] }, () => {
  let session: DesktopSession

  test.beforeAll(async ({ browser }, testInfo) => {
    session = await launchDesktopSession(browser, testInfo, {
      suite: 'chat-workspace',
      fixture: 'seeded',
    })
  })

  test.afterAll(async () => {
    await session?.close()
  })

  test.describe('When the user types a multiline message', () => {
    test('expands the floating composer up to its maximum height without a bottom status strip', async () => {
      // Arrange
      const { page, desktop } = session
      const input = page.getByTestId('chat-composer-input')
      await expect(input).toBeVisible()
      const initialHeight = await input.evaluate((el) => el.getBoundingClientRect().height)

      // Act
      await input.fill(
        'Line 1: summarize deployment status\nLine 2: check latency\nLine 3: list errors\nLine 4: draft release notes\nLine 5: compare branches\nLine 6: check tests\nLine 7: review docs\nLine 8: check metrics\nLine 9: verify changelog\nLine 10: wrap up',
      )
      await desktop.saveScreenshot('04-floating-composer-expanded')
      const expandedHeight = await input.evaluate((el) => el.getBoundingClientRect().height)
      await input.fill('')

      // Assert
      expect(expandedHeight).toBeGreaterThan(initialHeight)
      expect(expandedHeight).toBeLessThanOrEqual(184)
      await expect(page.getByTestId('chat-active-model')).toHaveCount(0)
      await expect(page.locator('[data-slot="approval-card"]')).toHaveCount(0)
    })
  })

  test.describe('When the user sends a message', () => {
    const liveTest = HAS_OPENROUTER_KEY ? test : test.skip

    liveTest(
      'streams the reply with collapsible steps and token usage',
      { tag: '@smoke' },
      async () => {
        // Arrange
        const { page, desktop } = session
        await expect(page.getByTestId('chat-viewport')).toBeVisible()
        const beforeMessages = await (
          await fetch(`${desktop.apiUrl}/bots/support-triage/messages`)
        ).json()
        await desktop.savePayload('01-before-chat-messages', beforeMessages)

        // Act
        await page
          .getByTestId('chat-composer-input')
          .fill('Reply in one short sentence with inline code `diffagent status`.')
        await page.getByTestId('chat-send-button').click()

        await expect(page.locator('[data-slot="chat-message"][data-role="assistant"]')).toHaveCount(
          2,
          { timeout: 30000 },
        )
        await expect(page.locator('[data-slot="chat-message"][data-streaming="true"]')).toHaveCount(
          0,
          { timeout: 30000 },
        )

        const latestAssistant = page
          .locator('[data-slot="chat-message"][data-role="assistant"]')
          .last()
        await desktop.saveScreenshot('01-live-streamed-reply')

        const afterMessages = await (
          await fetch(`${desktop.apiUrl}/bots/support-triage/messages`)
        ).json()
        await desktop.savePayload('02-after-chat-messages', afterMessages)
        const prettyLog = await desktop.writePrettyLog()

        // Assert
        await expect(latestAssistant).toContainText(/\S+/)
        await expect(latestAssistant.getByRole('button', { name: /execution step/i })).toBeVisible()
        await expect(latestAssistant.locator('[data-testid^="msg-tokens-"]')).toBeVisible()
        await expect(page.locator('[data-slot="approval-card"]')).toHaveCount(0)
        expect(prettyLog).toContain('path=/api/bots/support-triage/chat/stream')
        expect(hasNoAnsiEscapes(prettyLog)).toBe(true)
      },
    )
  })

  test.describe('When the user scrolls up through earlier messages', () => {
    test('shows the scroll-to-bottom button and returns to the latest message on click', async () => {
      // Arrange
      const { page, desktop } = session
      for (let i = 1; i <= 8; i += 1) {
        const res = await fetch(`${desktop.apiUrl}/testing/bots/support-triage/incoming`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            content: `Historical update #${i}: checking latency percentiles and connector status across Desktop, Slack, and Discord.`,
            markUnread: false,
          }),
        })
        expect(res.status).toBe(201)
      }
      await page.reload()
      await expect(page.locator('[data-app-ready="true"]')).toBeVisible()
      const viewport = page.getByTestId('chat-viewport')
      await expect(page.locator('[data-slot="chat-message"]')).not.toHaveCount(0)

      // Act
      await viewport.evaluate((el) => {
        el.scrollTop = 0
        el.dispatchEvent(new Event('scroll'))
      })
      const scrollBtn = page.getByTestId('scroll-to-bottom-button')
      await expect(scrollBtn).toBeVisible()
      await desktop.saveScreenshot('02-scrolled-up-button')

      await scrollBtn.click()
      await expect(scrollBtn).toHaveCount(0)

      // Assert
      const remaining = await viewport.evaluate(
        (el) => el.scrollHeight - el.scrollTop - el.clientHeight,
      )
      expect(remaining).toBeLessThanOrEqual(48)
    })
  })

  test.describe('When the user opens a bot with unread replies', () => {
    test('shows a New messages divider and clears the unread badge', async () => {
      // Arrange
      const { page, desktop } = session
      const unreadBadge = page.getByTestId('rail-unread-pr-curator')
      await expect(unreadBadge).toHaveText('1')

      // Act
      await page.getByTestId('rail-bot-pr-curator').click()
      await expect(page.getByTestId('rail-bot-pr-curator')).toHaveAttribute('data-active', 'true')

      // Assert
      await expect(page.getByTestId('unread-divider')).toBeVisible()
      await expect(unreadBadge).toHaveCount(0)
      await desktop.saveScreenshot('03-unread-divider-and-cleared-badge')
      const prettyLog = await desktop.writePrettyLog()
      expect(prettyLog).toContain('path=/api/bots/pr-curator/read')
    })
  })
})
