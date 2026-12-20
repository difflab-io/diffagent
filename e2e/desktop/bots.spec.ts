import { readFile, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { hasNoAnsiEscapes } from '../common/pretty-log'
import { expect, launchDesktopSession, test, type DesktopSession } from './fixtures'

test.describe.serial(
  'Given the application has never run on this system before',
  { tag: ['@desktop', '@bots'] },
  () => {
    let session: DesktopSession

    test.beforeAll(async ({ browser }, testInfo) => {
      session = await launchDesktopSession(browser, testInfo, {
        suite: 'first-run',
        fixture: 'empty',
      })
      await session.desktop.saveScreenshot('01-empty-state')
    })

    test.afterAll(async () => {
      await session?.close()
    })

    test.describe('When the user opens the app', () => {
      test('asks the user to create their first bot', async () => {
        // Arrange
        const emptyState = session.page.locator('[data-slot="empty-state"]')

        // Act & Assert
        await expect(emptyState).toBeVisible()
        await expect(emptyState).toContainText('Create your first bot')
        await expect(session.page.getByTestId('empty-create-bot')).toBeVisible()
      })

      test('hides workspace tabs until a bot exists', async () => {
        // Arrange & Act & Assert
        await expect(session.page.getByTestId('top-tab-chat')).toHaveCount(0)
      })
    })

    test.describe('When the user creates a bot', () => {
      let afterSlugs: string[] = []
      let soulText = ''
      let skillsIsDir = false
      let prettyLog = ''

      test.beforeAll(async () => {
        const { page, desktop } = session
        await desktop.saveAgentsTree('01-before-agents-tree', 'Before creating bot from UI')
        const beforeRes = await fetch(`${desktop.apiUrl}/bots`)
        await desktop.savePayload('01-before-bots', await beforeRes.json())

        await page.getByTestId('rail-create-bot').click()
        const dialog = page.getByTestId('create-bot-dialog')
        await expect(dialog).toBeVisible()
        await page.getByTestId('create-bot-name-input').fill('Incident Helper')
        await page.getByTestId('avatar-option-bot-03').click()
        await page.getByTestId('avatar-primary-swatch-emerald').click()
        await desktop.saveScreenshot('02-create-bot-dialog')

        await page.getByTestId('create-bot-submit').click()
        await expect(dialog).toHaveCount(0)
        await expect(page.getByTestId('rail-bot-incident-helper')).toBeVisible()
        await desktop.saveScreenshot('03-bot-created-chat')

        const afterRes = await fetch(`${desktop.apiUrl}/bots`)
        const afterPayload = (await afterRes.json()) as { bots: Array<{ slug: string }> }
        afterSlugs = afterPayload.bots.map((bot) => bot.slug)
        await desktop.savePayload('02-after-bots', afterPayload)
        await desktop.saveAgentsTree('02-after-agents-tree', 'After creating Incident Helper bot')

        const soulPath = join(desktop.home, 'agents', 'incident-helper', 'SOUL.md')
        const skillsDir = join(desktop.home, 'agents', 'incident-helper', 'skills')
        const [soul, skillsInfo, log] = await Promise.all([
          readFile(soulPath, 'utf8'),
          stat(skillsDir),
          desktop.writePrettyLog(),
        ])
        soulText = soul
        skillsIsDir = skillsInfo.isDirectory()
        prettyLog = log
      })

      test('adds the bot to the dock and opens its chat', async () => {
        // Arrange & Act (completed in beforeAll)
        // Assert
        await expect(session.page.getByTestId('rail-bot-incident-helper')).toHaveAttribute(
          'data-active',
          'true',
        )
        await expect(session.page.getByTestId('top-tab-chat')).toHaveAttribute(
          'aria-selected',
          'true',
        )
        await expect(session.page.getByTestId('bot-chat-pane')).toContainText('Incident Helper')
        expect(afterSlugs).toEqual(['incident-helper'])
      })

      test('creates the bot directive and skills folder on disk', async () => {
        // Arrange & Act (completed in beforeAll)
        // Assert
        expect(soulText).toContain('# Incident Helper')
        expect(skillsIsDir).toBe(true)
        expect(prettyLog).toContain('method=POST path=/api/bots')
        expect(hasNoAnsiEscapes(prettyLog)).toBe(true)
      })
    })

    test.describe('When the user reopens the app', () => {
      test.beforeAll(async () => {
        await session.page.reload()
        await expect(session.page.locator('[data-app-ready="true"]')).toBeVisible()
      })

      test('keeps the newly created bot in the dock', async () => {
        // Arrange & Act (reopened in beforeAll)
        // Assert
        await expect(session.page.getByTestId('rail-bot-incident-helper')).toBeVisible()
        await expect(session.page.getByTestId('rail-bot-incident-helper')).toHaveAttribute(
          'data-active',
          'true',
        )
      })
    })
  },
)

test.describe.serial(
  'Given the application already has bots configured',
  { tag: ['@desktop', '@bots'] },
  () => {
    let session: DesktopSession

    test.beforeAll(async ({ browser }, testInfo) => {
      session = await launchDesktopSession(browser, testInfo, {
        suite: 'configured-bots',
        fixture: 'seeded',
      })
    })

    test.afterAll(async () => {
      await session?.close()
    })

    test.describe('When the user opens the app', () => {
      test('restores saved bots with the first bot selected', async () => {
        // Arrange & Act & Assert
        await expect(session.page.getByTestId('rail-bot-support-triage')).toHaveAttribute(
          'data-active',
          'true',
        )
        await expect(session.page.getByTestId('rail-bot-pr-curator')).toBeVisible()
      })
    })

    test.describe('When the user selects another bot from the dock', () => {
      test('switches the active workspace to that bot', async () => {
        // Arrange
        const { page, desktop } = session

        // Act
        await page.getByTestId('rail-bot-pr-curator').click()
        await desktop.saveScreenshot('04-switched-bot')

        // Assert
        await expect(page.getByTestId('rail-bot-pr-curator')).toHaveAttribute('data-active', 'true')
        await expect(page.getByTestId('bot-chat-pane')).toContainText('PR Curator')
      })
    })
  },
)
