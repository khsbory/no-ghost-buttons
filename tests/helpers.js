import AxeBuilder from '@axe-core/playwright';
import { expect } from '@playwright/test';

export const SRC = 'http://127.0.0.1:4173/';
export const SUB = 'http://127.0.0.1:4174/kiroween2026/';

export const CLINIC = `${SRC}apps/clinic-booking/index.html`;
export const QUIZ = `${SRC}apps/haunted-quiz/index.html`;
export const PORTAL = SRC;
export const TEMPLATE = `${SRC}template/index.html`;

/** Run axe with WCAG A/AA tags. Returns violations so failures list rule ids. */
export async function axeViolations(page) {
  const r = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
    .analyze();
  return r.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.map((n) => n.target.join(' ')) }));
}

export async function expectAxeClean(page) {
  expect(await axeViolations(page)).toEqual([]);
}

const DESCRIBE = `
  const describe = (el) => el.tagName.toLowerCase() + '#' + (el.id || '') + '@' + [...document.querySelectorAll('*')].indexOf(el);
`;

/** Press Tab until focus leaves the document, repeats, or `max` presses. Returns focused element descriptors. */
export async function tabOrder(page, max = 60) {
  await page.evaluate(() => {
    // Reset the sequential focus start point to the top of the document.
    const s = document.createElement('span');
    s.tabIndex = -1;
    document.body.prepend(s);
    s.focus();
    s.remove();
    window.scrollTo(0, 0);
  });
  const seen = [];
  for (let i = 0; i < max; i += 1) {
    await page.keyboard.press('Tab');
    const d = await page.evaluate(`(() => { ${DESCRIBE}
      const el = document.activeElement;
      if (!el || el === document.body || el === document.documentElement) return null;
      return describe(el); })()`);
    if (d === null || seen.includes(d)) break;
    seen.push(d);
  }
  return seen;
}

/** Tab stops in DOM order. A radio group contributes one stop (checked one, else the first). */
export async function tabbableIds(page) {
  return page.evaluate(`(() => { ${DESCRIBE}
    const stops = [...document.querySelectorAll('a[href], button, input, select, textarea, summary, [tabindex="0"]')]
      .filter((el) => !el.disabled && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden');
    const seenGroups = new Set();
    return stops.filter((el) => {
      if (el.type !== 'radio' || !el.name) return true;
      const key = (el.form ? 'f' : 'd') + ':' + el.name;
      if (seenGroups.has(key)) return false;
      seenGroups.add(key);
      return true;
    }).map((el) => {
      if (el.type === 'radio' && el.name) {
        const group = stops.filter((r) => r.type === 'radio' && r.name === el.name && r.form === el.form);
        return describe(group.find((r) => r.checked) ?? group[0]);
      }
      return describe(el);
    }); })()`);
}
/** Computed backgrounds of every visible button: Brand rule "No Ghost Buttons". */
export async function buttonBackgrounds(page) {
  return page.evaluate(() =>
    [...document.querySelectorAll('button')]
      .filter((b) => b.getClientRects().length > 0)
      .map((b) => ({ text: b.textContent.trim(), bg: getComputedStyle(b).backgroundColor, border: getComputedStyle(b).borderTopWidth })),
  );
}

export function isOpaque(bg) {
  // rgb(r, g, b) is opaque; rgba(...,0) is transparent.
  const m = bg.match(/rgba?\(([^)]+)\)/);
  if (!m) return false;
  const parts = m[1].split(/[ ,/]+/).filter(Boolean);
  return parts.length < 4 || Number(parts[3]) === 1;
}
