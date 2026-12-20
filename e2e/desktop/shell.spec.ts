import { readFile } from 'node:fs/promises'
import { hasNoAnsiEscapes } from '../common/pretty-log'
import { expect, launchDesktopSession, test, type DesktopSession } from './fixtures'

test.describe.serial(
  'Given the application already has bots configured',
  { tag: ['@desktop', '@shell'] },
  () => {
    let session: DesktopSession

    test.beforeAll(async ({ browser }, testInfo) => {
      session = await launchDesktopSession(browser, testInfo, {
        suite: 'configured-shell',
        fixture: 'seeded',
      })
      await session.desktop.saveScreenshot('04-shell-seeded')
    })

    test.afterAll(async () => {
      await session?.close()
    })

    test.describe('When the user opens the app', () => {
      test('shows saved bots and unread counts in the dock', { tag: '@smoke' }, async () => {
        // Arrange
        const dock = session.page.locator('[data-slot="bot-dock"]')

        // Act & Assert
        await expect(dock).toBeVisible()
        await expect(dock.getByTestId('rail-bot-support-triage')).toBeVisible()
        await expect(dock.getByTestId('rail-bot-pr-curator')).toBeVisible()
        await expect(dock.getByTestId('rail-unread-pr-curator')).toHaveText('1')
        await expect(dock.getByTestId('rail-create-bot')).toBeVisible()
        await expect(dock.getByTestId('rail-connectors')).toBeVisible()
        await expect(dock.getByTestId('rail-user-menu')).toBeVisible()
      })

      test(
        'renders Chat, Stats, and Sessions tabs without a Traces tab or status footer',
        { tag: '@smoke' },
        async () => {
          // Arrange
          const navbar = session.page.locator('[data-slot="navbar"]')

          // Act & Assert
          await expect(navbar.getByTestId('diffagent-logo')).toHaveAttribute('data-mascot', 'diffy')
          await expect(navbar.getByTestId('top-bar-title')).toHaveCount(0)
          await expect(navbar.getByTestId('top-tab-chat')).toHaveAttribute('aria-selected', 'true')
          await expect(navbar.getByTestId('top-tab-stats')).toBeVisible()
          await expect(navbar.getByTestId('top-tab-sessions')).toBeVisible()
          await expect(navbar.getByRole('tab', { name: 'Traces' })).toHaveCount(0)
          await expect(session.page.locator('.document-status')).toHaveCount(0)
        },
      )

      test('completes startup handshake with the desktop host', { tag: '@smoke' }, async () => {
        // Arrange
        const shell = session.page.locator('[data-app-ready="true"]')

        // Act
        await expect.poll(() => readFile(session.desktop.ipcLogPath, 'utf8')).toContain('app-ready')
        const ipcLog = await readFile(session.desktop.ipcLogPath, 'utf8')

        // Assert
        await expect(shell).toHaveAttribute('data-app-version', 'diffagent-desktop v0.1.0')
        expect(ipcLog).toContain('"command":"app_info"')
        expect(ipcLog).toContain('"command":"app_frontend_ready"')
        expect(ipcLog).toContain(session.desktop.home)
      })
    })

    test.describe('When the user presses Space', () => {
      test(
        'opens the leader menu with bot and workspace shortcuts',
        { tag: '@smoke' },
        async () => {
          // Arrange
          const popup = session.page.locator('[data-which-key-root]')

          // Act
          await session.page.keyboard.press(' ')

          // Assert
          await expect(popup).toBeVisible()
          await expect(popup).toContainText('Bot Settings')
          await expect(popup).toContainText('New Bot')
        },
      )

      test(
        'toggles the embedded bot settings sidebar below the header',
        { tag: '@smoke' },
        async () => {
          // Arrange
          const { page } = session
          const settingsDrawer = page.getByTestId('bot-settings-drawer')
          const navbar = page.locator('[data-slot="navbar"]')

          // Act
          await page.keyboard.press('s')
          await expect(settingsDrawer).toBeVisible()
          const [navBox, drawerBox] = await Promise.all([
            navbar.boundingBox(),
            settingsDrawer.boundingBox(),
          ])
          await page.keyboard.press('Control+e')

          // Assert
          expect(drawerBox!.y).toBeGreaterThanOrEqual(navBox!.y + navBox!.height - 1)
          await expect(settingsDrawer).toHaveCount(0)
        },
      )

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

        // Act
        await page.keyboard.press('g')
        await page.keyboard.press('w')

        // Assert
        await expect(page.locator('[data-which-key-jump-overlay]')).toBeVisible()
        await page.keyboard.press('Escape')
      })
    })

    test.describe('When the user opens the command palette and command menu', () => {
      test('toggles bot settings from Mod+k', { tag: '@smoke' }, async () => {
        // Arrange
        const { page } = session
        const palette = page.getByTestId('command-palette')
        const paletteInput = page.getByTestId('command-palette-input')
        const settingsDrawer = page.getByTestId('bot-settings-drawer')
        const modShortcut = await page.evaluate(() =>
          /Mac|iPhone|iPad/.test(navigator.platform) ? 'Meta+k' : 'Control+k',
        )

        // Act
        await page.keyboard.press(modShortcut)
        await expect(palette).toBeVisible()
        await paletteInput.fill('Toggle Bot Settings')
        await page.keyboard.press('Enter')

        // Assert
        await expect(palette).toHaveCount(0)
        await expect(settingsDrawer).toBeVisible()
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
          const settingsDrawer = page.getByTestId('bot-settings-drawer')

          // Act
          await page.keyboard.press(':')
          await expect(palette).toBeVisible()
          await paletteInput.fill('Command Menu')
          await page.keyboard.press('Enter')
          await expect(palette).toHaveCount(0)

          await page.keyboard.press(':')
          await expect(menu).toBeVisible()
          await menuInput.fill('toggle-settings')
          await page.keyboard.press('Enter')
          await expect(menu).toHaveCount(0)
          await expect(settingsDrawer).toHaveCount(0)

          await page.reload()
          await expect(page.locator('[data-app-ready="true"]')).toBeVisible()
          await expect
            .poll(() =>
              page.evaluate(() => {
                const main = document.querySelector('[role="main"][aria-label="Main content"]')
                return Boolean(
                  main && document.activeElement && main.contains(document.activeElement),
                )
              }),
            )
            .toBe(true)
          await page.keyboard.press(':')

          // Assert
          await expect(menu).toBeVisible()
        },
      )
    })

    test.describe('When the app loads bot data from the local API', () => {
      test('records readable API logs without raw ANSI escapes', { tag: '@smoke' }, async () => {
        // Arrange
        await expect.poll(() => readFile(session.desktop.apiLogPath, 'utf8')).toContain('/api/bots')

        // Act
        const prettyLog = await session.desktop.writePrettyLog()

        // Assert
        expect(prettyLog).toContain('[diffagent.api]')
        expect(prettyLog).toContain('method=GET path=/api/bots')
        expect(hasNoAnsiEscapes(prettyLog)).toBe(true)
      })
    })
  },
)
