// @ts-check
const { test, expect } = require('@playwright/test');

async function loadSample(page) {
  await page.goto('/index.html');
  await page.click('#btnSample');
  await page.click('#btnParse');
  await page.click('#btnAddAll');
}

test.describe('Query grid builder (F-038) — Access-style QBE grid', () => {
  test('grid is the default view; Sections is reachable via the toggle', async ({ page }) => {
    await page.goto('/index.html');
    await expect(page.locator('#builderGrid')).toBeVisible();
    await expect(page.locator('#builderSections')).toBeHidden();
    await expect(page.locator('[data-v="grid"]')).toHaveClass(/on/);

    await page.click('[data-v="sections"]');
    await expect(page.locator('#builderSections')).toBeVisible();
    await expect(page.locator('#builderGrid')).toBeHidden();
    await expect(page.locator('[data-v="sections"]')).toHaveClass(/on/);
  });

  test('adding a field via the picker creates a grid column; the x button removes it', async ({ page }) => {
    await loadSample(page);
    await page.selectOption('#gridAddField', 'customers.name');
    await expect(page.locator('.qgrid')).toContainText('name');
    await expect(page.locator('#sqlOut')).toContainText('name');

    await page.click('.qg-rm');
    await expect(page.locator('#sqlOut')).not.toContainText('"name"');
  });

  test('Sort on a grid column sets ORDER BY in the generated SQL', async ({ page }) => {
    await loadSample(page);
    await page.selectOption('#gridAddField', 'customers.name');
    const sortSelects = page.locator('.qgrid tr', { hasText: 'Sort' }).locator('select');
    await sortSelects.first().selectOption('DESC');
    await expect(page.locator('#sqlOut')).toContainText('ORDER BY');
    await expect(page.locator('#sqlOut')).toContainText('DESC');
  });

  test('unchecking Show keeps a criteria-only column out of SELECT but still filters', async ({ page }) => {
    await loadSample(page);
    await page.selectOption('#gridAddField', 'orders.status');
    const critInput = page.locator('.qgrid tr', { hasText: 'Criteria' }).locator('input').first();
    await critInput.fill('shipped');

    const showCb = page.locator('.qgrid tr', { hasText: 'Show' }).locator('input[type="checkbox"]').first();
    await showCb.uncheck();

    const sql = await page.locator('#sqlOut').innerText();
    expect(sql).toContain('shipped');
    expect(sql).not.toMatch(/SELECT[\s\S]*status[\s\S]*FROM/);
  });

  test('Total: Group By + an aggregate function produce GROUP BY and an aggregate in SELECT', async ({ page }) => {
    await loadSample(page);
    await page.selectOption('#gridAddField', 'orders.status');
    await page.selectOption('#gridAddField', 'orders.amount');
    await page.click('#btnGridTotals');

    const totalSelects = page.locator('.qgrid tr', { hasText: 'Total' }).locator('select');
    await totalSelects.nth(0).selectOption('GROUP');
    await totalSelects.nth(1).selectOption('SUM');

    const sql = await page.locator('#sqlOut').innerText();
    expect(sql).toContain('GROUP BY');
    expect(sql).toContain('SUM(');
  });

  test('a Criteria value on an aggregate column becomes a HAVING condition, not WHERE', async ({ page }) => {
    await loadSample(page);
    await page.selectOption('#gridAddField', 'orders.status');
    await page.selectOption('#gridAddField', 'orders.amount');
    await page.click('#btnGridTotals');
    const totalSelects = page.locator('.qgrid tr', { hasText: 'Total' }).locator('select');
    await totalSelects.nth(0).selectOption('GROUP');
    await totalSelects.nth(1).selectOption('SUM');

    const critInputs = page.locator('.qgrid tr', { hasText: 'Criteria' }).locator('input');
    await critInputs.nth(1).fill('100');

    const sql = await page.locator('#sqlOut').innerText();
    expect(sql).toContain('HAVING');
    expect(sql).toMatch(/HAVING[\s\S]*SUM/);
  });

  test('Criteria + Or on two different columns produce an OR\'d SQL condition', async ({ page }) => {
    await loadSample(page);
    await page.selectOption('#gridAddField', 'customers.city');
    await page.selectOption('#gridAddField', 'orders.status');

    const critInputs = page.locator('.qgrid tr', { hasText: 'Criteria' }).locator('input');
    await critInputs.nth(0).fill('Chicago');
    const orInputs = page.locator('.qgrid tr', { hasText: 'Or' }).locator('input');
    await orInputs.nth(1).fill('shipped');

    const sql = await page.locator('#sqlOut').innerText();
    expect(sql).toContain('Chicago');
    expect(sql).toContain('OR');
    expect(sql).toContain('shipped');
  });

  test('switching views preserves state: a column checked in the grid shows checked in Sections', async ({ page }) => {
    await loadSample(page);
    await page.selectOption('#gridAddField', 'customers.name');
    await page.click('[data-v="sections"]');
    const cb = page.locator('#colSel .col-check', { hasText: 'name' }).locator('input');
    await expect(cb).toBeChecked();
  });

  test('a WHERE built with grouping parens in Sections is flagged complex in the grid instead of silently mis-edited', async ({ page }) => {
    await loadSample(page);
    await page.click('[data-v="sections"]');
    await page.click('#btnAddWhere');
    await page.click('#btnAddWhere');
    const rows = page.locator('.where-row');
    await rows.nth(0).locator('select').nth(0).selectOption('customers.city');
    await rows.nth(0).locator('button', { hasText: '(' }).click();
    await rows.nth(1).locator('select').nth(1).selectOption('customers.name');
    await rows.nth(1).locator('button', { hasText: ')' }).click();

    await page.click('[data-v="grid"]');
    await expect(page.locator('#builderGrid')).toContainText('edit in Sections');
  });
});
