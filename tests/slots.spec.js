import { test, expect } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const url = pathToFileURL(path.resolve('src/index.html')).href;

test('09:30 slots: native radios are mutually exclusive', async ({ page }) => {
  await page.goto(url);
  const kim = page.getByRole('radio', { name: '09:30 with Dr. Kim' });
  const park = page.getByRole('radio', { name: '09:30 with Dr. Park' });
  await kim.check();
  await park.check();
  await expect(park).toBeChecked();
  await expect(kim).not.toBeChecked();
});

test('09:30 slots: two distinguishable native choices in order', async ({ page }) => {
  await page.goto(url);
  const group = page.getByRole('group', { name: 'Appointment times at 09:30' });

  const radios = group.getByRole('radio');
  await expect(radios).toHaveCount(2);
  const names = await radios.evaluateAll((els) =>
    els.map((e) => e.labels?.[0]?.textContent?.trim()));
  expect(new Set(names).size).toBe(2);

  await expect(group).toMatchAriaSnapshot(`
    - group "Appointment times at 09:30":
      - radio "09:30 with Dr. Kim"
      - radio "09:30 with Dr. Park"
  `);
});
