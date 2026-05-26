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

test.describe('Panel drag', () => {
  test('combat log panel can be dragged to a new position', async ({ page }) => {
    await enterGame(page);
    const panel = page.locator('[data-testid="panel-combat_log"]');
    await expect(panel).toBeVisible();

    const startBox = await panel.boundingBox();
    expect(startBox).not.toBeNull();
    if (!startBox) return;

    const titleBar = panel.locator('.panel-title-bar').first();
    const tbBox = await titleBar.boundingBox();
    expect(tbBox).not.toBeNull();
    if (!tbBox) return;

    await page.mouse.move(tbBox.x + 50, tbBox.y + 8);
    await page.mouse.down();
    await page.mouse.move(tbBox.x + 50 - 200, tbBox.y + 8 + 100, { steps: 10 });
    await page.mouse.up();

    const endBox = await panel.boundingBox();
    expect(endBox).not.toBeNull();
    if (!endBox) return;
    expect(endBox.x).not.toBe(startBox.x);
    expect(endBox.y).not.toBe(startBox.y);
  });
});
