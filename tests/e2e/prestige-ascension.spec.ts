import { test, expect } from '@playwright/test';

test.describe('Prestige ascension flow', () => {
  test('prestige toolbar button is hidden for new low-level character', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => { try { localStorage.clear(); } catch {} });
    await page.reload();
    await page.waitForSelector('[data-testid="main-menu-slot-picker"]');
    await page.click('[data-testid="main-menu-play-button-0"]');
    await page.waitForSelector('[data-testid="character-creator-overlay"]');
    await page.click('[data-testid="class-card-warrior"]');
    await page.fill('[data-testid="character-name-input"]', 'NoviceAenor');
    await page.click('[data-testid="character-creator-create"]');

    await page.waitForSelector('[data-testid="evercrest-toolbar"]');
    const prestigeBtn = page.locator('[data-testid="toolbar-tb_prestige"]');
    // Button exists in DOM but hidden via inline display:none
    const display = await prestigeBtn.evaluate((el) => (el as HTMLElement).style.display);
    expect(display).toBe('none');
  });
});
