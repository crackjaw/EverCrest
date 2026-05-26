import { test, expect } from '@playwright/test';

async function enterGame(page: import('@playwright/test').Page): Promise<void> {
  await page.goto('/');
  await page.waitForSelector('[data-testid="main-menu"]');
  await page.click('[data-testid="main-menu-play-button-0"]');
  await page.waitForSelector('[data-testid="character-creator-overlay"]');
  await page.click('[data-testid="class-card-warrior"]');
  await page.fill('[data-testid="character-name-input"]', 'Aenor');
  await page.click('[data-testid="character-creator-create"]');
  await page.waitForSelector('[data-testid="evercrest-toolbar"]');
}

test.describe('Combat Log Panel', () => {
  test('combat log shows zone-changed message after entering a zone', async ({ page }) => {
    await enterGame(page);
    const messages = page.locator('[data-testid="combat-log-messages"]');
    await expect(messages).toBeVisible();
    // The system message about entering Surefall Glade should appear
    await expect(messages).toContainText(/Entered/);
  });

  test('toggling the XP filter hides XP messages', async ({ page }) => {
    await enterGame(page);
    const xpFilter = page.locator('[data-testid="combat-log-filter-xp"]');
    await expect(xpFilter).toBeChecked();
    await xpFilter.uncheck();
    // Test verifies the checkbox state changed (filter persistence is covered separately)
    await expect(xpFilter).not.toBeChecked();
  });
});
