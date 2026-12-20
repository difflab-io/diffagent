import { readFile } from 'node:fs/promises'
import { hasNoAnsiEscapes } from '../common/pretty-log'
import { expect, launchDesktopSession, test, type DesktopSession } from './fixtures'

test.describe.serial(
  'Given the app has never been loaded before',
  { tag: ['@desktop', '@shell'] },
  () => {
    let session: DesktopSession

    test.beforeAll(async ({ browser }, testInfo) => {
      session = await launchDesktopSession(browser, testInfo, {
        suite: 'first-run',
        fixture: 'empty',
      })
      await session.desktop.saveScreenshot('01-shell-baseline')
    })

    test.afterAll(async () => {
      await session?.close()
    })

    test.describe('When the user opens the app', () => {
      test('shows an empty agent sidebar and welcome screen', { tag: '@smoke' }, async () => {
        // Arrange
        const { page } = session
        const sidebar = page.locator('#navigation-sidebar')
        const mainPane = page.getByRole('main', { name: 'Main content' })

        // Act & Assert
        await expect(sidebar).toBeVisible()
        await expect(sidebar).toContainText('No agents configured yet.')
        await expect(mainPane).toContainText('Diffagent')
        await expect(mainPane).toContainText('Press Space for leader bindings')
      })

      test(
        'displays the app version and default helix normal mode',
        { tag: '@smoke' },
        async () => {
          // Arrange
          const statusBar = session.page.locator('.document-status')
          const modeBadge = statusBar.getByTestId('which-key-mode-badge')

          // Act & Assert
          await expect(statusBar).toContainText('diffagent-desktop v0.1.0')
          await expect(modeBadge).toHaveText('helix · normal')
        },
      )

      test('completes startup handshake with the desktop host', { tag: '@smoke' }, async () => {
        // Arrange
        const { desktop } = session

        // Act
        await expect.poll(() => readFile(desktop.ipcLogPath, 'utf8')).toContain('app-ready')
        const ipcLog = await readFile(desktop.ipcLogPath, 'utf8')

        // Assert
        expect(ipcLog).toContain('"command":"app_info"')
        expect(ipcLog).toContain('"command":"app_frontend_ready"')
        expect(ipcLog).toContain(desktop.home)
      })
    })

    test.describe('When a bot and skill are created through the local API', () => {
      let healthStatus = 0
      let healthPayload: { status: string; homeDir: string }
      let openApiStatus = 0
      let openApiTitle = ''
      let beforeBotCount = -1
      let createStatus = 0
      let skillStatus = 0
      let afterBotSlugs: string[] = []
      let prettyLog = ''

      test.beforeAll(async () => {
        const { desktop } = session
        await desktop.saveAgentsTree('01-before-agents-tree', 'Before creating bot')
        const beforeBotsRes = await fetch(`${desktop.apiUrl}/bots`)
        const beforeBots = (await beforeBotsRes.json()) as { bots: unknown[] }
        beforeBotCount = beforeBots.bots.length
        await desktop.savePayload('01-before-bots', beforeBots)

        const healthRes = await fetch(`${desktop.apiUrl}/health`)
        healthStatus = healthRes.status
        healthPayload = (await healthRes.json()) as { status: string; homeDir: string }

        const openApiRes = await fetch(`${desktop.apiUrl}/openapi`)
        openApiStatus = openApiRes.status
        const openApi = (await openApiRes.json()) as { info: { title: string } }
        openApiTitle = openApi.info.title

        const createRes = await fetch(`${desktop.apiUrl}/bots`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ name: 'Release Captain' }),
        })
        createStatus = createRes.status
        const created = (await createRes.json()) as { bot: { slug: string } }

        const skillRes = await fetch(
          `${desktop.apiUrl}/bots/${created.bot.slug}/skills/release-check`,
          {
            method: 'PUT',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ content: '# Release Check\n\nVerify changelog and build.' }),
          },
        )
        skillStatus = skillRes.status

        const afterBotsRes = await fetch(`${desktop.apiUrl}/bots`)
        const afterBots = (await afterBotsRes.json()) as { bots: Array<{ slug: string }> }
        afterBotSlugs = afterBots.bots.map((bot) => bot.slug)
        await desktop.savePayload('02-after-bots', afterBots)
        await desktop.saveAgentsTree('02-after-agents-tree', 'After creating bot and skill')

        await expect.poll(() => readFile(desktop.apiLogPath, 'utf8')).toContain('/api/bots')
        prettyLog = await desktop.writePrettyLog()
      })

      test('reports healthy status and serves OpenAPI metadata', { tag: '@smoke' }, async () => {
        // Arrange & Act (completed in beforeAll)
        // Assert
        expect(healthStatus).toBe(200)
        expect(healthPayload.status).toBe('ok')
        expect(healthPayload.homeDir).toBe(session.desktop.home)
        expect(openApiStatus).toBe(200)
        expect(openApiTitle).toBe('Diffagent API')
      })

      test('scaffolds the bot directive and skill on disk', { tag: '@smoke' }, async () => {
        // Arrange & Act (completed in beforeAll)
        // Assert
        expect(beforeBotCount).toBe(0)
        expect(createStatus).toBe(201)
        expect(skillStatus).toBe(200)
        expect(afterBotSlugs).toEqual(['release-captain'])
      })

      test('emits readable API logs without raw ANSI escapes', { tag: '@smoke' }, async () => {
        // Arrange & Act (completed in beforeAll)
        // Assert
        expect(prettyLog).toContain('[diffagent.api]')
        expect(hasNoAnsiEscapes(prettyLog)).toBe(true)
      })
    })
  },
)

test.describe.serial(
  'Given the app has been loaded before',
  { tag: ['@desktop', '@shell'] },
  () => {
    let session: DesktopSession

    test.beforeAll(async ({ browser }, testInfo) => {
      session = await launchDesktopSession(browser, testInfo, {
        suite: 'keyboard-navigation',
        fixture: 'seeded',
      })
    })

    test.afterAll(async () => {
      await session?.close()
    })

    test.describe('When the user presses Space', () => {
      test('opens the leader menu with shell actions', { tag: '@smoke' }, async () => {
        // Arrange
        const { page } = session
        const popup = page.locator('[data-which-key-root]')

        // Act
        await page.keyboard.press(' ')

        // Assert
        await expect(popup).toBeVisible()
        await expect(popup).toContainText('Toggle Sidebar')
        await expect(popup).not.toContainText('Focus Pane 1')
        const itemKeys = await popup
          .locator('[data-testid="which-key-item"]')
          .evaluateAll((els) => els.map((el) => el.getAttribute('data-key')))
        expect(itemKeys).toEqual([':', '?', 'e', '/', 'j', 'w', 'v', 't', 'k'])
      })

      test('toggles the sidebar with e and Control+e', { tag: '@smoke' }, async () => {
        // Arrange
        const { page } = session
        const mainPane = page.getByRole('main', { name: 'Main content' })
        const initialX = (await mainPane.boundingBox())!.x
        expect(initialX).toBeGreaterThan(0)

        // Act
        await page.keyboard.press('e')
        await expect.poll(async () => (await mainPane.boundingBox())?.x).toBe(0)
        await page.keyboard.press('Control+e')

        // Assert
        await expect.poll(async () => (await mainPane.boundingBox())?.x).toBe(initialX)
      })

      test('switches between Vim and Helix keybinding presets', { tag: '@smoke' }, async () => {
        // Arrange
        const { page } = session
        const modeBadge = page.locator('.document-status').getByTestId('which-key-mode-badge')

        // Act
        await page.keyboard.press(' ')
        await page.keyboard.press('k')
        await page.keyboard.press('v')
        await expect(modeBadge).toHaveText('vim · normal')

        await page.keyboard.press(' ')
        await page.keyboard.press('k')
        await page.keyboard.press('h')

        // Assert
        await expect(modeBadge).toHaveText('helix · normal')
      })

      test('opens and closes the keybinding explorer', { tag: '@smoke' }, async () => {
        // Arrange
        const { page } = session
        const explorer = page.locator('[data-which-key-explorer]')

        // Act
        await page.keyboard.press(' ')
        await page.keyboard.press('?')
        await expect(explorer).toBeVisible()
        await page.keyboard.press('Escape')

        // Assert
        await expect(explorer).toHaveCount(0)
      })

      test('enters jump mode on gw', { tag: '@smoke' }, async () => {
        // Arrange
        const { page } = session
        const modeBadge = page.locator('.document-status').getByTestId('which-key-mode-badge')

        // Act
        await page.keyboard.press('g')
        await page.keyboard.press('w')

        // Assert
        await expect(modeBadge).toHaveText('helix · jump')
        await expect(page.locator('[data-which-key-jump-overlay]')).toBeVisible()
        await page.keyboard.press('Escape')
      })
    })

    test.describe('When the user opens the command palette and command menu', () => {
      test('executes Toggle Sidebar from Mod+k', { tag: '@smoke' }, async () => {
        // Arrange
        const { page } = session
        const palette = page.getByTestId('command-palette')
        const paletteInput = page.getByTestId('command-palette-input')
        const mainPane = page.getByRole('main', { name: 'Main content' })
        const modShortcut = await page.evaluate(() =>
          /Mac|iPhone|iPad/.test(navigator.platform) ? 'Meta+k' : 'Control+k',
        )

        // Act
        await page.keyboard.press(modShortcut)
        await expect(palette).toBeVisible()
        await paletteInput.fill('Toggle Sidebar')
        await page.keyboard.press('Enter')

        // Assert
        await expect(palette).toHaveCount(0)
        await expect.poll(async () => (await mainPane.boundingBox())?.x).toBe(0)
      })

      test(
        'switches to Command Menu style and remembers the preference after reopening',
        { tag: '@smoke' },
        async () => {
          // Arrange
          const { page } = session
          const palette = page.getByTestId('command-palette')
          const paletteInput = page.getByTestId('command-palette-input')
          const menu = page.getByTestId('command-menu')
          const menuInput = page.getByTestId('command-menu-input')
          const mainPane = page.getByRole('main', { name: 'Main content' })

          // Act
          await page.keyboard.press(':')
          await expect(palette).toBeVisible()
          await paletteInput.fill('Command Menu')
          await page.keyboard.press('Enter')
          await expect(palette).toHaveCount(0)

          await page.keyboard.press(':')
          await expect(menu).toBeVisible()
          await menuInput.fill('toggle-sidebar')
          await page.keyboard.press('Enter')
          await expect(menu).toHaveCount(0)
          await expect.poll(async () => (await mainPane.boundingBox())?.x).toBeGreaterThan(0)

          await page.reload()
          await expect(page.locator('.document-status')).toContainText('diffagent-desktop v0.1.0')
          await expect(mainPane).toBeFocused()
          await page.keyboard.press(':')

          // Assert
          await expect(menu).toBeVisible()
        },
      )
    })
  },
)
