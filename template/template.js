// Shared page conventions for every demo page.
//
// Page contract (see template/index.html):
//   <a class="skip-link" href="#main">Skip to main content</a>   first focusable element
//   <header class="site-header">  banner, with <nav aria-label="...">
//   <main id="main" tabindex="-1"> exactly one h1
//   <footer data-xray>            contentinfo, filled by the Ghost X-ray
//
// Keyboard/focus conventions:
//   - Use native controls only. Never remove focus outlines. Never trap focus.
//   - After a step change, move focus to the new step's heading (focusHeading) so the
//     next step is announced by the browser, and keep DOM order equal to tab order.
import { mountXray } from './xray.js';

export { computeAccessibleName, getRole, getState } from './a11y-name.js';
export { mountXray } from './xray.js';

/** Create an element. Children that are strings become text nodes (never HTML). */
export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs ?? {})) {
    if (v === false || v === null || v === undefined) continue;
    if (k === 'text') el.textContent = v;
    else if (k === 'class') el.className = v;
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of children.flat()) {
    if (c === null || c === undefined || c === false) continue;
    el.append(typeof c === 'string' ? document.createTextNode(c) : c);
  }
  return el;
}

/** Move focus to a heading (or any element) that is a programmatic focus target. */
export function focusHeading(el) {
  if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1');
  el.focus();
}

function wireSkipLink() {
  const skip = document.querySelector('a.skip-link');
  const main = document.getElementById('main');
  if (!skip || !main) return;
  skip.addEventListener('click', (e) => {
    e.preventDefault();
    focusHeading(main);
  });
}

/** Wire the page conventions. Safe to call once per page. */
export function initPage({ xray = true } = {}) {
  wireSkipLink();
  const footer = document.querySelector('footer[data-xray]');
  if (xray && footer) return { xray: mountXray(footer) };
  return { xray: null };
}
