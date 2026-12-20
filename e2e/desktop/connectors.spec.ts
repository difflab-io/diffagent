import { hasNoAnsiEscapes } from '../common/pretty-log'
import { expect, launchDesktopSession, test, type DesktopSession } from './fixtures'

test.describe.serial(
  'Given the user manages connectors and user preferences',
  { tag: ['@desktop', '@connectors'] },
  () => {
    let session: DesktopSession

    test.beforeAll(async ({ browser }, testInfo) => {
      session = await launchDesktopSession(browser, testInfo, {
        suite: 'connectors-and-settings',
        fixture: 'seeded',
      })
    })

    test.afterAll(async () => {
      await session?.close()
    })

    test.describe('When the user opens Connectors and registers a Custom MCP server', () => {
      test('rejects plaintext secrets and saves a connector using an env reference', async () => {
        // Arrange
        const { page, desktop } = session
        await page.getByTestId('rail-connectors').click()
        await expect(page.getByTestId('connectors-view')).toBeVisible()
        await expect(page.getByTestId('connectors-grid')).toBeVisible()
        await desktop.saveScreenshot('01-connectors-grid')

        const beforeConnectors = await (await fetch(`${desktop.apiUrl}/connectors`)).json()
        await desktop.savePayload('01-connectors-before', beforeConnectors)

        // Act (attempt plaintext secret first)
        await page.getByTestId('add-custom-mcp-button').click()
        await expect(page.getByTestId('custom-mcp-dialog')).toBeVisible()
        await page.getByTestId('custom-mcp-name').fill('Repo Search MCP')
        await page.getByTestId('custom-mcp-endpoint').fill('bunx @diffagent/repo-search --stdio')
        await page.getByTestId('custom-mcp-credential').fill('sk-plaintext-not-allowed')
        await page.getByTestId('custom-mcp-submit').click()

        // Assert (plaintext rejected)
        await expect(page.getByTestId('custom-mcp-error')).toBeVisible()

        // Act (retry with env: credential reference)
        await page.getByTestId('custom-mcp-credential').fill('env:REPO_SEARCH_TOKEN')
        await page.getByTestId('custom-mcp-submit').click()

        // Assert (saved tile under Custom MCP)
        await expect(page.getByTestId('custom-mcp-dialog')).toHaveCount(0)
        await expect(page.getByTestId('connectors-tab-custom_mcp')).toHaveAttribute(
          'aria-selected',
          'true',
        )
        const tile = page.getByTestId('connector-tile-repo-search-mcp')
        await expect(tile).toBeVisible()
        await expect(page.getByTestId('connector-cred-repo-search-mcp')).toHaveText(
          'env:REPO_SEARCH_TOKEN',
        )
        await desktop.saveScreenshot('02-custom-mcp-added')

        const afterConnectors = await (await fetch(`${desktop.apiUrl}/connectors`)).json()
        await desktop.savePayload('02-connectors-after', afterConnectors)
        const prettyLog = await desktop.writePrettyLog()
        expect(prettyLog).toContain('path=/api/connectors/mcp')
        expect(hasNoAnsiEscapes(prettyLog)).toBe(true)
      })
    })

    test.describe('When the user connects a disconnected integration', () => {
      test('keeps the integration connected after reopening the app', async () => {
        // Arrange
        const { page } = session
        await page.getByTestId('connectors-tab-all').click()
        await expect(page.getByTestId('connector-tile-notion')).toHaveAttribute(
          'data-status',
          'disconnected',
        )

        // Act
        await page.getByTestId('connector-action-notion').click()
        await expect(page.getByTestId('connector-tile-notion')).toHaveAttribute(
          'data-status',
          'connected',
        )

        await page.reload()
        await expect(page.locator('[data-app-ready="true"]')).toBeVisible()
        await page.getByTestId('rail-connectors').click()

        // Assert
        await expect(page.getByTestId('connector-tile-notion')).toHaveAttribute(
          'data-status',
          'connected',
        )
      })
    })

    test.describe('When the user updates display name and default model in User settings', () => {
      test('shows local host details and saves preferences across reload', async () => {
        // Arrange
        const { page, desktop } = session
        await page.getByTestId('rail-user-menu').click()
        await expect(page.getByTestId('user-account-menu')).toBeVisible()
        await page.getByRole('menuitem', { name: 'User settings' }).click()
        await expect(page.getByTestId('user-settings-dialog')).toBeVisible()
        await expect(page.locator('[data-testid^="user-default-policy-"]')).toHaveCount(0)

        // Act
        await expect(page.getByTestId('user-settings-home-dir')).toHaveText(desktop.home)
        await expect(page.getByTestId('user-settings-api-url')).toHaveText(desktop.apiUrl)
        await expect(page.getByTestId('user-settings-provider-status')).toContainText(
          'OPENROUTER_API_KEY',
        )
        await page.getByTestId('user-display-name').fill('Sam Rivera')
        await page.getByTestId('user-default-model').click()
        await page.getByTestId('user-model-option-google/gemini-2.0-flash-001').click()
        await page.getByTestId('user-settings-save').click()
        await expect(page.getByTestId('user-settings-saved')).toBeVisible()
        await desktop.saveScreenshot('03-user-settings-saved')

        await page.reload()
        await expect(page.locator('[data-app-ready="true"]')).toBeVisible()
        await page.getByTestId('rail-user-menu').click()
        await page.getByRole('menuitem', { name: 'User settings' }).click()

        // Assert
        await expect(page.getByTestId('user-display-name')).toHaveValue('Sam Rivera')
        await expect(page.getByTestId('user-default-model')).toHaveAttribute(
          'data-model-value',
          'google/gemini-2.0-flash-001',
        )
        const userSettings = await (await fetch(`${desktop.apiUrl}/user/settings`)).json()
        await desktop.savePayload('03-user-settings-after', userSettings)
      })
    })
  },
)
