import { readFile, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { hasNoAnsiEscapes } from '../common/pretty-log'
import { test, expect } from './fixtures'

test.describe(
  'given an empty mocked database and isolated DIFFAGENT_HOME',
  { tag: ['@desktop', '@bots'] },
  () => {
    test.beforeEach(async ({ page, desktop }) => {
      await desktop.resetApi('empty')
      await page.reload()
      await expect(page.locator('[data-app-ready="true"]')).toBeVisible()
    })

    test('when loading home, then the first-run empty state renders', async ({ page, desktop }) => {
      // Arrange
      const emptyState = page.locator('[data-slot="empty-state"]')

      // Act
      await desktop.saveScreenshot('01-empty-state')

      // Assert
      await expect(emptyState).toBeVisible()
      await expect(emptyState).toContainText('Create your first bot')
      await expect(page.getByTestId('empty-create-bot')).toBeVisible()
      await expect(page.getByTestId('top-tab-chat')).toHaveCount(0)
    })

    test.describe('when creating a bot from +', () => {
      test('then the bot appears in the rail, opens its persistent chat, and scaffolds SOUL.md and skills/ on disk', async ({
        page,
        desktop,
      }) => {
        // Arrange
        await desktop.saveAgentsTree('01-before-agents-tree', 'Before creating bot from UI')
        const beforeRes = await fetch(`${desktop.apiUrl}/bots`)
        await desktop.savePayload('01-before-bots', await beforeRes.json())

        // Act
        await page.getByTestId('rail-create-bot').click()
        const dialog = page.getByTestId('create-bot-dialog')
        await expect(dialog).toBeVisible()
        await page.getByTestId('create-bot-name-input').fill('Incident Helper')
        await page.getByTestId('create-bot-shape-hex').click()
        await page.getByTestId('create-bot-color-emerald').click()
        await desktop.saveScreenshot('02-create-bot-dialog')

        await page.getByTestId('create-bot-submit').click()
        await expect(dialog).toHaveCount(0)
        await expect(page.getByTestId('rail-bot-incident-helper')).toBeVisible()
        await desktop.saveScreenshot('03-bot-created-chat')

        const afterRes = await fetch(`${desktop.apiUrl}/bots`)
        const afterPayload = (await afterRes.json()) as { bots: Array<{ slug: string }> }
        await desktop.savePayload('02-after-bots', afterPayload)
        await desktop.saveAgentsTree('02-after-agents-tree', 'After creating Incident Helper bot')

        const soulPath = join(desktop.home, 'agents', 'incident-helper', 'SOUL.md')
        const skillsDir = join(desktop.home, 'agents', 'incident-helper', 'skills')
        const [soulText, skillsInfo, prettyLog] = await Promise.all([
          readFile(soulPath, 'utf8'),
          stat(skillsDir),
          readFile(desktop.apiPrettyLogPath, 'utf8'),
        ])

        // Assert
        await expect(page.getByTestId('top-bar-title')).toHaveText('Incident Helper')
        await expect(page.getByTestId('top-tab-chat')).toHaveAttribute('aria-selected', 'true')
        await expect(page.getByTestId('bot-chat-pane')).toContainText('Incident Helper')
        expect(afterPayload.bots.map((bot) => bot.slug)).toEqual(['incident-helper'])
        expect(soulText).toContain('# Incident Helper')
        expect(skillsInfo.isDirectory()).toBe(true)
        expect(prettyLog).toContain('method=POST path=/api/bots')
        expect(hasNoAnsiEscapes(prettyLog)).toBe(true)
      })
    })
  },
)

test.describe('given seeded bots in the avatar rail', { tag: ['@desktop', '@bots'] }, () => {
  test('when clicking another bot avatar, then the active top bar and workspace switch cleanly', async ({
    page,
    desktop,
  }) => {
    // Arrange
    await expect(page.getByTestId('top-bar-title')).toHaveText('Support Triage')

    // Act
    await page.getByTestId('rail-bot-pr-curator').click()
    await desktop.saveScreenshot('04-switched-bot')

    // Assert
    await expect(page.getByTestId('top-bar-title')).toHaveText('PR Curator')
    await expect(page.getByTestId('rail-bot-pr-curator')).toHaveAttribute('data-active', 'true')
    await expect(page.getByTestId('bot-chat-pane')).toContainText('PR Curator')
  })
})
