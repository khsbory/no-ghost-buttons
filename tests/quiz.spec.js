import { test, expect } from '@playwright/test';
import fc from 'fast-check';
import { QUIZ, expectAxeClean, tabOrder, tabbableIds, buttonBackgrounds, isOpaque } from './helpers.js';
import { QUESTIONS } from '../apps/haunted-quiz/questions.js';

const N = QUESTIONS.length;
const choice = (page, i) => page.locator('input[name="choice"]').nth(i);

/** Answer the current question with choice index `i` and press the single action button. */
async function check(page, i) {
  await choice(page, i).check();
  await page.getByRole('button', { name: 'Check answer' }).click();
}

test.describe('quiz: structure', () => {
  test('page conventions and reused template assets', async ({ page }) => {
    const loaded = [];
    page.on('response', (r) => loaded.push([new URL(r.url()).pathname, r.status()]));
    await page.goto(QUIZ);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page).toHaveTitle(/Haunted Quiz/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Haunted Quiz');
    for (const r of ['banner', 'navigation', 'main', 'contentinfo']) await expect(page.getByRole(r)).toHaveCount(1);
    const ok = loaded.filter(([, s]) => s === 200).map(([p]) => p);
    for (const p of ['/template/template.css', '/template/template.js', '/template/xray.js', '/template/a11y-name.js']) expect(ok).toContain(p);
    await expect(page.locator('link[rel="stylesheet"][href$="template/template.css"]')).toHaveCount(1);
    await expect(page.getByRole('contentinfo')).toContainText('not a screen reader');
  });

  test('has at least three questions and shows exactly one at a time', async ({ page }) => {
    expect(N).toBeGreaterThanOrEqual(3);
    await page.goto(QUIZ);
    await expect(page.getByRole('heading', { level: 2, name: `Question 1 of ${N}` })).toBeVisible();
    await expect(page.getByRole('group')).toHaveCount(1);
    await expect(page.getByRole('radio')).toHaveCount(4);
    await expect(page.getByRole('group', { name: QUESTIONS[0].text })).toBeVisible();
  });

  test('role/name/order snapshot of the first question', async ({ page }) => {
    await page.goto(QUIZ);
    const q = QUESTIONS[0];
    await expect(page.locator('#view-question')).toMatchAriaSnapshot(`
      - heading "Question 1 of ${N}" [level=2]
      - group "${q.text}":
        - radio "${q.choices[0]}"
        - radio "${q.choices[1]}"
        - radio "${q.choices[2]}"
        - radio "${q.choices[3]}"
      - paragraph:
        - button "Hint"
      - button "Check answer"
    `);
  });

  test('progressbar is named, has value and max, and updates', async ({ page }) => {
    await page.goto(QUIZ);
    const bar = page.getByRole('progressbar', { name: `Quiz progress: question 1 of ${N}` });
    await expect(bar).toBeVisible();
    await expect(bar).toHaveAttribute('max', String(N));
    await expect(bar).toHaveAttribute('value', '0');
    await check(page, 0);
    await expect(page.getByRole('progressbar', { name: `Quiz progress: question 1 of ${N}` })).toHaveAttribute('value', '1');
    await page.getByRole('button', { name: 'Next question' }).click();
    const bar2 = page.getByRole('progressbar', { name: `Quiz progress: question 2 of ${N}` });
    await expect(bar2).toHaveAttribute('value', '1');
  });

  test('native controls only: no role or aria-label overrides', async ({ page }) => {
    await page.goto(QUIZ);
    expect(await page.locator('main [role], main [aria-label], main [aria-labelledby]').count()).toBe(0);
    expect(await page.locator('[aria-invalid]').count()).toBe(0);
  });

  test('the status region exists before it is used and is empty', async ({ page }) => {
    await page.goto(QUIZ);
    const status = page.getByRole('status');
    await expect(status).toHaveCount(1);
    await expect(status).toHaveText('');
  });
});

test.describe('quiz: hint', () => {
  test('hint button toggles aria-expanded and the controlled text', async ({ page }) => {
    await page.goto(QUIZ);
    const hint = page.getByRole('button', { name: 'Hint' });
    await expect(hint).toHaveAttribute('aria-expanded', 'false');
    const controls = await hint.getAttribute('aria-controls');
    const panel = page.locator(`#${controls}`);
    await expect(panel).toBeHidden();
    await hint.click();
    await expect(hint).toHaveAttribute('aria-expanded', 'true');
    await expect(panel).toBeVisible();
    await expect(panel).toContainText(QUESTIONS[0].hint);
    await expect(page.locator('[data-xray-state]')).toContainText('expanded');
    await hint.click();
    await expect(hint).toHaveAttribute('aria-expanded', 'false');
    await expect(panel).toBeHidden();
  });

  test('hint works from the keyboard and keeps focus on the button', async ({ page }) => {
    await page.goto(QUIZ);
    const hint = page.getByRole('button', { name: 'Hint' });
    await hint.focus();
    await page.keyboard.press('Enter');
    await expect(hint).toHaveAttribute('aria-expanded', 'true');
    await expect(hint).toBeFocused();
    await page.keyboard.press('Space');
    await expect(hint).toHaveAttribute('aria-expanded', 'false');
    await expect(hint).toBeFocused();
  });

  test('hint does not change the answer or the score', async ({ page }) => {
    await page.goto(QUIZ);
    const q = QUESTIONS[0];
    await choice(page, q.correct).check();
    await page.getByRole('button', { name: 'Hint' }).click();
    await expect(choice(page, q.correct)).toBeChecked();
    await page.getByRole('button', { name: 'Check answer' }).click();
    await expect(page.getByRole('status')).toContainText('Correct!');
  });
});

test.describe('quiz: answering and feedback', () => {
  test('checking without a choice shows a linked error and does not advance', async ({ page }) => {
    await page.goto(QUIZ);
    await page.getByRole('button', { name: 'Check answer' }).click();
    const first = choice(page, 0);
    await expect(first).toBeFocused();
    await expect(first).toHaveAttribute('aria-invalid', 'true');
    await expect(first).toHaveAccessibleDescription('Error: Choose an answer before checking.');
    await expect(page.getByRole('heading', { level: 2, name: `Question 1 of ${N}` })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Check answer' })).toBeVisible();
    // Choosing clears the error state.
    await choice(page, 2).check();
    expect(await page.locator('[aria-invalid]').count()).toBe(0);
  });

  test('correct answer: immediate status, disabled choices, same button becomes Next', async ({ page }) => {
    await page.goto(QUIZ);
    const q = QUESTIONS[0];
    await choice(page, q.correct).check();
    const button = page.getByRole('button', { name: 'Check answer' });
    await button.focus();
    await page.keyboard.press('Enter');
    const status = page.getByRole('status');
    await expect(status).toContainText(`Correct! ${q.explanation}`);
    for (let i = 0; i < 4; i += 1) await expect(choice(page, i)).toBeDisabled();
    await expect(page.getByRole('radio', { name: new RegExp(`${q.choices[q.correct]}.*Correct answer`) })).toBeChecked();
    const next = page.getByRole('button', { name: 'Next question' });
    await expect(next).toBeVisible();
    await expect(next).toBeFocused(); // focus did not move: it is the same button
    await expect(page.getByRole('button', { name: 'Check answer' })).toHaveCount(0);
  });

  test('wrong answer: status names the correct answer; your choice is marked in text', async ({ page }) => {
    await page.goto(QUIZ);
    const q = QUESTIONS[0];
    const wrong = (q.correct + 1) % 4;
    await check(page, wrong);
    await expect(page.getByRole('status')).toContainText(`Not quite. The correct answer is ${q.choices[q.correct]}.`);
    await expect(page.getByRole('radio', { name: new RegExp(`${q.choices[wrong]}.*Your answer`) })).toBeChecked();
    await expect(page.getByRole('radio', { name: new RegExp(`${q.choices[q.correct]}.*Correct answer`) })).toBeDisabled();
  });

  test('next question: heading takes focus, status and hint reset, no going back', async ({ page }) => {
    await page.goto(QUIZ);
    await page.getByRole('button', { name: 'Hint' }).click();
    await check(page, 0);
    await page.getByRole('button', { name: 'Next question' }).click();
    const h = page.getByRole('heading', { level: 2, name: `Question 2 of ${N}` });
    await expect(h).toBeFocused();
    await expect(page.getByRole('group', { name: QUESTIONS[1].text })).toBeVisible();
    await expect(page.getByRole('status')).toHaveText('');
    await expect(page.getByRole('button', { name: 'Hint' })).toHaveAttribute('aria-expanded', 'false');
    for (let i = 0; i < 4; i += 1) {
      await expect(choice(page, i)).toBeEnabled();
      await expect(choice(page, i)).not.toBeChecked();
    }
    await expect(page.getByRole('heading', { name: `Question 1 of ${N}` })).toHaveCount(0);
  });

  test('last question button says See results', async ({ page }) => {
    await page.goto(QUIZ);
    for (let i = 0; i < N - 1; i += 1) {
      await check(page, 0);
      await page.getByRole('button', { name: 'Next question' }).click();
    }
    await check(page, 0);
    await expect(page.getByRole('button', { name: 'See results' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Next question' })).toHaveCount(0);
  });
});

test.describe('quiz: results and replay', () => {
  async function playAll(page, picks) {
    for (let i = 0; i < N; i += 1) {
      await check(page, picks[i]);
      await page.getByRole('button', { name: i === N - 1 ? 'See results' : 'Next question' }).click();
    }
  }

  test('final score, focus on Results heading, progress complete', async ({ page }) => {
    await page.goto(QUIZ);
    // First question right, rest wrong.
    const picks = QUESTIONS.map((q, i) => (i === 0 ? q.correct : (q.correct + 1) % 4));
    await playAll(page, picks);
    await expect(page.getByRole('heading', { level: 2, name: 'Results' })).toBeFocused();
    await expect(page.locator('#final-score')).toHaveText(`You scored 1 of ${N}.`);
    await expect(page.getByRole('progressbar', { name: 'Quiz progress: complete' })).toHaveAttribute('value', String(N));
    await expect(page.getByRole('radio')).toHaveCount(0);
    await expect(page.locator('#view-results')).toMatchAriaSnapshot(`
      - heading "Results" [level=2]
      - button "Play again"
    `);
  });

  test('perfect score and zero score', async ({ page }) => {
    await page.goto(QUIZ);
    await playAll(page, QUESTIONS.map((q) => q.correct));
    await expect(page.locator('#final-score')).toHaveText(`You scored ${N} of ${N}.`);
    await page.getByRole('button', { name: 'Play again' }).click();
    await playAll(page, QUESTIONS.map((q) => (q.correct + 1) % 4));
    await expect(page.locator('#final-score')).toHaveText(`You scored 0 of ${N}.`);
  });

  test('play again resets progress, score and focus', async ({ page }) => {
    await page.goto(QUIZ);
    await playAll(page, QUESTIONS.map((q) => q.correct));
    await page.getByRole('button', { name: 'Play again' }).click();
    await expect(page.getByRole('heading', { level: 2, name: `Question 1 of ${N}` })).toBeFocused();
    await expect(page.getByRole('progressbar', { name: `Quiz progress: question 1 of ${N}` })).toHaveAttribute('value', '0');
    await expect(page.getByRole('status')).toHaveText('');
    await playAll(page, QUESTIONS.map((q) => (q.correct + 1) % 4));
    await expect(page.locator('#final-score')).toHaveText(`You scored 0 of ${N}.`);
  });

  test('keyboard-only run through the whole quiz', async ({ page }) => {
    await page.goto(QUIZ);
    await page.getByRole('radio').first().focus();
    for (let i = 0; i < N; i += 1) {
      const q = QUESTIONS[i];
      await page.locator('input[name="choice"]').first().focus();
      if (q.correct === 0) await page.keyboard.press('Space');
      for (let k = 0; k < q.correct; k += 1) await page.keyboard.press('ArrowDown');
      await expect(choice(page, q.correct)).toBeChecked();
      await page.getByRole('button', { name: 'Check answer' }).focus();
      await page.keyboard.press('Enter');
      await expect(page.getByRole('status')).toContainText('Correct!');
      await page.keyboard.press('Enter'); // same button, now Next / See results
    }
    await expect(page.getByRole('heading', { level: 2, name: 'Results' })).toBeFocused();
    await expect(page.locator('#final-score')).toHaveText(`You scored ${N} of ${N}.`);
    await page.keyboard.press('Tab');
    await expect(page.getByRole('button', { name: 'Play again' })).toBeFocused();
  });

  test('UI score equals the model score for random answer sequences (property)', async ({ page }) => {
    await fc.assert(
      fc.asyncProperty(fc.array(fc.nat({ max: 3 }), { minLength: N, maxLength: N }), async (picks) => {
        await page.goto(QUIZ);
        await playAll(page, picks);
        const expected = picks.filter((c, i) => c === QUESTIONS[i].correct).length;
        await expect(page.locator('#final-score')).toHaveText(`You scored ${expected} of ${N}.`);
      }),
      { numRuns: 6 },
    );
  });
});

test.describe('quiz: brand, keyboard, privacy, X-ray', () => {
  test('No Ghost Buttons: all buttons opaque in every state', async ({ page }) => {
    await page.goto(QUIZ);
    const verify = async () => {
      const bs = await buttonBackgrounds(page);
      expect(bs.length).toBeGreaterThan(0);
      for (const b of bs) expect(isOpaque(b.bg), `${b.text}: ${b.bg}`).toBe(true);
    };
    await verify();
    await check(page, 0);
    await verify();
    for (let i = 0; i < N; i += 1) {
      await page.locator('#action-button').click();
      if (i < N - 1) await check(page, 0);
    }
    await verify();
  });

  test('tab order equals DOM order and does not trap', async ({ page }) => {
    await page.goto(QUIZ);
    expect(await tabOrder(page)).toEqual(await tabbableIds(page));
    await choice(page, 0).check();
    await page.getByRole('button', { name: 'Check answer' }).click();
    expect(await tabOrder(page)).toEqual(await tabbableIds(page));
  });

  test('no network except static GETs, no storage', async ({ page }) => {
    const requests = [];
    page.on('request', (r) => requests.push({ method: r.method(), url: r.url() }));
    await page.goto(QUIZ);
    await check(page, 0);
    expect(requests.every((r) => r.method === 'GET' && r.url.startsWith('http://127.0.0.1:4173/'))).toBe(true);
    expect(await page.evaluate(() => localStorage.length + sessionStorage.length + document.cookie.length)).toBe(0);
  });

  test('X-ray shows name, role and state for radio, hint button and progressbar', async ({ page }) => {
    await page.goto(QUIZ);
    const name = page.locator('[data-xray-name]');
    const role = page.locator('[data-xray-role]');
    const state = page.locator('[data-xray-state]');
    await choice(page, 1).focus();
    await expect(name).toHaveText(QUESTIONS[0].choices[1]);
    await expect(role).toHaveText('radio');
    await expect(state).toHaveText('not checked');
    await page.getByRole('button', { name: 'Hint' }).focus();
    await expect(name).toHaveText('Hint');
    await expect(role).toHaveText('button');
    await expect(state).toHaveText('collapsed');
    // Progress is not focusable; check the computation directly.
    const info = await page.evaluate(async () => {
      const { computeAccessibleName, getRole, getState } = await import('/template/template.js');
      const el = document.getElementById('quiz-progress');
      return { ...computeAccessibleName(el), role: getRole(el), state: getState(el) };
    });
    expect(info).toMatchObject({ name: `Quiz progress: question 1 of ${N}`, approximate: false, role: 'progressbar' });
    expect(info.state).toEqual([`value 0 of ${N}`]);
  });
});

test.describe('quiz: axe', () => {
  test('question, hint open, error, feedback and results states have no violations', async ({ page }) => {
    await page.goto(QUIZ);
    await expectAxeClean(page);
    await page.getByRole('button', { name: 'Hint' }).click();
    await expectAxeClean(page);
    await page.getByRole('button', { name: 'Check answer' }).click(); // error state
    await expect(choice(page, 0)).toHaveAttribute('aria-invalid', 'true');
    await expectAxeClean(page);
    await check(page, 0);
    await expect(page.getByRole('status')).not.toHaveText('');
    await expectAxeClean(page);
    for (let i = 0; i < N; i += 1) {
      await page.locator('#action-button').click();
      if (i < N - 1) await check(page, 1);
    }
    await expect(page.getByRole('heading', { level: 2, name: 'Results' })).toBeVisible();
    await expectAxeClean(page);
  });
});
