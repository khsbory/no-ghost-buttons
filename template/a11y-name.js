// Accessible name, role and state computation for the Ghost X-ray.
// A compact implementation of the main steps of the W3C "Accessible Name and Description
// Computation" for the controls listed in SUPPORTED. Any other element is computed with the
// same steps but is reported with `approximate: true`. Not a screen reader: no speech, no
// browser accessibility tree. Pseudo-element (::before/::after) content is not included.

const SUPPORTED_SELECTOR = [
  'button',
  'a[href]',
  'input',
  'select',
  'textarea',
  'fieldset',
  'progress',
  'summary',
  'h1,h2,h3,h4,h5,h6',
  'img',
].join(',');

/** Roles whose name may come from their content. */
const NAME_FROM_CONTENT = new Set(['button', 'link', 'heading', 'summary', 'legend', 'option', 'tab', 'menuitem', 'checkbox', 'radio']);

export function isSupported(el) {
  return el.matches(SUPPORTED_SELECTOR);
}

const BUTTON_INPUT_TYPES = new Set(['button', 'submit', 'reset', 'image']);

export function getRole(el) {
  const explicit = el.getAttribute('role')?.trim().split(/\s+/)[0];
  if (explicit) return explicit;
  const tag = el.localName;
  switch (tag) {
    case 'a':
      return el.hasAttribute('href') ? 'link' : 'generic';
    case 'button':
      return 'button';
    case 'select':
      return el.multiple || el.size > 1 ? 'listbox' : 'combobox';
    case 'textarea':
      return 'textbox';
    case 'fieldset':
      return 'group';
    case 'progress':
      return 'progressbar';
    case 'summary':
      return 'button';
    case 'img':
      return el.getAttribute('alt') === '' ? 'presentation' : 'img';
    case 'main':
      return 'main';
    case 'nav':
      return 'navigation';
    case 'output':
      return 'status';
    case 'ul':
    case 'ol':
      return 'list';
    case 'li':
      return 'listitem';
    case 'input': {
      const t = (el.getAttribute('type') || 'text').toLowerCase();
      if (BUTTON_INPUT_TYPES.has(t)) return 'button';
      if (t === 'checkbox') return 'checkbox';
      if (t === 'radio') return 'radio';
      if (t === 'range') return 'slider';
      if (t === 'number') return 'spinbutton';
      if (t === 'search') return 'searchbox';
      if (t === 'hidden') return 'none';
      return 'textbox';
    }
    default:
      if (/^h[1-6]$/.test(tag)) return 'heading';
      if (tag === 'header' || tag === 'footer') return tag === 'header' ? 'banner' : 'contentinfo';
      if (tag === 'section' && (el.hasAttribute('aria-label') || el.hasAttribute('aria-labelledby'))) return 'region';
      return 'generic';
  }
}

function isHidden(el) {
  if (el.hidden || el.getAttribute('aria-hidden') === 'true') return true;
  const cs = getComputedStyle(el);
  return cs.display === 'none' || cs.visibility === 'hidden';
}

function clean(s) {
  return s.replace(/\s+/g, ' ').trim();
}

function textOfChildren(el, ctx) {
  let out = '';
  for (const node of el.childNodes) {
    if (node.nodeType === Node.TEXT_NODE) {
      out += node.textContent;
    } else if (node.nodeType === Node.ELEMENT_NODE) {
      const inner = alt(node, { ...ctx, fromContent: true });
      if (!inner) continue;
      const inline = getComputedStyle(node).display.startsWith('inline');
      out += inline ? inner : ` ${inner} `;
    }
  }
  return out;
}

function labelsOf(el) {
  return el.labels ? [...el.labels] : [];
}

/** Text alternative of one node. `ctx.root` is the element being named. */
function alt(el, ctx) {
  const { root, byLabelledby, visited } = ctx;
  if (visited.has(el)) return '';
  visited.add(el);
  try {
    if (isHidden(el) && !byLabelledby && el !== root) return '';
    if (!el.matches) return '';

    // 2B aria-labelledby (not when already following one)
    if (!byLabelledby || el === root) {
      const ids = el.getAttribute('aria-labelledby')?.trim().split(/\s+/).filter(Boolean) ?? [];
      if (ids.length && !ctx.skipLabelledby) {
        const parts = ids
          .map((id) => el.ownerDocument.getElementById(id))
          .filter(Boolean)
          .map((ref) => alt(ref, { ...ctx, byLabelledby: true, fromContent: true, visited: new Set([...visited].filter((v) => v === el)) }));
        const joined = clean(parts.join(' '));
        if (joined) return joined;
      }
    }

    // 2C aria-label
    const ariaLabel = clean(el.getAttribute('aria-label') ?? '');
    if (ariaLabel) return ariaLabel;

    // 2D native text alternative
    const tag = el.localName;
    if (tag === 'input') {
      const t = (el.getAttribute('type') || 'text').toLowerCase();
      if (el === root || !ctx.fromContent) {
        const fromLabels = clean(labelsOf(el).map((l) => alt(l, { ...ctx, fromContent: true, labelFor: el })).join(' '));
        if (fromLabels && !BUTTON_INPUT_TYPES.has(t)) return fromLabels;
      }
      if (t === 'button' || t === 'submit' || t === 'reset') {
        const v = clean(el.value || '');
        if (v) return v;
        return t === 'submit' ? 'Submit' : t === 'reset' ? 'Reset' : '';
      }
      if (t === 'image') return clean(el.getAttribute('alt') ?? '') || 'Submit';
      if (ctx.fromContent && el !== root) return clean(el.value ?? ''); // embedded textbox contributes its value
    } else if (tag === 'select' || tag === 'textarea' || tag === 'progress' || tag === 'meter') {
      if (el === root) {
        const fromLabels = clean(labelsOf(el).map((l) => alt(l, { ...ctx, fromContent: true, labelFor: el })).join(' '));
        if (fromLabels) return fromLabels;
      } else if (ctx.fromContent) {
        return tag === 'textarea' ? clean(el.value) : '';
      }
    } else if (tag === 'button') {
      if (el === root) {
        const fromLabels = clean(labelsOf(el).map((l) => alt(l, { ...ctx, fromContent: true, labelFor: el })).join(' '));
        if (fromLabels) return fromLabels;
      }
    } else if (tag === 'fieldset') {
      const legend = [...el.children].find((c) => c.localName === 'legend');
      if (legend) {
        const l = clean(textOfChildren(legend, { ...ctx, fromContent: true }));
        if (l) return l;
      }
    } else if (tag === 'img' || tag === 'area') {
      const a = el.getAttribute('alt');
      if (a !== null) return clean(a);
    }

    // 2E embedded controls inside a label are handled above; skip the labelled control itself.
    if (ctx.labelFor && el === ctx.labelFor) return '';

    // 2F name from content
    const role = getRole(el);
    const allowContent = ctx.fromContent || NAME_FROM_CONTENT.has(role) || tag === 'label';
    if (allowContent) {
      const text = clean(textOfChildren(el, { ...ctx, fromContent: true }));
      if (text) return text;
    }

    // 2I tooltip, then placeholder as a last resort for text fields
    const title = clean(el.getAttribute('title') ?? '');
    if (title) return title;
    if (el === root && (tag === 'input' || tag === 'textarea')) {
      const ph = clean(el.getAttribute('placeholder') ?? '');
      if (ph) return ph;
    }
    return '';
  } finally {
    visited.delete(el);
  }
}

export function computeAccessibleName(el) {
  const ctx = { root: el, byLabelledby: false, fromContent: false, visited: new Set() };
  const name = alt(el, ctx);
  const approximate = !isSupported(el);
  const refs = (el.getAttribute('aria-labelledby') ?? '').split(/\s+/).filter((id) => id && el.ownerDocument.getElementById(id));
  let method = 'none (no accessible name)';
  if (name) {
    if (refs.length) method = 'aria-labelledby';
    else if (clean(el.getAttribute('aria-label') ?? '')) method = 'aria-label';
    else method = 'native label, legend, alt, content or title';
  }
  return { name, method, approximate };
}
/** Pertinent state as short human-readable tokens. */
export function getState(el) {
  const s = [];
  const role = getRole(el);
  const tag = el.localName;
  if (tag === 'input' && (role === 'radio' || role === 'checkbox')) s.push(el.checked ? 'checked' : 'not checked');
  if (el.getAttribute('role') && el.hasAttribute('aria-checked')) s.push(`aria-checked=${el.getAttribute('aria-checked')}`);
  if (el.hasAttribute('aria-expanded')) s.push(el.getAttribute('aria-expanded') === 'true' ? 'expanded' : 'collapsed');
  if (el.hasAttribute('aria-pressed')) s.push(`pressed=${el.getAttribute('aria-pressed')}`);
  // A native radio takes required/invalid from its named radiogroup, which carries the attributes.
  const group = role === 'radio' && tag === 'input' ? el.closest('[role="radiogroup"]') : null;
  if (el.getAttribute('aria-invalid') === 'true') s.push('invalid');
  else if (group?.getAttribute('aria-invalid') === 'true') s.push('group invalid');
  if (el.required || el.getAttribute('aria-required') === 'true' || group?.getAttribute('aria-required') === 'true') s.push('required');
  if (el.disabled || el.getAttribute('aria-disabled') === 'true') s.push('disabled');
  if (el.readOnly) s.push('read-only');
  if (tag === 'progress') {
    const max = el.max || 1;
    s.push(`value ${el.hasAttribute('value') ? el.value : 'indeterminate'} of ${max}`);
  }
  if (tag === 'details' || (tag === 'summary' && el.parentElement?.localName === 'details')) {
    s.push(el.parentElement.open || el.open ? 'expanded' : 'collapsed');
  }
  if (el.hasAttribute('aria-describedby')) {
    const text = clean(
      el
        .getAttribute('aria-describedby')
        .split(/\s+/)
        .map((id) => el.ownerDocument.getElementById(id)?.textContent ?? '')
        .join(' '),
    );
    if (text) s.push(`description: ${text}`);
  } else if (group?.hasAttribute('aria-describedby')) {
    const text = clean(
      group
        .getAttribute('aria-describedby')
        .split(/\s+/)
        .map((id) => el.ownerDocument.getElementById(id)?.textContent ?? '')
        .join(' '),
    );
    if (text) s.push(`group description: ${text}`);
  }
  return s;
}
