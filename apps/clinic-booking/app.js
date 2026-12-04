import { initPage, h, focusHeading } from '../../template/template.js';
import { SLOTS, slotLabel, validateBooking, errorOrder, problemsHeading } from './logic.js';

initPage();

const $ = (id) => document.getElementById(id);
const form = $('booking-form');
const fields = { name: $('name'), email: $('email') };
const radios = SLOTS.map((s) => $(`slot-${s.id}`));
const errorEls = { name: $('name-error'), email: $('email-error'), slot: $('slot-error') };
const views = { form: $('view-form'), review: $('view-review'), done: $('view-done') };
const summary = $('error-summary');
const toggle = $('ghost-toggle');

const MODE_TEXT = {
  default: 'Default mode: fixed accessible design. Each 09:30 choice names both the time and the doctor.',
  ghost:
    'Ghost Mode is on: intentionally demonstrated, not a natural baseline and not measured. Both 09:30 choices now have the same accessible name "09:30"; the doctor is shown only visually. Turn Ghost Mode off to restore the names.',
};

/** Names of the two same-time choices depend only on the mode. Selection is untouched. */
function applyMode(ghost) {
  SLOTS.forEach((slot, i) => {
    const row = radios[i].closest('.slot');
    row.querySelector('.slot-text').textContent = slotLabel(slot, ghost);
    row.querySelector('.ghost-doctor').hidden = !ghost;
  });
  const banner = $('mode-banner');
  banner.textContent = ghost ? MODE_TEXT.ghost : MODE_TEXT.default;
  banner.classList.toggle('ghost', ghost);
}

function readForm() {
  const checked = radios.find((r) => r.checked);
  return { name: fields.name.value, email: fields.email.value, slot: checked ? checked.value : '' };
}

function showView(name) {
  for (const [k, el] of Object.entries(views)) el.hidden = k !== name;
}

function setInvalid(el, errorEl) {
  el.setAttribute('aria-invalid', 'true');
  el.setAttribute('aria-describedby', errorEl.id);
}

function clearErrors() {
  for (const el of [...Object.values(fields), ...radios]) {
    el.removeAttribute('aria-invalid');
    el.removeAttribute('aria-describedby');
  }
  for (const p of Object.values(errorEls)) {
    p.hidden = true;
    p.textContent = '';
  }
  summary.hidden = true;
  $('error-list').replaceChildren();
}

function renderErrors(errors) {
  clearErrors();
  const keys = errorOrder(errors);
  const targets = { name: fields.name, email: fields.email, slot: radios[0] };
  for (const key of keys) {
    errorEls[key].textContent = `Error: ${errors[key]}`;
    errorEls[key].hidden = false;
    if (key === 'slot') radios.forEach((r) => setInvalid(r, errorEls.slot));
    else setInvalid(fields[key], errorEls[key]);
    const link = h('a', { href: `#${targets[key].id}`, text: errors[key] });
    link.addEventListener('click', (e) => {
      e.preventDefault();
      targets[key].focus();
    });
    $('error-list').append(h('li', {}, link));
  }
  $('error-summary-title').textContent = problemsHeading(keys.length);
  summary.hidden = false;
  focusHeading($('error-summary-title'));
}

function showReview(data) {
  const slot = SLOTS.find((s) => s.id === data.slot);
  $('review-name').textContent = data.name.trim();
  $('review-email').textContent = data.email.trim();
  // The review always spells out time and doctor, whatever the mode.
  $('review-slot').textContent = slotLabel(slot, false);
  showView('review');
  focusHeading($('review-title'));
}

function editField(target) {
  clearErrors();
  showView('form');
  target.focus();
}

form.addEventListener('submit', (e) => {
  e.preventDefault(); // demo only: nothing is ever submitted
  const data = readForm();
  const errors = validateBooking(data);
  if (errorOrder(errors).length) renderErrors(errors);
  else {
    clearErrors();
    showReview(data);
  }
});

$('edit-name').addEventListener('click', () => editField(fields.name));
$('edit-email').addEventListener('click', () => editField(fields.email));
$('edit-slot').addEventListener('click', () => editField(radios.find((r) => r.checked) ?? radios[0]));

$('confirm-button').addEventListener('click', () => {
  const data = readForm();
  const slot = SLOTS.find((s) => s.id === data.slot);
  $('done-text').textContent = `Booked: ${data.name.trim()}, ${slotLabel(slot, false)}.`;
  showView('done');
  focusHeading($('done-title'));
});

$('restart-button').addEventListener('click', () => {
  form.reset();
  for (const r of radios) r.checked = false; // radios are not form-owned, so reset() skips them
  clearErrors();
  showView('form');
  focusHeading($('form-title'));
});

toggle.addEventListener('change', () => applyMode(toggle.checked));
toggle.checked = false;
applyMode(false);

// Fail closed: the controls ship disabled and are enabled only after every listener above is installed.
for (const el of [fields.name, fields.email, ...radios, $('review-button')]) el.disabled = false;
$('init-note').hidden = true;