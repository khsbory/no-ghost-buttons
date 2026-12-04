# Spec: Clinic Booking demo (stage 3, slice 2)

Entry: `apps/clinic-booking/index.html`. Reuses `template/` (CSS, `initPage`, Ghost X-ray). Fictional data only. No backend, no storage, no real submission.

## Requirements
1. Fields: full name (text), email address (email), appointment (native `fieldset` with legend "Appointment times at 09:30", `role="radiogroup"` named by that legend, and exactly two native radios).
2. Radio names include time AND doctor: "09:30 with Dr. Kim", then "09:30 with Dr. Park". Names come from native labels. No `aria-label`, `aria-labelledby` or `role` overrides in default mode.
3. Submit ("Review booking") validates. Invalid: an error summary appears and receives focus, each failing field has `aria-invalid="true"` and `aria-describedby` pointing at its visible error text. The appointment error is on the radiogroup, not on the individual radios. Valid fields have neither attribute. Required is `aria-required="true"` on the two textboxes and the radiogroup; there is no native `required` (the form is `novalidate`).
4. Valid: a review step shows name, email and appointment in a summary list. Focus moves to the review heading. Each row has an edit button with a unique name ("Edit name", "Edit email", "Edit appointment") that returns to the form with values kept and focuses that field.
5. "Confirm booking (demo)" shows a confirmation heading (focused) stating that nothing was sent or stored. "Start a new booking" returns to an empty form.
6. No real submission: no form `action`, no network request other than static GETs, no storage.
7. Modes: default is the fixed accessible design. Opt-in "Enable Ghost Mode" (a native checkbox) is a deliberately broken same-time naming demo: both radios get the accessible name "09:30" (the doctor is shown visually next to the radio, outside the label). The banner says it is intentionally demonstrated and not a natural baseline. Turning it off restores the names and keeps the selection. Focus and keyboard are never trapped. No ARIA is used to mask names.
8. Ghost X-ray shows the focused control's name, role and state; its name for each radio agrees with the browser-computed name (Playwright `getByRole`).
9. axe finds no violations in default form, error, review and confirmation states.

## Invariants (property tests, `tests/clinic.properties.spec.js`)
- Default labels: always exactly two, pairwise distinct, each containing the time and a doctor.
- Ghost labels collide by design; toggling any sequence leaves labels dependent only on the final mode (no hysteresis).
- Validation: valid input gives no errors; each missing field gives exactly its own error; error order is name, email, slot.
- Email: strings without "@" or with whitespace are rejected; constructed `local@domain.tld` accepted.

## Tests
`tests/clinic.spec.js`, `tests/clinic.properties.spec.js`.

## Tasks
- [x] Spec and tests written first
- [x] RED captured (`kiro-logs/stage3-s2-red.*`)
- [x] GREEN captured (`kiro-logs/stage3-s2-green.*`)
