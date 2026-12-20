import { hasNoAnsiEscapes } from '../common/pretty-log'
import { expect, launchDesktopSession, test, type DesktopSession } from './fixtures'

test.describe.serial(
  'Given the user customizes pixel-art bot avatars',
  { tag: ['@desktop', '@avatars'] },
  () => {
    let session: DesktopSession

    test.beforeAll(async ({ browser }, testInfo) => {
      session = await launchDesktopSession(browser, testInfo, {
        suite: 'pixel-avatars',
        fixture: 'seeded',
      })
    })

    test.afterAll(async () => {
      await session?.close()
    })

    test.describe('When the user chooses an avatar and colors in Bot settings', () => {
      test('updates the live preview immediately across all 24 pixel-art avatars', async () => {
        // Arrange
        const { page, desktop } = session
        await page.getByTestId('top-bar-settings').click()
        await expect(page.getByTestId('bot-settings-drawer')).toBeVisible()
        const options = page.locator('[data-testid^="avatar-option-"]')
        await expect(options).toHaveCount(24)
        await desktop.saveScreenshot('01-avatar-picker-24-grid')

        // Act
        await page.getByTestId('avatar-option-bot-07').click()
        await page.getByTestId('avatar-primary-swatch-crimson').click()
        await page.getByTestId('avatar-secondary-swatch-gold').click()

        // Assert
        await expect(page.getByTestId('avatar-selected-name')).toHaveText('Crown Royal')
        const previewHtml = await page.getByTestId('avatar-picker-preview').innerHTML()
        expect(previewHtml).toContain('shape-rendering="crispEdges"')
        expect(previewHtml).toContain('#dc2626')
        expect(previewHtml).toContain('#fde68a')
      })

      test('saves the customized avatar and preserves it across dock and chat after reopening', async () => {
        // Arrange
        const { page, desktop } = session

        // Act
        await page.getByTestId('settings-save-general').click()
        await expect(page.getByTestId('settings-general-saved')).toBeVisible()
        await desktop.saveScreenshot('02-avatar-custom-colors-saved')

        await page.reload()
        await expect(page.locator('[data-app-ready="true"]')).toBeVisible()

        // Assert
        const railAvatar = page
          .getByTestId('rail-bot-support-triage')
          .locator('[data-slot="bot-avatar-badge"]')
        await expect(railAvatar).toHaveAttribute('data-avatar-id', 'bot-07')
        await expect(railAvatar).toHaveAttribute('data-primary-color', '#dc2626')
        await expect(railAvatar).toHaveAttribute('data-secondary-color', '#fde68a')
        const railSvg = await railAvatar.innerHTML()
        expect(railSvg).toContain('shape-rendering="crispEdges"')
        expect(railSvg).toContain('#dc2626')
        expect(railSvg).toContain('#fde68a')

        const chatAvatar = page
          .getByTestId('bot-chat-pane')
          .locator('[data-slot="bot-avatar-badge"]')
          .first()
        await expect(chatAvatar).toHaveAttribute('data-avatar-id', 'bot-07')

        const afterBot = await (await fetch(`${desktop.apiUrl}/bots/support-triage`)).json()
        await desktop.savePayload('01-bot-avatar-persisted', afterBot)
        const prettyLog = await desktop.writePrettyLog()
        expect(prettyLog).toContain('method=PATCH path=/api/bots/support-triage')
        expect(hasNoAnsiEscapes(prettyLog)).toBe(true)
      })
    })

    test.describe('When the user creates a bot with a custom pixel-art avatar', () => {
      test('shows all 24 avatars and keeps both custom colors on the new bot', async () => {
        // Arrange
        const { page, desktop } = session
        await page.getByTestId('rail-create-bot').click()
        await expect(page.getByTestId('create-bot-dialog')).toBeVisible()
        await expect(
          page.getByTestId('create-bot-dialog').locator('[data-testid^="avatar-option-"]'),
        ).toHaveCount(24)

        // Act
        await page.getByTestId('create-bot-name-input').fill('Pixel Ops')
        await page.getByTestId('avatar-option-bot-18').click()
        await page.getByTestId('avatar-primary-swatch-cyan').click()
        await page.getByTestId('avatar-secondary-swatch-lime').click()
        await desktop.saveScreenshot('03-create-bot-avatar-picker')
        await page.getByTestId('create-bot-submit').click()

        // Assert
        await expect(page.getByTestId('create-bot-dialog')).toHaveCount(0)
        const newRailAvatar = page
          .getByTestId('rail-bot-pixel-ops')
          .locator('[data-slot="bot-avatar-badge"]')
        await expect(newRailAvatar).toHaveAttribute('data-avatar-id', 'bot-18')
        await expect(newRailAvatar).toHaveAttribute('data-primary-color', '#0891b2')
        await expect(newRailAvatar).toHaveAttribute('data-secondary-color', '#bef264')
      })
    })
  },
)
