import { test, expect } from '@playwright/test';

test.describe('Save / Load flow', () => {
  test('creating a character writes a slot save that survives reload', async ({ page }) => {
    await page.goto('/');
    // Clear localStorage AFTER first navigation (addInitScript would wipe it on reload too)
    await page.evaluate(() => { try { localStorage.clear(); } catch {} });
    await page.reload();
    await page.waitForSelector('[data-testid="main-menu-slot-picker"]');

    // All slots should start empty
    const emptyBefore = await page.locator('.evercrest-slot-empty').count();
    expect(emptyBefore).toBeGreaterThan(0);

    // Create a character in slot 0
    await page.click('[data-testid="main-menu-play-button-0"]');
    await page.waitForSelector('[data-testid="character-creator-overlay"]');
    await page.click('[data-testid="class-card-warrior"]');
    await page.fill('[data-testid="character-name-input"]', 'Aenor');
    await page.click('[data-testid="character-creator-create"]');

    // Toolbar appears (= game running)
    await page.waitForSelector('[data-testid="evercrest-toolbar"]');

    // Wait for save debounce (2s) + buffer
    await page.waitForTimeout(2_500);

    // Reload — slot picker should now show Aenor in slot 0
    await page.reload();
    await page.waitForSelector('[data-testid="main-menu-slot-picker"]');
    const row0 = page.locator('[data-testid="slot-row-0"]');
    await expect(row0).toContainText('Aenor');

    // Continue button is present (not Play)
    await expect(page.locator('[data-testid="slot-continue-0"]')).toBeVisible();
  });
});
