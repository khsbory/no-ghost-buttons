import { test, expect } from '@playwright/test';
import { TEMPLATE, expectAxeClean, tabOrder, tabbableIds, buttonBackgrounds, isOpaque } from './helpers.js';

test.describe('template skeleton', () => {
  test('page conventions: lang, title, one h1, landmarks', async ({ page }) => {
    await page.goto(TEMPLATE);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page).toHaveTitle(/Template skeleton/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    for (const r of ['banner', 'navigation', 'main', 'contentinfo']) {
      await expect(page.getByRole(r)).toHaveCount(1);
    }
    await expect(page.getByRole('main').getByRole('heading', { level: 1, name: 'Template skeleton' })).toBeVisible();
  });

  test('role/name/order snapshot of the example controls', async ({ page }) => {
    await page.goto(TEMPLATE);
    await expect(page.getByRole('main')).toMatchAriaSnapshot(`
      - heading "Template skeleton" [level=1]
      - group "Example choice":
        - radio "Option one"
        - radio "Option two"
      - textbox "Example name"
      - checkbox "Example option"
      - button "Example action"
    `);
  });

  test('skip link is first in tab order and moves focus to main', async ({ page }) => {
    await page.goto(TEMPLATE);
    await page.keyboard.press('Tab');
    const skip = page.getByRole('link', { name: 'Skip to main content' });
    await expect(skip).toBeFocused();
    await expect(skip).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(page.locator('main#main')).toBeFocused();
  });

  test('keyboard: tab order equals DOM order and does not trap', async ({ page }) => {
    await page.goto(TEMPLATE);
    const expected = await tabbableIds(page);
    const seen = await tabOrder(page);
    expect(seen).toEqual(expected);
    // The loop ended because focus wrapped or left the page, not because it hit the press limit.
    expect(seen.length).toBeLessThan(60);
    // Shift+Tab moves focus backward from the first stop: it does not stay put.
    await page.evaluate(() => document.querySelector('a.skip-link').focus());
    await page.keyboard.press('Shift+Tab');
    const stuck = await page.evaluate(() => document.activeElement?.classList.contains('skip-link'));
    expect(stuck).toBe(false);
  });

  test('No Ghost Buttons: every button has an opaque background', async ({ page }) => {
    await page.goto(TEMPLATE);
    const buttons = await buttonBackgrounds(page);
    expect(buttons.length).toBeGreaterThan(0);
    for (const b of buttons) expect(isOpaque(b.bg), `${b.text}: ${b.bg}`).toBe(true);
  });

  test('axe: no violations', async ({ page }) => {
    await page.goto(TEMPLATE);
    await expectAxeClean(page);
  });
});

test.describe('Ghost X-ray', () => {
  test('is a labeled footer, not a screen reader, with no live region', async ({ page }) => {
    await page.goto(TEMPLATE);
    const xray = page.getByRole('contentinfo');
    await expect(xray).toContainText('not a screen reader');
    await expect(xray.getByRole('heading', { name: 'Ghost X-ray (not a screen reader)' })).toBeVisible();
    expect(await xray.locator('[aria-live], [role="status"], [role="alert"], [role="log"], output').count()).toBe(0);
  });

  test('shows name, role and state of the focused element', async ({ page }) => {
    await page.goto(TEMPLATE);
    const name = page.locator('[data-xray-name]');
    const role = page.locator('[data-xray-role]');
    const state = page.locator('[data-xray-state]');

    await page.getByRole('textbox', { name: 'Example name' }).focus();
    await expect(name).toHaveText('Example name');
    await expect(role).toHaveText('textbox');

    await page.getByRole('radio', { name: 'Option two' }).check();
    await expect(name).toHaveText('Option two');
    await expect(role).toHaveText('radio');
    await expect(state).toHaveText('checked');

    const cb = page.getByRole('checkbox', { name: 'Example option' });
    await cb.focus();
    await expect(state).toHaveText('not checked');
    await page.keyboard.press('Space');
    await expect(state).toHaveText('checked');

    await page.getByRole('button', { name: 'Example action' }).focus();
    await expect(role).toHaveText('button');
    await expect(name).toHaveText('Example action');
    await expect(page.locator('[data-xray-method]')).not.toContainText('approximation');
  });

  test('name computation follows the accname precedence for supported controls', async ({ page }) => {
    await page.goto(TEMPLATE);
    const results = await page.evaluate(async () => {
      const { computeAccessibleName } = await import('/template/a11y-name.js');
      const host = document.createElement('div');
      host.innerHTML = `
        <span id="lbl-x">From labelledby</span>
        <label for="a">Native label</label>
        <input id="a" aria-label="From aria-label" aria-labelledby="lbl-x">
        <label for="b">Native label</label>
        <input id="b" aria-label="From aria-label">
        <label for="c">Only native</label><input id="c">
        <button id="d">  Save   <span>draft</span> </button>
        <fieldset id="e"><legend>Legend text</legend></fieldset>
        <img id="f" alt="Alt text" src="data:image/gif;base64,R0lGODlhAQABAAAAACw=">
        <section id="g" aria-label="A region"></section>
        <input id="h" title="Title only">`;
      document.body.append(host);
      const out = {};
      for (const id of 'abcdefgh') out[id] = computeAccessibleName(host.querySelector(`#${id}`));
      host.remove();
      return out;
    });
    expect(results.a).toMatchObject({ name: 'From labelledby', approximate: false });
    expect(results.b).toMatchObject({ name: 'From aria-label', approximate: false });
    expect(results.c).toMatchObject({ name: 'Only native', approximate: false });
    expect(results.d).toMatchObject({ name: 'Save draft', approximate: false });
    expect(results.e).toMatchObject({ name: 'Legend text', approximate: false });
    expect(results.f).toMatchObject({ name: 'Alt text', approximate: false });
    expect(results.h).toMatchObject({ name: 'Title only', approximate: false });
    // Unsupported element type: clearly identified as an approximation.
    expect(results.g).toMatchObject({ name: 'A region', approximate: true });
  });

  test('X-ray does not move focus or take focus on its own', async ({ page }) => {
    await page.goto(TEMPLATE);
    const input = page.getByRole('textbox', { name: 'Example name' });
    await input.focus();
    await page.keyboard.type('abc');
    await expect(input).toBeFocused();
    await expect(input).toHaveValue('abc');
  });
});
