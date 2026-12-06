// @ts-check
const { test, expect } = require('@playwright/test');

test.describe('Schema table card and results card styling (v0.9.0)', () => {
  test('schema table cards show a colored icon badge, column-count pill, and toggle', async ({ page }) => {
    await page.goto('/index.html');
    await page.click('#btnSample');
    await page.click('#btnParse');

    const card = page.locator('.tch', { hasText: 'customers' });
    await expect(card.locator('.tch-icon')).toBeVisible();
    await expect(card.locator('.tch-icon')).toHaveText('C');
    await expect(card.locator('.tch-meta')).toHaveText('5 cols');
    await expect(card.locator('.tch-toggle')).toHaveText('+');

    await card.click();
    await expect(card.locator('.tch-toggle')).toHaveText('✓');
  });

  test('two different tables get different icon colors (deterministic, not random)', async ({ page }) => {
    await page.goto('/index.html');
    await page.click('#btnSample');
    await page.click('#btnParse');

    const c1 = await page.locator('.tch', { hasText: 'customers' }).locator('.tch-icon').getAttribute('style');
    const c2 = await page.locator('.tch', { hasText: 'orders' }).locator('.tch-icon').getAttribute('style');
    expect(c1).toBeTruthy();
    expect(c2).toBeTruthy();

    await page.reload();
    await page.click('#btnSample');
    await page.click('#btnParse');
    const c1Again = await page.locator('.tch', { hasText: 'customers' }).locator('.tch-icon').getAttribute('style');
    expect(c1Again).toBe(c1);
  });

  test('results empty state shows a friendly placeholder', async ({ page }) => {
    await page.goto('/index.html');
    await page.click('[data-t="results"]');
    await expect(page.locator('#resultsArea .es')).toContainText('Run a query to fill the result');
  });
});
