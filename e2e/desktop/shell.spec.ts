import { readFile } from 'node:fs/promises'
import { hasNoAnsiEscapes } from '../common/pretty-log'
import { test, expect } from './fixtures'

test.describe(
  'given a mounted desktop shell over --ipc-bridge',
  { tag: ['@desktop', '@shell'] },
  () => {
    test(
      'startup should render the Helical layout, EmptyState, helix · normal mode badge, and app_info version and mark frontend ready',
      { tag: '@smoke' },
      async ({ page, desktop }) => {
        // Arrange
        const sidebar = page.locator('#navigation-sidebar')
        const mainPane = page.getByRole('main', { name: 'Main content' })
        const statusBar = page.locator('.document-status')
        const modeBadge = statusBar.getByTestId('which-key-mode-badge')

        // Act
        await expect.poll(() => readFile(desktop.ipcLogPath, 'utf8')).toContain('app-ready')
        const ipcLog = await readFile(desktop.ipcLogPath, 'utf8')

        // Assert
        await expect(sidebar).toBeVisible()
        await expect(sidebar).toContainText('No agents configured yet.')
        await expect(mainPane).toContainText('Diffagent')
        await expect(mainPane).toContainText('Press Space for leader bindings')
        await expect(statusBar).toContainText('diffagent-desktop v0.1.0')
        await expect(modeBadge).toHaveText('helix · normal')
        expect(ipcLog).toContain('"command":"app_info"')
        expect(ipcLog).toContain('"command":"app_frontend_ready"')
        expect(ipcLog).toContain(desktop.home)
      },
    )

    test(
      'WhichKey and hotkeys should open the Space leader menu without hardcoded pane slots, toggle the sidebar with Space e and Control+e, switch presets, and open Keybinding Explorer and Jump Mode',
      { tag: '@smoke' },
      async ({ page }) => {
        // Arrange
        const modeBadge = page.locator('.document-status').getByTestId('which-key-mode-badge')
        const popup = page.locator('[data-which-key-root]')
        const mainPane = page.getByRole('main', { name: 'Main content' })
        const before = await mainPane.boundingBox()
        expect(before!.x).toBeGreaterThan(0)

        // Act
        await page.keyboard.press(' ')
        await expect(popup).toBeVisible()
        await expect(popup).toContainText('Toggle Sidebar')
        await expect(popup).not.toContainText('Focus Pane 1')
        const itemKeys = await popup
          .locator('[data-testid="which-key-item"]')
          .evaluateAll((els) => els.map((el) => el.getAttribute('data-key')))
        expect(itemKeys).toEqual([':', '?', 'e', '/', 'j', 'w', 'v', 't', 'k'])

        await page.keyboard.press('e')
        await expect.poll(async () => (await mainPane.boundingBox())?.x).toBe(0)

        await page.keyboard.press('Control+e')
        await expect.poll(async () => (await mainPane.boundingBox())?.x).toBe(before!.x)

        await page.keyboard.press(' ')
        await page.keyboard.press('k')
        await page.keyboard.press('v')
        await expect(modeBadge).toHaveText('vim · normal')

        await page.keyboard.press(' ')
        await page.keyboard.press('k')
        await page.keyboard.press('h')
        await expect(modeBadge).toHaveText('helix · normal')

        await page.keyboard.press(' ')
        await page.keyboard.press('?')
        await expect(page.locator('[data-which-key-explorer]')).toBeVisible()
        await page.keyboard.press('Escape')
        await expect(page.locator('[data-which-key-explorer]')).toHaveCount(0)

        await page.keyboard.press('g')
        await page.keyboard.press('w')

        // Assert
        await expect(modeBadge).toHaveText('helix · jump')
        await expect(page.locator('[data-which-key-jump-overlay]')).toBeVisible()
      },
    )

    test(
      'CommandPalette and CommandMenu should open on : and Mod+k, execute commands, and switch between palette and menu styles',
      { tag: '@smoke' },
      async ({ page }) => {
        // Arrange
        const palette = page.getByTestId('command-palette')
        const paletteInput = page.getByTestId('command-palette-input')
        const menu = page.getByTestId('command-menu')
        const menuInput = page.getByTestId('command-menu-input')
        const mainPane = page.getByRole('main', { name: 'Main content' })
        const initialX = (await mainPane.boundingBox())!.x
        const modShortcut = await page.evaluate(() =>
          /Mac|iPhone|iPad/.test(navigator.platform) ? 'Meta+k' : 'Control+k',
        )

        // Act
        await page.keyboard.press(modShortcut)
        await expect(palette).toBeVisible()
        await paletteInput.fill('Toggle Sidebar')
        await page.keyboard.press('Enter')
        await expect(palette).toHaveCount(0)
        await expect.poll(async () => (await mainPane.boundingBox())?.x).toBe(0)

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
        await expect.poll(async () => (await mainPane.boundingBox())?.x).toBe(initialX)

        await page.reload()
        await expect(page.locator('.document-status')).toContainText('diffagent-desktop v0.1.0')
        await expect(mainPane).toBeFocused()
        await page.keyboard.press(':')

        // Assert
        await expect(menu).toBeVisible()
      },
    )

    test(
      'local Hono API should serve health and OpenAPI, scaffold SOUL.md and skills under isolated DIFFAGENT_HOME, and emit pretty logs without ANSI escapes',
      { tag: '@smoke' },
      async ({ desktop }) => {
        // Arrange
        await desktop.saveScreenshot('01-shell-baseline')
        await desktop.resetApi('empty')
        await desktop.saveAgentsTree('01-before-agents-tree', 'Before creating bot')
        const beforeBotsRes = await fetch(`${desktop.apiUrl}/bots`)
        const beforeBots = (await beforeBotsRes.json()) as { bots: unknown[] }
        await desktop.savePayload('01-before-bots', beforeBots)

        // Act
        const healthRes = await fetch(`${desktop.apiUrl}/health`)
        const health = (await healthRes.json()) as { status: string; homeDir: string }
        const openApiRes = await fetch(`${desktop.apiUrl}/openapi`)
        const openApi = (await openApiRes.json()) as { info: { title: string } }
        const createRes = await fetch(`${desktop.apiUrl}/bots`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ name: 'Release Captain' }),
        })
        const created = (await createRes.json()) as { bot: { slug: string } }
        const skillRes = await fetch(
          `${desktop.apiUrl}/bots/${created.bot.slug}/skills/release-check`,
          {
            method: 'PUT',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ content: '# Release Check\n\nVerify changelog and build.' }),
          },
        )
        const afterBotsRes = await fetch(`${desktop.apiUrl}/bots`)
        const afterBots = (await afterBotsRes.json()) as { bots: Array<{ slug: string }> }
        await desktop.savePayload('02-after-bots', afterBots)
        await desktop.saveAgentsTree('02-after-agents-tree', 'After creating bot and skill')

        await expect.poll(() => readFile(desktop.apiPrettyLogPath, 'utf8')).toContain('/api/bots')
        const prettyLog = await readFile(desktop.apiPrettyLogPath, 'utf8')

        // Assert
        expect(healthRes.status).toBe(200)
        expect(health.status).toBe('ok')
        expect(health.homeDir).toBe(desktop.home)
        expect(openApiRes.status).toBe(200)
        expect(openApi.info.title).toBe('Diffagent API')
        expect(beforeBots.bots).toHaveLength(0)
        expect(createRes.status).toBe(201)
        expect(skillRes.status).toBe(200)
        expect(afterBots.bots.map((bot) => bot.slug)).toEqual(['release-captain'])
        expect(prettyLog).toContain('[diffagent.api]')
        expect(hasNoAnsiEscapes(prettyLog)).toBe(true)
      },
    )
  },
)
