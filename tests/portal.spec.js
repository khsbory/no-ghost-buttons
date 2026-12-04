import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { PORTAL, expectAxeClean, buttonBackgrounds } from './helpers.js';

test.describe('portal', () => {
  test('role/name/order: heading and clearly named links to both apps', async ({ page }) => {
    await page.goto(PORTAL);
    await expect(page).toHaveTitle(/No Ghost Buttons/);
    await expect(page.getByRole('main')).toMatchAriaSnapshot(`
      - heading "No Ghost Buttons demos" [level=1]
      - list:
        - listitem:
          - link "Open the Clinic Booking demo"
        - listitem:
          - link "Open the Haunted Quiz demo"
        - listitem:
          - link "Open the template skeleton"
    `);
  });

  test('explains demo modes without claiming Ghost Mode is the natural baseline', async ({ page }) => {
    await page.goto(PORTAL);
    const main = page.getByRole('main');
    await expect(main).toContainText('Default: fixed accessible design');
    await expect(main).toContainText('Ghost Mode');
    await expect(main).toContainText('intentionally');
    await expect(main).toContainText('not a natural baseline');
    await expect(main).toContainText('fictional');
  });

  test('links open each app', async ({ page }) => {
    await page.goto(PORTAL);
    await page.getByRole('link', { name: 'Open the Clinic Booking demo' }).click();
    await expect(page).toHaveURL(/apps\/clinic-booking\/index\.html$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Clinic Booking');
    await page.goBack();
    await page.getByRole('link', { name: 'Open the Haunted Quiz demo' }).click();
    await expect(page).toHaveURL(/apps\/haunted-quiz\/index\.html$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Haunted Quiz');
  });

  test('all hrefs are relative', async ({ page }) => {
    await page.goto(PORTAL);
    const hrefs = await page.locator('a[href]').evaluateAll((as) => as.map((a) => a.getAttribute('href')));
    expect(hrefs.length).toBeGreaterThanOrEqual(3);
    for (const h of hrefs) expect(h).not.toMatch(/^([a-z][a-z0-9+.-]*:|\/)/i);
  });

  test('Tab reaches skip link first; buttons (if any) are not ghost buttons', async ({ page }) => {
    await page.goto(PORTAL);
    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: 'Skip to main content' })).toBeFocused();
    for (const b of await buttonBackgrounds(page)) expect(b.bg).not.toBe('rgba(0, 0, 0, 0)');
  });

  test('axe: no violations', async ({ page }) => {
    await page.goto(PORTAL);
    await expectAxeClean(page);
  });
});

test('LICENSE is MIT, 2026 Hyongsop Kim', () => {
  const text = readFileSync('LICENSE', 'utf8');
  expect(text).toMatch(/^MIT License/);
  expect(text).toContain('Copyright (c) 2026 Hyongsop Kim');
  expect(text).toContain('Permission is hereby granted, free of charge');
  expect(text).toContain('THE SOFTWARE IS PROVIDED "AS IS"');
});
