# Spec: shared template, Ghost X-ray, portal, static build (stage 3, slice 1)

Applies `.kiro/steering/accessibility.md`. Report only, local only.

## Requirements
1. `template/` holds reusable vanilla HTML/CSS/JS: `template.css` (common styles, "No Ghost Buttons" branding, visible focus), `template.js` (skip link, landmark and focus conventions, X-ray mount), `a11y-name.js` (accessible name, role and state computation), `xray.js` (display), and `index.html` (skeleton example).
2. Page convention: skip link is the first focusable element and moves focus to `main#main`. Landmarks: one banner, one navigation, one main, one contentinfo. One `h1`. `lang` and `title` set.
3. No Ghost Buttons: every `button` has a non-transparent background and a visible label.
4. Ghost X-ray lives in the page `footer`, is labeled "not a screen reader", shows the focused element's accessible name, role and pertinent state, has no live region (never announces), and never traps focus.
5. X-ray names come from a real accessible-name computation (aria-labelledby, aria-label, native labels, legend, content, alt, title). Supported controls: button, a[href], input, select, textarea, fieldset, progress, summary, headings, img. Other elements are shown as "approximation".
6. Both apps import the real template assets (`template/template.css`, `template/template.js`) by relative URL.
7. Root `index.html` is a portal with clearly named links to both apps and the template skeleton. Root `LICENSE` is MIT, 2026 Hyongsop Kim.
8. `npm run build` writes `dist/` (ignored) with relative links only. It works under a subpath (tested at `/kiroween2026/`).
9. `npm test` runs everything. `npm run ghost-report` writes a reviewable report in `kiro-logs/` (ignored). Legacy `tests/slots.spec.js` still passes unchanged.

## Out of scope
Auto-fixing, remote actions, real data.

## Tests
`tests/template.spec.js`, `tests/portal.spec.js`, `tests/build.spec.js`.

## Tasks
- [x] Spec and tests written first
- [x] RED captured (`kiro-logs/stage3-s1-red.*`)
- [x] GREEN captured (`kiro-logs/stage3-s1-green.*`)

Note: the slice 1 RED and GREEN gates excluded three tests that need the apps (open each app, subpath and only, dist contains). They are green in the full run (kiro-logs/stage3-full.*) once slices 2 and 3 exist.
