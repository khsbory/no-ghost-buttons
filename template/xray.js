// Ghost X-ray: a sighted-view footer that shows the focused element's accessible name,
// semantic role and pertinent state. It is NOT a screen reader: it produces no speech and has
// no live region, so nothing is announced when focus moves. It only updates visible text.
import { computeAccessibleName, getRole, getState } from './a11y-name.js';

const IDLE = 'Move focus to a control to inspect it.';

function row(dl, label, key) {
  const dt = document.createElement('dt');
  dt.textContent = label;
  const dd = document.createElement('dd');
  dd.dataset[key] = '';
  dl.append(dt, dd);
  return dd;
}

/**
 * Fill `footer` (a <footer> element, the page's single contentinfo landmark) with the X-ray.
 * Returns { refresh, destroy }.
 */
export function mountXray(footer, doc = document) {
  footer.classList.add('xray');
  footer.replaceChildren();

  const h = doc.createElement('h2');
  h.id = 'xray-title';
  h.textContent = 'Ghost X-ray (not a screen reader)';

  const intro = doc.createElement('p');
  intro.textContent =
    'A sighted-view aid. It shows what the focused control exposes (accessible name, role, state) as plain text. It never speaks and never announces.';

  const toggleLabel = doc.createElement('label');
  const toggle = doc.createElement('input');
  toggle.type = 'checkbox';
  toggle.id = 'xray-toggle';
  toggle.checked = true;
  toggleLabel.append(toggle, ' Show X-ray details');

  const body = doc.createElement('div');
  body.id = 'xray-body';
  const dl = doc.createElement('dl');
  const idle = doc.createElement('p');
  idle.dataset.xrayIdle = '';
  idle.textContent = IDLE;
  const nameDd = row(dl, 'Accessible name', 'xrayName');
  const roleDd = row(dl, 'Role', 'xrayRole');
  const stateDd = row(dl, 'State', 'xrayState');
  const methodDd = row(dl, 'Computed by', 'xrayMethod');
  dl.hidden = true;
  body.append(idle, dl);

  footer.append(h, intro, toggleLabel, body);

  const set = (node, text) => {
    if (node.textContent !== text) node.textContent = text;
  };

  function refresh() {
    const el = doc.activeElement;
    if (!el || el === doc.body || el === doc.documentElement) {
      idle.hidden = false;
      dl.hidden = true;
      return;
    }
    idle.hidden = true;
    dl.hidden = false;
    const { name, method, approximate } = computeAccessibleName(el);
    const tag = `<${el.localName}${el.localName === 'input' ? ` type=${el.type}` : ''}>`;
    set(nameDd, name || '(no accessible name)');
    set(roleDd, getRole(el));
    const state = getState(el);
    set(stateDd, state.length ? state.join(', ') : 'none');
    set(
      methodDd,
      approximate
        ? `approximation: ${tag} is not a supported control type (${method})`
        : `${tag} supported control: ${method}`,
    );
  }

  let queued = false;
  const schedule = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      refresh();
    });
  };

  const onFocus = () => schedule();
  doc.addEventListener('focusin', onFocus);
  doc.addEventListener('focusout', onFocus);
  doc.addEventListener('change', onFocus);
  doc.addEventListener('click', onFocus);
  doc.addEventListener('keyup', onFocus);
  // Names and states can change without a focus change (for example a mode toggle).
  const observer = new MutationObserver((records) => {
    if (records.every((r) => footer.contains(r.target))) return;
    schedule();
  });
  observer.observe(doc.body, { subtree: true, childList: true, characterData: true, attributes: true });

  toggle.addEventListener('change', () => {
    body.hidden = !toggle.checked;
  });

  refresh();
  return {
    refresh,
    destroy() {
      observer.disconnect();
      for (const t of ['focusin', 'focusout', 'change', 'click', 'keyup']) doc.removeEventListener(t, onFocus);
    },
  };
}
