import { test, expect } from '@playwright/test';

test.describe('Toolbar', () => {
  test('appears after entering the game and shows 9 buttons', async ({ page }) => {
    await page.goto('/');
    // Wait for MainMenu to be visible
    await page.waitForSelector('[data-testid="main-menu"]');

    // Click Play
    await page.click('[data-testid="main-menu-play-button-0"]');
    // Open character creator
    await page.waitForSelector('[data-testid="character-creator-overlay"]');
    await page.click('[data-testid="class-card-warrior"]');
    await page.fill('[data-testid="character-name-input"]', 'Aenor');
    await page.click('[data-testid="character-creator-create"]');

    // Toolbar should now be visible
    await page.waitForSelector('[data-testid="evercrest-toolbar"]');
    const buttons = await page.locator('.evercrest-toolbar button').count();
    // 8 base buttons + Prestige (Unit 7), which is in DOM but hidden via display:none until L50
    expect(buttons).toBe(9);
  });

  test('clicking the Settings toolbar button opens the settings overlay', async ({ page }) => {
    await page.goto('/');
    await page.waitForSelector('[data-testid="main-menu"]');
    await page.click('[data-testid="main-menu-play-button-0"]');
    await page.waitForSelector('[data-testid="character-creator-overlay"]');
    await page.click('[data-testid="class-card-warrior"]');
    await page.fill('[data-testid="character-name-input"]', 'Aenor');
    await page.click('[data-testid="character-creator-create"]');

    await page.waitForSelector('[data-testid="evercrest-toolbar"]');
    await page.click('[data-testid="toolbar-tb_settings"]');
    await expect(page.locator('[data-testid="settings-overlay"]')).toBeVisible();
  });
});
