import { test, expect } from '@playwright/test';

test.describe('Save export flow', () => {
  test('Settings overlay shows Export Save button when slot is active', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => { try { localStorage.clear(); } catch {} });
    await page.reload();
    await page.waitForSelector('[data-testid="main-menu-slot-picker"]');

    // Create a character so a slot is active
    await page.click('[data-testid="main-menu-play-button-0"]');
    await page.waitForSelector('[data-testid="character-creator-overlay"]');
    await page.click('[data-testid="class-card-warrior"]');
    await page.fill('[data-testid="character-name-input"]', 'Exporter');
    await page.click('[data-testid="character-creator-create"]');

    await page.waitForSelector('[data-testid="evercrest-toolbar"]');
    await page.waitForTimeout(2_500);

    // Open settings overlay
    await page.click('[data-testid="toolbar-tb_settings"]');
    await page.waitForSelector('[data-testid="settings-overlay"]');

    // Export Save button enabled
    const exportBtn = page.locator('[data-testid="settings-export-save"]');
    await expect(exportBtn).toBeVisible();
    await expect(exportBtn).toBeEnabled();

    // Last Saved label shows a timestamp
    await expect(page.locator('[data-testid="settings-last-saved"]')).not.toHaveText('never');
  });
});
