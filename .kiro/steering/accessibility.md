# Accessibility steering

- Use native, keyboard-operable controls (input, button, select, label, fieldset/legend). No redundant ARIA (no role on elements that already have it).
- Every control has a meaningful accessible name. Same-time doctors must be distinguished by name (time AND doctor in each name).
- Error text is linked to its field with aria-describedby; fields set aria-invalid only when in error.
- No focus traps; DOM order equals reading and tab order.
- Test accessible role/name/order with Playwright toMatchAriaSnapshot. Do not claim to test synthetic screen-reader speech.

## Severity scale (ghost report)
1 serious, 2 moderate, 3 minor, 4 informational. Findings that exist before this work are documented as pre-existing, not fixed here.

## Scope
Report only. No auto-fixing. Nothing remote: no push, deploy, publish, accounts or payments.
