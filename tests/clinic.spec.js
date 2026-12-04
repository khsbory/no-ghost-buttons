import { test, expect } from '@playwright/test';
import { CLINIC, expectAxeClean, tabOrder, tabbableIds, buttonBackgrounds, isOpaque } from './helpers.js';

const NAME = 'Ada Example';
const EMAIL = 'ada@example.com';

async function fillValid(page, doctor = 'Dr. Kim') {
  await page.getByRole('textbox', { name: 'Full name' }).fill(NAME);
  await page.getByRole('textbox', { name: 'Email address' }).fill(EMAIL);
  await page.getByRole('radio', { name: `09:30 with ${doctor}` }).check();
}

test.describe('clinic: structure and names (default mode)', () => {
  test('page conventions and reused template assets', async ({ page }) => {
    const loaded = [];
    page.on('response', (r) => loaded.push([new URL(r.url()).pathname, r.status()]));
    await page.goto(CLINIC);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page).toHaveTitle(/Clinic Booking/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Clinic Booking');
    for (const r of ['banner', 'navigation', 'main', 'contentinfo']) await expect(page.getByRole(r)).toHaveCount(1);
    const ok = loaded.filter(([, s]) => s === 200).map(([p]) => p);
    for (const p of ['/template/template.css', '/template/template.js', '/template/xray.js', '/template/a11y-name.js']) expect(ok).toContain(p);
    await expect(page.locator('link[rel="stylesheet"][href$="template/template.css"]')).toHaveCount(1);
    await expect(page.getByRole('contentinfo')).toContainText('not a screen reader');
  });

  test('role/name/order snapshot of the form', async ({ page }) => {
    await page.goto(CLINIC);
    await expect(page.getByRole('form', { name: 'Your details' })).toMatchAriaSnapshot(`
      - textbox "Full name"
      - textbox "Email address"
      - radiogroup "Appointment times at 09:30":
        - radio "09:30 with Dr. Kim"
        - radio "09:30 with Dr. Park"
      - button "Review booking"
    `);
  });

  test('exactly two radios at 09:30 with unique names, Kim then Park', async ({ page }) => {
    await page.goto(CLINIC);
    const radios = page.getByRole('radio');
    await expect(radios).toHaveCount(2);
    const names = await radios.evaluateAll((els) => els.map((e) => e.labels[0].textContent.trim().replace(/\s+/g, ' ')));
    expect(names).toEqual(['09:30 with Dr. Kim', '09:30 with Dr. Park']);
    expect(new Set(names).size).toBe(2);
    for (const n of names) {
      expect(n).toContain('09:30');
      expect(n).toMatch(/Dr\. (Kim|Park)/);
    }
  });

  test('no ARIA overrides that mask names, no redundant roles', async ({ page }) => {
    await page.goto(CLINIC);
    // Only the slot group carries role and legend naming (radiogroup); no control name is overridden.
    expect(await page.locator('form [aria-label], form [aria-labelledby], form [role]').evaluateAll((els) => els.map((e) => e.id))).toEqual(['slot-group']);
    expect(await page.locator('main [role]:not(#slot-group)').count()).toBe(0);
    await expect(page.locator('#slot-group')).toHaveAttribute('role', 'radiogroup');
    expect(await page.locator('input[aria-label], input[aria-labelledby], input[role]').count()).toBe(0);
    // Fields are not marked invalid before any error.
    expect(await page.locator('[aria-invalid]').count()).toBe(0);
  });

  test('form is not a real submission', async ({ page }) => {
    await page.goto(CLINIC);
    const form = page.locator('#booking-form');
    expect(await form.getAttribute('action')).toBeNull();
    expect(await form.getAttribute('method')).toBeNull();
  });

  test('No Ghost Buttons: all buttons opaque in every view', async ({ page }) => {
    await page.goto(CLINIC);
    const check = async () => {
      const bs = await buttonBackgrounds(page);
      expect(bs.length).toBeGreaterThan(0);
      for (const b of bs) expect(isOpaque(b.bg), `${b.text}: ${b.bg}`).toBe(true);
    };
    await check();
    await fillValid(page);
    await page.getByRole('button', { name: 'Review booking' }).click();
    await check();
    await page.getByRole('button', { name: 'Confirm booking (demo)' }).click();
    await check();
  });

  test('tab order equals DOM order and does not trap', async ({ page }) => {
    await page.goto(CLINIC);
    const expected = await tabbableIds(page);
    expect(await tabOrder(page)).toEqual(expected);
  });
});

test.describe('clinic: validation and error feedback', () => {
  test('empty submit: summary gets focus, fields are linked to their errors', async ({ page }) => {
    await page.goto(CLINIC);
    await page.getByRole('button', { name: 'Review booking' }).click();

    const summaryTitle = page.getByRole('heading', { name: 'There are 3 problems with your booking' });
    await expect(summaryTitle).toBeFocused();
    await expect(page.getByRole('link', { name: 'Enter your full name (at least 2 characters).' })).toBeVisible();

    const fields = {
      name: page.getByRole('textbox', { name: 'Full name' }),
      email: page.getByRole('textbox', { name: 'Email address' }),
      kim: page.getByRole('radio', { name: '09:30 with Dr. Kim' }),
      park: page.getByRole('radio', { name: '09:30 with Dr. Park' }),
    };
    await expect(fields.name).toHaveAttribute('aria-invalid', 'true');
    await expect(fields.name).toHaveAccessibleDescription('Error: Enter your full name (at least 2 characters).');
    await expect(fields.email).toHaveAttribute('aria-invalid', 'true');
    await expect(fields.email).toHaveAccessibleDescription('Error: Enter your email address.');
    // Invalid and the description live on the named radiogroup, not on the individual radios.
    const group = page.getByRole('radiogroup', { name: 'Appointment times at 09:30' });
    await expect(group).toHaveAttribute('aria-invalid', 'true');
    await expect(group).toHaveAccessibleDescription('Error: Choose an appointment time.');
    for (const r of [fields.kim, fields.park]) await expect(r).not.toHaveAttribute('aria-invalid', /.*/);
    // The describedby id points to a visible element.
    const ids = await fields.name.getAttribute('aria-describedby');
    await expect(page.locator(`#${ids}`)).toBeVisible();
  });

  test('error links move focus to their fields', async ({ page }) => {
    await page.goto(CLINIC);
    await page.getByRole('button', { name: 'Review booking' }).click();
    await page.getByRole('link', { name: 'Enter your email address.' }).click();
    await expect(page.getByRole('textbox', { name: 'Email address' })).toBeFocused();
    await page.getByRole('button', { name: 'Review booking' }).click();
    await page.getByRole('link', { name: 'Choose an appointment time.' }).press('Enter');
    await expect(page.getByRole('radio', { name: '09:30 with Dr. Kim' })).toBeFocused();
  });

  test('fixing one field removes only its error state', async ({ page }) => {
    await page.goto(CLINIC);
    await page.getByRole('textbox', { name: 'Full name' }).fill(NAME);
    await page.getByRole('button', { name: 'Review booking' }).click();
    await expect(page.getByRole('heading', { name: 'There are 2 problems with your booking' })).toBeFocused();
    const name = page.getByRole('textbox', { name: 'Full name' });
    await expect(name).not.toHaveAttribute('aria-invalid', /.*/);
    await expect(name).not.toHaveAttribute('aria-describedby', /.*/);
    await expect(page.getByRole('textbox', { name: 'Email address' })).toHaveAttribute('aria-invalid', 'true');
  });

  test('a single error is reported in the singular and invalid email text is specific', async ({ page }) => {
    await page.goto(CLINIC);
    await fillValid(page);
    await page.getByRole('textbox', { name: 'Email address' }).fill('ada-at-example');
    await page.getByRole('button', { name: 'Review booking' }).click();
    await expect(page.getByRole('heading', { name: 'There is 1 problem with your booking' })).toBeFocused();
    await expect(page.getByRole('textbox', { name: 'Email address' })).toHaveAccessibleDescription(
      'Error: Enter an email address like name@example.com.',
    );
    // Entered values are preserved.
    await expect(page.getByRole('textbox', { name: 'Full name' })).toHaveValue(NAME);
  });

  test('errors clear on a successful retry', async ({ page }) => {
    await page.goto(CLINIC);
    await page.getByRole('button', { name: 'Review booking' }).click();
    await fillValid(page, 'Dr. Park');
    await page.getByRole('button', { name: 'Review booking' }).click();
    await expect(page.getByRole('heading', { name: 'Review your booking' })).toBeFocused();
    await page.getByRole('button', { name: 'Edit name' }).click();
    expect(await page.locator('[aria-invalid]').count()).toBe(0);
    await expect(page.locator('#error-summary')).toBeHidden();
  });
});

test.describe('clinic: Safari VoiceOver invalid-data semantics', () => {
  test('required and invalid are exposed on textboxes and one named radiogroup, not on individual radios', async ({ page }) => {
    await page.goto(CLINIC);
    await expect(page.locator('#init-note')).toBeHidden(); // initialization finished
    const invalid = page.locator('[aria-invalid="true"]');
    const name = page.getByRole('textbox', { name: 'Full name' });
    const email = page.getByRole('textbox', { name: 'Email address' });
    const group = page.getByRole('radiogroup', { name: 'Appointment times at 09:30' });
    const radios = page.getByRole('radio');

    // No native required attribute anywhere in the booking form or on its (non-form-owned) radios.
    expect(await page.locator('#booking-form [required], input[type="radio"][required]').count()).toBe(0);
    // Required is exposed through ARIA on the textboxes and the radiogroup, not on each radio.
    await expect(name).toHaveAttribute('aria-required', 'true');
    await expect(email).toHaveAttribute('aria-required', 'true');
    await expect(group).toHaveCount(1);
    await expect(group).toHaveAttribute('aria-required', 'true');
    await expect(radios).toHaveCount(2);
    expect(await page.locator('input[type="radio"][aria-required], input[type="radio"][aria-invalid]').count()).toBe(0);

    // Exactly zero invalid elements before any submit.
    await expect(invalid).toHaveCount(0);

    // Empty submit: the summary is reached, then exactly three invalid elements.
    await page.getByRole('button', { name: 'Review booking' }).click();
    await expect(page.getByRole('heading', { name: 'There are 3 problems with your booking' })).toBeFocused();
    await expect(invalid).toHaveCount(3);
    await expect(name).toHaveAttribute('aria-invalid', 'true');
    await expect(email).toHaveAttribute('aria-invalid', 'true');
    await expect(group).toHaveAttribute('aria-invalid', 'true');
    expect(await page.locator('input[type="radio"][aria-invalid]').count()).toBe(0);
    await expect(group).toHaveAccessibleDescription('Error: Choose an appointment time.');

    // Valid entries and resubmission: the review is reached and nothing is invalid.
    await fillValid(page);
    await page.getByRole('button', { name: 'Review booking' }).click();
    await expect(page.getByRole('heading', { name: 'Review your booking' })).toBeFocused();
    await expect(page.locator('#error-summary')).toBeHidden();
    await expect(invalid).toHaveCount(0);
  });
});

test.describe('clinic: review, edit and confirmation', () => {
  test('keyboard-only path from first field to confirmation', async ({ page }) => {
    await page.goto(CLINIC);
    await page.keyboard.press('Tab'); // skip link
    await page.keyboard.press('Tab'); // header nav link
    await page.keyboard.press('Tab'); // Ghost Mode toggle
    await expect(page.getByRole('checkbox', { name: 'Enable Ghost Mode' })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.getByRole('textbox', { name: 'Full name' })).toBeFocused();
    await page.keyboard.type(NAME);
    await page.keyboard.press('Tab');
    await page.keyboard.type(EMAIL);
    await page.keyboard.press('Tab');
    await expect(page.getByRole('radio', { name: '09:30 with Dr. Kim' })).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(page.getByRole('radio', { name: '09:30 with Dr. Park' })).toBeChecked();
    await page.keyboard.press('Tab');
    await expect(page.getByRole('button', { name: 'Review booking' })).toBeFocused();
    await page.keyboard.press('Enter');

    await expect(page.getByRole('heading', { name: 'Review your booking' })).toBeFocused();
    await expect(page.locator('#view-review')).toMatchAriaSnapshot(`
      - heading "Review your booking" [level=2]
      - term: Name
      - definition: ${NAME}
      - definition:
        - button "Edit name"
      - term: Email
      - definition: ${EMAIL}
      - definition:
        - button "Edit email"
      - term: Appointment
      - definition: 09:30 with Dr. Park
      - definition:
        - button "Edit appointment"
      - button "Confirm booking (demo)"
    `);    await page.getByRole('button', { name: 'Confirm booking (demo)' }).focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('heading', { name: 'Booking confirmed (demo only)' })).toBeFocused();
    await expect(page.getByRole('main')).toContainText(`${NAME}, 09:30 with Dr. Park`);
    await expect(page.getByRole('main')).toContainText('Nothing was sent or stored');
  });

  test('edit buttons return to the field with values kept and the choice editable', async ({ page }) => {
    await page.goto(CLINIC);
    await fillValid(page, 'Dr. Kim');
    await page.getByRole('button', { name: 'Review booking' }).click();

    await page.getByRole('button', { name: 'Edit appointment' }).click();
    await expect(page.getByRole('radio', { name: '09:30 with Dr. Kim' })).toBeFocused();
    await expect(page.getByRole('radio', { name: '09:30 with Dr. Kim' })).toBeChecked();
    await page.getByRole('radio', { name: '09:30 with Dr. Park' }).check();
    await page.getByRole('button', { name: 'Review booking' }).click();
    await expect(page.locator('#review-slot')).toHaveText('09:30 with Dr. Park');

    await page.getByRole('button', { name: 'Edit name' }).click();
    const name = page.getByRole('textbox', { name: 'Full name' });
    await expect(name).toBeFocused();
    await expect(name).toHaveValue(NAME);
    await name.fill('Grace Sample');
    await page.getByRole('button', { name: 'Review booking' }).click();
    await expect(page.locator('#review-name')).toHaveText('Grace Sample');

    await page.getByRole('button', { name: 'Edit email' }).click();
    await expect(page.getByRole('textbox', { name: 'Email address' })).toBeFocused();
  });

  test('user text is shown as text, never as markup', async ({ page }) => {
    await page.goto(CLINIC);
    await page.getByRole('textbox', { name: 'Full name' }).fill('<b>Bold</b> <img src=x onerror=alert(1)>');
    await page.getByRole('textbox', { name: 'Email address' }).fill(EMAIL);
    await page.getByRole('radio', { name: '09:30 with Dr. Kim' }).check();
    await page.getByRole('button', { name: 'Review booking' }).click();
    await expect(page.getByRole('main')).toContainText('<b>Bold</b>');
    expect(await page.locator('main b, main img').count()).toBe(0);
  });

  test('confirmation, then start over gives an empty form', async ({ page }) => {
    await page.goto(CLINIC);
    await fillValid(page);
    await page.getByRole('button', { name: 'Review booking' }).click();
    await page.getByRole('button', { name: 'Confirm booking (demo)' }).click();
    await page.getByRole('button', { name: 'Start a new booking' }).click();
    await expect(page.getByRole('heading', { name: 'Your details' })).toBeFocused();
    await expect(page.getByRole('textbox', { name: 'Full name' })).toHaveValue('');
    await expect(page.getByRole('textbox', { name: 'Email address' })).toHaveValue('');
    await expect(page.getByRole('radio', { name: '09:30 with Dr. Kim' })).not.toBeChecked();
    await expect(page.getByRole('radio', { name: '09:30 with Dr. Park' })).not.toBeChecked();
  });

  test('no real submission: no new requests after any operation, no storage', async ({ page }) => {
    const requests = [];
    await page.goto(CLINIC);
    await page.waitForLoadState('networkidle');
    page.on('request', (r) => requests.push({ method: r.method(), url: r.url() }));
    await page.getByRole('button', { name: 'Review booking' }).click(); // invalid submit
    await fillValid(page);
    await page.getByRole('button', { name: 'Review booking' }).click();
    await page.getByRole('button', { name: 'Edit name' }).click();
    await page.getByRole('textbox', { name: 'Full name' }).press('Enter'); // implicit submission
    await page.getByRole('checkbox', { name: 'Enable Ghost Mode' }).check();
    await page.getByRole('checkbox', { name: 'Enable Ghost Mode' }).uncheck();
    await page.getByRole('button', { name: 'Confirm booking (demo)' }).click();
    await page.getByRole('button', { name: 'Start a new booking' }).click();
    await page.waitForLoadState('networkidle');
    expect(requests).toEqual([]);
    const storage = await page.evaluate(() => localStorage.length + sessionStorage.length + document.cookie.length);
    expect(storage).toBe(0);
  });

  test('personal fields have no name attribute, so native serialization would be empty; radios stay grouped', async ({ page }) => {
    await page.goto(CLINIC);
    const form = page.locator('#booking-form');
    for (const id of ['name', 'email']) expect(await page.locator('#' + id).getAttribute('name')).toBeNull();
    expect(await form.evaluate((f) => [...new FormData(f).keys()])).toEqual([]);
    await page.getByRole('textbox', { name: 'Full name' }).fill(NAME);
    await page.getByRole('radio', { name: '09:30 with Dr. Kim' }).check();
    expect(await form.evaluate((f) => [...new FormData(f).keys()])).toEqual([]);
    expect(await form.evaluate((f) => [...f.elements].filter((e) => e.type === 'radio').length)).toBe(0); // radios are grouped by name but not form-owned
    // Native grouping: checking one radio unchecks the other, without script help.
    await page.getByRole('radio', { name: '09:30 with Dr. Park' }).check();
    await expect(page.getByRole('radio', { name: '09:30 with Dr. Kim' })).not.toBeChecked();
  });
});

test.describe('clinic: fails closed without JavaScript or before the module initializes', () => {
  async function expectNoEnabledSubmissionPath(page) {
    const state = await page.evaluate(() => {
      const form = document.getElementById('booking-form');
      const controls = [...document.querySelectorAll('#booking-form input, #booking-form button, #booking-form select, #booking-form textarea, input[type=radio]')];
      return {
        enabled: controls.filter((c) => !c.disabled).map((c) => c.id),
        submitters: [...form.querySelectorAll('button:not([type=button]), input[type=submit], input[type=image]')].filter((c) => !c.disabled).length,
        named: controls.filter((c) => c.type !== 'radio' && c.hasAttribute('name')).map((c) => c.id),
        formKeys: [...new FormData(form).keys()],
        action: form.getAttribute('action'),
        method: form.getAttribute('method'),
      };
    });
    expect(state).toEqual({ enabled: [], submitters: 0, named: [], formKeys: [], action: null, method: null });
  }

  async function attemptEverything(page, requests) {
    // Forced attempts on disabled controls must not navigate or send anything.
    await page.getByRole('button', { name: 'Review booking' }).click({ force: true, timeout: 1000 }).catch(() => {});
    await page.locator('#name').focus().catch(() => {});
    await page.keyboard.type('Sample Person');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(300);
    expect(requests).toEqual([]);
    expect(new URL(page.url()).search).toBe('');
    await expect(page.locator('#name')).toHaveValue('');
  }

  test('JavaScript disabled: explanation shown, nothing enabled, nothing sent', async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto(CLINIC);
    const requests = [];
    page.on('request', (r) => requests.push(r.url()));
    // Playwright's text matchers skip <noscript>, so read the rendered text directly.
    const rendered = await page.evaluate(() => document.querySelector('main').innerText);
    expect(rendered).toContain('This demo needs JavaScript');
    expect(rendered).toContain('stays unavailable');
    await expectNoEnabledSubmissionPath(page);
    await attemptEverything(page, requests);
    await context.close();
  });

  test('module not initialized (script blocked): nothing enabled, nothing sent', async ({ page }) => {
    await page.route('**/apps/clinic-booking/app.js', (route) => route.abort());
    const requests = [];
    await page.goto(CLINIC);
    page.on('request', (r) => requests.push(r.url()));
    await expect(page.locator('#init-note')).toBeVisible();
    await expect(page.locator('#init-note')).toContainText('unavailable');
    await expectNoEnabledSubmissionPath(page);
    await attemptEverything(page, requests);
  });

  test('after the module initializes the note is gone and controls are enabled', async ({ page }) => {
    await page.goto(CLINIC);
    await expect(page.locator('#init-note')).toBeHidden();
    await expect(page.getByRole('textbox', { name: 'Full name' })).toBeEnabled();
    await expect(page.getByRole('radio', { name: '09:30 with Dr. Kim' })).toBeEnabled();
    await expect(page.getByRole('button', { name: 'Review booking' })).toBeEnabled();
  });
});
test.describe('clinic: Ghost Mode (opt-in, intentionally broken demo)', () => {
  const toggle = (page) => page.getByRole('checkbox', { name: 'Enable Ghost Mode' });

  test('default mode is labeled as the fixed accessible design', async ({ page }) => {
    await page.goto(CLINIC);
    await expect(toggle(page)).not.toBeChecked();
    await expect(page.locator('#mode-banner')).toContainText('Default mode: fixed accessible design');
  });

  test('on: both same-time radios share one name; labeled intentional, not a baseline', async ({ page }) => {
    await page.goto(CLINIC);
    await toggle(page).check();
    await expect(page.locator('#mode-banner')).toContainText('Ghost Mode');
    await expect(page.locator('#mode-banner')).toContainText('intentionally');
    await expect(page.locator('#mode-banner')).toContainText('not a natural baseline');
    await expect(page.getByRole('radio', { name: '09:30', exact: true })).toHaveCount(2);
    await expect(page.getByRole('radio', { name: '09:30 with Dr. Kim' })).toHaveCount(0);
    // The doctor is only visual and sits outside the label.
    await expect(page.locator('.ghost-doctor:visible')).toHaveText(['Dr. Kim', 'Dr. Park']);
    // No ARIA is used to mask or alias the names.
    // Only the slot group carries role and legend naming (radiogroup); no control name is overridden.
    expect(await page.locator('form [aria-label], form [aria-labelledby], form [role]').evaluateAll((els) => els.map((e) => e.id))).toEqual(['slot-group']);
  });

  test('toggle off restores names and keeps the selection; round trip is stable', async ({ page }) => {
    await page.goto(CLINIC);
    await page.getByRole('radio', { name: '09:30 with Dr. Park' }).check();
    for (let i = 0; i < 3; i += 1) {
      await toggle(page).check();
      await expect(page.getByRole('radio', { name: '09:30', exact: true })).toHaveCount(2);
      await toggle(page).uncheck();
      await expect(page.getByRole('radio', { name: '09:30 with Dr. Kim' })).toHaveCount(1);
      await expect(page.getByRole('radio', { name: '09:30 with Dr. Park' })).toBeChecked();
    }
    await expect(page.locator('.ghost-doctor:visible')).toHaveCount(0);
    await expect(page.getByRole('radiogroup', { name: 'Appointment times at 09:30' })).toMatchAriaSnapshot(`
      - radiogroup "Appointment times at 09:30":
        - radio "09:30 with Dr. Kim"
        - radio "09:30 with Dr. Park" [checked]
    `);
  });

  test('keyboard works and focus is never trapped in Ghost Mode', async ({ page }) => {
    await page.goto(CLINIC);
    await toggle(page).focus();
    await page.keyboard.press('Space');
    await expect(toggle(page)).toBeChecked();
    await expect(toggle(page)).toBeFocused();
    const expected = await tabbableIds(page);
    expect(await tabOrder(page)).toEqual(expected);
    // Complete the flow with the ambiguous names, using the keyboard only.
    await page.getByRole('textbox', { name: 'Full name' }).fill(NAME);
    await page.getByRole('textbox', { name: 'Email address' }).fill(EMAIL);
    await page.getByRole('radio', { name: '09:30', exact: true }).first().focus();
    await page.keyboard.press('ArrowDown');
    await page.getByRole('button', { name: 'Review booking' }).focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('heading', { name: 'Review your booking' })).toBeFocused();
    await expect(page.getByRole('main')).toContainText('09:30 with Dr. Park');
  });

  test('toggling Ghost Mode in the error state keeps error links intact', async ({ page }) => {
    await page.goto(CLINIC);
    await page.getByRole('button', { name: 'Review booking' }).click();
    await toggle(page).check();
    await expect(page.getByRole('radiogroup', { name: 'Appointment times at 09:30' })).toHaveAttribute('aria-invalid', 'true');
    await toggle(page).uncheck();
    await expect(page.getByRole('radiogroup', { name: 'Appointment times at 09:30' })).toHaveAccessibleDescription('Error: Choose an appointment time.');
  });
});

test.describe('clinic: Ghost X-ray', () => {
  test('shows name, role and state, and agrees with the browser-computed names', async ({ page }) => {
    await page.goto(CLINIC);
    const name = page.locator('[data-xray-name]');
    const role = page.locator('[data-xray-role]');
    const state = page.locator('[data-xray-state]');
    for (const doctor of ['Dr. Kim', 'Dr. Park']) {
      const label = `09:30 with ${doctor}`;
      const radio = page.getByRole('radio', { name: label });
      await expect(radio).toHaveCount(1); // browser agrees the name is unique
      await radio.focus();
      await expect(name).toHaveText(label);
      await expect(role).toHaveText('radio');
      await expect(state).toHaveText('not checked, required');
      await page.keyboard.press('Space');
      await expect(state).toHaveText('checked, required');
    }
    await page.getByRole('textbox', { name: 'Email address' }).focus();
    await expect(name).toHaveText('Email address');
    await expect(role).toHaveText('textbox');
    await expect(state).toHaveText('required');
    await expect(page.locator('[data-xray-method]')).not.toContainText('approximation');
  });

  test('shows invalid state and description after a failed submit', async ({ page }) => {
    await page.goto(CLINIC);
    await page.getByRole('button', { name: 'Review booking' }).click();
    await page.getByRole('textbox', { name: 'Full name' }).focus();
    await expect(page.locator('[data-xray-state]')).toContainText('invalid');
    await expect(page.locator('[data-xray-state]')).toContainText('description: Error: Enter your full name');
  });

  test('X-ray reports a radio as required and the group, not the radio, as invalid', async ({ page }) => {
    await page.goto(CLINIC);
    await page.getByRole('button', { name: 'Review booking' }).click();
    await page.getByRole('link', { name: 'Choose an appointment time.' }).click();
    await expect(page.getByRole('radio', { name: '09:30 with Dr. Kim' })).toBeFocused();
    const state = page.locator('[data-xray-state]');
    await expect(state).toContainText('required');
    await expect(state).toContainText('group invalid');
    await expect(state).toContainText('group description: Error: Choose an appointment time.');
    await expect(state).not.toHaveText(/(^|, )invalid/);
  });
  test('in Ghost Mode the X-ray exposes the ambiguous (identical) names', async ({ page }) => {
    await page.goto(CLINIC);
    await page.getByRole('checkbox', { name: 'Enable Ghost Mode' }).check();
    const radios = page.getByRole('radio');
    await radios.nth(0).focus();
    await expect(page.locator('[data-xray-name]')).toHaveText('09:30');
    await radios.nth(1).focus();
    await expect(page.locator('[data-xray-name]')).toHaveText('09:30');
  });

  test('X-ray is not a live region and focusing does not announce', async ({ page }) => {
    await page.goto(CLINIC);
    expect(await page.locator('footer [aria-live], footer [role="status"], footer [role="alert"], footer output').count()).toBe(0);
    expect(await page.locator('[aria-live]:not([aria-live="off"])').count()).toBe(0);
  });
});

test.describe('clinic: axe', () => {
  test('default form, error, review and confirmation states have no violations', async ({ page }) => {
    await page.goto(CLINIC);
    await expectAxeClean(page);
    await page.getByRole('button', { name: 'Review booking' }).click();
    await expect(page.locator('#error-summary')).toBeVisible();
    await expectAxeClean(page);
    await fillValid(page);
    await page.getByRole('button', { name: 'Review booking' }).click();
    await expect(page.getByRole('heading', { name: 'Review your booking' })).toBeVisible();
    await expectAxeClean(page);
    await page.getByRole('button', { name: 'Confirm booking (demo)' }).click();
    await expect(page.getByRole('heading', { name: 'Booking confirmed (demo only)' })).toBeVisible();
    await expectAxeClean(page);
  });
});
