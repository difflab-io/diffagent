import { access, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { hasNoAnsiEscapes } from '../common/pretty-log'
import { expect, launchDesktopSession, test, type DesktopSession } from './fixtures'

test.describe.serial(
  'Given the user opens bot settings',
  { tag: ['@desktop', '@settings'] },
  () => {
    let session: DesktopSession

    test.beforeAll(async ({ browser }, testInfo) => {
      session = await launchDesktopSession(browser, testInfo, {
        suite: 'bot-settings',
        fixture: 'seeded',
      })
      await session.page.getByTestId('top-bar-settings').click()
      await expect(session.page.getByTestId('bot-settings-drawer')).toBeVisible()
    })

    test.afterAll(async () => {
      await session?.close()
    })

    test.describe('When the settings sidebar opens', () => {
      test('sits underneath the top header with General and Connections tabs', async () => {
        // Arrange
        const { page, desktop } = session

        // Act
        const topBarBox = await page.locator('[data-slot="navbar"]').boundingBox()
        const drawerBox = await page.getByTestId('bot-settings-drawer').boundingBox()
        await desktop.saveScreenshot('01-settings-general-before')

        // Assert
        expect(topBarBox).not.toBeNull()
        expect(drawerBox).not.toBeNull()
        expect(drawerBox!.y).toBeGreaterThanOrEqual(topBarBox!.y + topBarBox!.height - 1)
        await expect(page.getByTestId('settings-tab-general')).toHaveAttribute(
          'aria-selected',
          'true',
        )
        await expect(page.getByTestId('settings-tab-connections')).toBeVisible()
      })
    })

    test.describe('When the user updates the bot name, model, and directive', () => {
      const updatedSoul =
        '# Support Lead\n\n- Escalate P0 desktop regressions immediately.\n- Cite exact CLI commands.'

      test('saves changes to disk and preserves them after reopening the app', async () => {
        // Arrange
        const { page, desktop } = session
        const soulPath = join(desktop.home, 'agents', 'support-triage', 'SOUL.md')
        const beforeBot = await (await fetch(`${desktop.apiUrl}/bots/support-triage`)).json()
        await desktop.savePayload('01-bot-before', beforeBot)

        // Act
        await page.getByTestId('settings-bot-name').fill('Support Lead')
        await page.getByTestId('settings-bot-model').click()
        await page.getByTestId('settings-model-option-google/gemini-2.0-flash-001').click()
        await page.getByTestId('settings-soul-editor').fill(updatedSoul)
        await page.getByTestId('settings-save-general').click()

        await expect(page.getByTestId('settings-general-saved')).toBeVisible()
        await desktop.saveScreenshot('02-settings-general-after')

        await page.reload()
        await expect(page.locator('[data-app-ready="true"]')).toBeVisible()
        await page.getByTestId('top-bar-settings').click()
        await expect(page.getByTestId('bot-settings-drawer')).toBeVisible()

        // Assert
        await expect(page.getByTestId('rail-bot-support-triage')).toHaveAttribute(
          'aria-label',
          'Support Lead',
        )
        await expect(page.getByTestId('settings-bot-name')).toHaveValue('Support Lead')
        await expect(page.getByTestId('settings-bot-model')).toHaveAttribute(
          'data-model-value',
          'google/gemini-2.0-flash-001',
        )
        await expect(page.getByTestId('settings-soul-editor')).toHaveValue(`${updatedSoul}\n`)

        const diskSoul = await readFile(soulPath, 'utf8')
        expect(diskSoul.trim()).toBe(updatedSoul)

        const afterBot = await (await fetch(`${desktop.apiUrl}/bots/support-triage`)).json()
        await desktop.savePayload('02-bot-after', afterBot)
        const prettyLog = await desktop.writePrettyLog()
        expect(prettyLog).toContain('path=/api/bots/support-triage')
        expect(hasNoAnsiEscapes(prettyLog)).toBe(true)
      })
    })

    test.describe('When the user adds and deletes a bot skill', () => {
      test('writes the skill file to disk and removes it on delete', async () => {
        // Arrange
        const { page, desktop } = session
        await desktop.saveAgentsTree('01-agents-before-skills', 'agents before skills')
        const skillPath = join(
          desktop.home,
          'agents',
          'support-triage',
          'skills',
          'triage-checklist',
          'SKILL.md',
        )
        const skillBody = '# Triage Checklist\n\n1. Check logs.\n2. Confirm DIFFAGENT_HOME.'

        // Act (add skill)
        await page.getByTestId('skill-add-button').click()
        await page.getByTestId('skill-name-input').fill('triage-checklist')
        await page.getByTestId('skill-content-input').fill(skillBody)
        await page.getByTestId('skill-save-button').click()

        // Assert (persisted on disk)
        await expect(page.getByTestId('skill-item-triage-checklist')).toBeVisible()
        await desktop.saveAgentsTree('02-agents-after-skill-add', 'agents after skill add')
        expect((await readFile(skillPath, 'utf8')).trim()).toBe(skillBody)

        // Act (reopen + delete skill)
        await page.reload()
        await expect(page.locator('[data-app-ready="true"]')).toBeVisible()
        await page.getByTestId('top-bar-settings').click()
        await expect(page.getByTestId('skill-item-triage-checklist')).toBeVisible()
        await page.getByTestId('skill-delete-triage-checklist').click()

        // Assert (removed from UI and disk)
        await expect(page.getByTestId('skill-item-triage-checklist')).toHaveCount(0)
        await desktop.saveAgentsTree('03-agents-after-skill-delete', 'agents after skill delete')
        await expect(access(skillPath)).rejects.toThrow()
      })
    })

    test.describe('When the user switches to Connections and toggles a connector', () => {
      test('saves connector availability across reload without permission matrices', async () => {
        // Arrange
        const { page, desktop } = session
        await page.getByTestId('settings-tab-connections').click()
        await expect(page.getByTestId('settings-connections-panel')).toBeVisible()
        await expect(page.locator('[data-testid^="tool-policy-"]')).toHaveCount(0)

        // Act
        await page.getByTestId('connection-toggle-linear').click()
        await expect(page.getByTestId('connection-toggle-linear')).toHaveAttribute(
          'data-state',
          'unchecked',
        )
        await expect(page.getByTestId('settings-connections-saved')).toBeVisible()
        await desktop.saveScreenshot('03-settings-connections-after')

        await page.reload()
        await expect(page.locator('[data-app-ready="true"]')).toBeVisible()
        await page.getByTestId('top-bar-settings').click()
        await page.getByTestId('settings-tab-connections').click()

        // Assert
        await expect(page.getByTestId('connection-toggle-linear')).toHaveAttribute(
          'data-state',
          'unchecked',
        )
        const afterBot = await (await fetch(`${desktop.apiUrl}/bots/support-triage`)).json()
        await desktop.savePayload('03-bot-connections-after', afterBot)
      })
    })
  },
)
