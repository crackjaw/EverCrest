import { test, expect } from '@playwright/test';

test.describe('Save delete flow', () => {
  test('delete confirms and removes the slot', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => { try { localStorage.clear(); } catch {} });
    await page.reload();
    await page.waitForSelector('[data-testid="main-menu-slot-picker"]');

    // Create character
    await page.click('[data-testid="main-menu-play-button-0"]');
    await page.waitForSelector('[data-testid="character-creator-overlay"]');
    await page.click('[data-testid="class-card-warrior"]');
    await page.fill('[data-testid="character-name-input"]', 'DeleteMe');
    await page.click('[data-testid="character-creator-create"]');

    await page.waitForSelector('[data-testid="evercrest-toolbar"]');
    await page.waitForTimeout(2_500);

    // Back to MainMenu
    await page.reload();
    await page.waitForSelector('[data-testid="main-menu-slot-picker"]');

    // Trigger delete
    await page.click('[data-testid="slot-delete-0"]');
    await page.waitForSelector('[data-testid="delete-save-confirmation"]');
    await page.click('[data-testid="delete-save-confirm"]');

    // Slot is empty again
    await expect(page.locator('[data-testid="main-menu-play-button-0"]')).toBeVisible();
  });
});
