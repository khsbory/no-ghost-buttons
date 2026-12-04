# No Ghost Buttons

Kiroween 2026, Skeleton Crew entry.

Author: Hyongsop Kim

No Ghost Buttons is a small accessibility skeleton and two demo apps built on it. The primary "ghost" metaphor is about controls that are missing from the accessibility tree in a useful way: missing or ambiguous accessible names (for example two "09:30" radios that differ only visually), and missing semantic feedback or state (for example a hint toggle with no `aria-expanded`). The goal is that every control has a real accessible name, role, state and tab order. A "ghost button" in the visual sense (a button with a transparent background that is hard to see) is a secondary constraint, handled by requiring opaque button styling.

Everything is static HTML, CSS and JavaScript modules. There is no backend, no storage, no third-party assets, and all clinic and doctor data is fictional.

## Try the shared skeleton in two apps

1. Run `npm install`, then `npm run serve`, and open the printed address (`http://127.0.0.1:4173/`).
2. From the portal, open **Clinic Booking**. Choose one of the two clearly named 09:30 doctors ("09:30 with Dr. Kim" or "09:30 with Dr. Park"). Optionally, compare the intentional **Ghost Mode** checkbox, which gives both radios the same name "09:30" on purpose.
3. Go back to the portal and open **Haunted Quiz**. Use **Hint** and **Check answer**, and inspect three things: the state of the Hint button (`aria-expanded`), the answer feedback, and the heading that receives focus for the next question.

Both apps are built on the same common template. Source:

- [`apps/clinic-booking/`](apps/clinic-booking/)
- [`apps/haunted-quiz/`](apps/haunted-quiz/)
- [`template/`](template/) (shared CSS, page conventions, name computation and the Ghost X-ray)

The Ghost X-ray footer is a visual aid. It prints the focused element's name, role and state as text for sighted readers. It is not speech and not a screen reader.

## Contents

- [Try the shared skeleton in two apps](#try-the-shared-skeleton-in-two-apps)
- [The two apps and the shared skeleton](#the-two-apps-and-the-shared-skeleton)
- [Run locally](#run-locally)
- [Native Kiro ghost report](#native-kiro-ghost-report)
- [Accessibility contract](#accessibility-contract)
- [What each check proves](#what-each-check-proves)
- [Ghost Mode and the baseline](#ghost-mode-and-the-baseline)
- [Disclosure](#disclosure)
- [Credits](#credits)
- [Repository map](#repository-map)
- [Not claimed](#not-claimed)
- [License](#license)

## The two apps and the shared skeleton

| Path | What it is |
| --- | --- |
| `index.html` | Portal with links to both apps and the template page. |
| `apps/clinic-booking/` | Fictional clinic booking. A form (name, email, one of two 09:30 appointments), an error summary, a review step with edit buttons, and a confirmation. Nothing is sent or stored. Has an opt-in Ghost Mode. |
| `apps/haunted-quiz/` | Four-question Halloween quiz. One question at a time, an optional hint button with `aria-expanded`, immediate answer feedback, a progress bar and a score. |
| `template/` | The shared skeleton, described below. |

Both apps load the same files from `template/` by relative URL. That is what "genuinely shared" means here, and `tests/clinic.spec.js` and `tests/quiz.spec.js` each check that the page reuses the template assets.

- `template/template.css`: common styles, the "No Ghost Buttons" branding, visible focus, and opaque button backgrounds.
- `template/template.js`: page conventions. A skip link that is the first focusable element and moves focus to `main#main`; one banner, one navigation, one main and one contentinfo landmark; one `h1`; `lang` and `title`; a `focusHeading` helper for step changes; and a small DOM helper.
- `template/a11y-name.js`: a compact accessible name, role and state computation covering the main steps of the W3C accessible name algorithm (`aria-labelledby`, `aria-label`, native labels, `legend`, content, `alt`, `title`).
- `template/xray.js`: the Ghost X-ray, a footer that shows the focused element's name, role and state as plain text.
- `template/init.js`: entry for pages that need only the conventions.

The application logic is also split out (`apps/*/logic.js`) so that property tests can run against it without a browser.

## Run locally

Requirements: Node.js and npm, and Google Chrome installed. `playwright.config.js` uses `channel: 'chrome'`, so no separate browser download is configured. The checked-in verification used Node v25.0.0 on Windows; other versions are untested here.

```
npm install
npm run serve          # http://127.0.0.1:4173/
npm test               # Playwright tests, fast-check properties, axe
npm run build          # writes dist/ (git-ignored) with relative links only
npm run ghost-report   # runs the tests and writes kiro-logs/ghost-report.{txt,json}
```

Open the printed address from `npm run serve`. Opening the files directly from disk is not supported because browsers block JavaScript modules on file addresses.

### Tests

`npm test` runs `playwright test` against two loopback servers started by `playwright.config.js`:

- `127.0.0.1:4173`: the repository root (source layout).
- `127.0.0.1:4174`: a freshly built `dist/` mounted under `/kiroween2026/`, to show the build works under a project subpath.

Two counts appear in this repository, and they come from different commits. The historical count is 100 passed on `3ee86b1`, which `npm test` reported (`100 passed (54.3s)`) in an earlier documentation session and which is also recorded in the committed `kiro-logs/stage4-final-report.txt`. The app is now frozen at `92e069c`, where the suite has 102 tests. The recorded fresh run on the frozen tree is 102 passed, 0 failed (see [`kiro-logs/m4-hook-loop-evidence.json`](kiro-logs/m4-hook-loop-evidence.json)). This documentation session did not re-run the suite.

### Static build

`npm run build` runs `scripts/build.mjs`. It copies `index.html`, `LICENSE`, `template/` and `apps/` into `dist/` without transformation, then fails if any shipped HTML, CSS or JS uses an absolute or external URL (`/…`, `//…`, or a scheme such as `https:`). Because every link is relative, the output can be hosted under any subpath. `tests/build.spec.js` serves it under `/kiroween2026/` and checks that the portal and both apps work and request only subpath URLs.

The build is local only. This repository does not deploy anything, and no deployment is claimed.

## Native Kiro ghost report

`.kiro/hooks/on-save-test.json` defines one Kiro v3 hook:

- Trigger: `PostFileSave`.
- Matcher: files under `src/`, `template/`, `apps/` or `tests/` with an extension of `html`, `css`, `js`, `mjs`, `cjs`, `ts`, `tsx`, `jsx` or `json`, excluding `node_modules`.
- Action: the command `node scripts/ghost-report.mjs`, timeout 120 seconds.

`scripts/ghost-report.mjs` runs the local Playwright tests and writes `kiro-logs/ghost-report.txt` and `kiro-logs/ghost-report.json`. Both files are git-ignored and transient. The script:

- reports only. It does not fix anything and does not prompt an agent. A test in `tests/build.spec.js` rejects hooks that use `--fix`, `--write`, `prettier`, `eslint` or `askAgent`.
- refuses to run if `BASE_URL` or `PLAYWRIGHT_TEST_BASE_URL` points off loopback, and refuses if local Playwright is not installed. It fetches no packages.
- does not read hook stdin.
- redacts bearer tokens and common key patterns from the output.
- labels each finding with a severity from the project's 1 to 4 scale (see [Credits](#credits)). A failing test is reported as severity 1 (serious). A clean run reports `findings: none`.

### What was tested, and what was not

Engine versions were not uniform. The raw log of the first trial (`m1-slot-session`) records `runStarted` with engine v2. The hook, baseline, apps and later sessions used explicit v3. The hook was verified with the native Kiro CLI engine v3 when the Kiro agent saved a file through its own file-edit tool. That is the only trigger path that was tested.

**Manual editor saves do not trigger the tested CLI behavior.** Saving a file yourself in an editor was not verified to run this hook, and nothing here claims it does. To run the report yourself at any time, use `npm run ghost-report`.

The evidence for the trigger test was a raw Kiro session log and a private local note. Neither is committed (see [Audit Kiro's role](docs/kiro-usage.md#how-to-reproduce-or-audit-kiros-role)). The committed repository contains the hook definition, the script, and the report from the historical full run on `3ee86b1` (`kiro-logs/stage4-final-report.txt`: exit 0, 100 passed, 0 failed). A later hook loop on the frozen commit is summarized in [`docs/kiro-usage.md`](docs/kiro-usage.md#ghost-auditor-and-the-fix-loop). You can repeat the trigger test as described in `docs/kiro-usage.md`.

## Accessibility contract

For each important control, the tests assert an accessible **role**, **name**, **state** and **order**. This is a contract about what the browser's accessibility tree exposes. It is not a prediction of what any screen reader will say. Speech depends on the screen reader, the browser, the verbosity settings and the user.

Examples of what the contract fixes:

- Clinic, default mode: the 09:30 appointments are two native radios in a `fieldset` whose legend is "Appointment times at 09:30". Their names are "09:30 with Dr. Kim" then "09:30 with Dr. Park", in that DOM order. Names come from native labels, with no `aria-label` or `role` overrides.
- Clinic errors: an error summary receives focus; each failing field (name, email, and the appointment radiogroup) has `aria-invalid="true"` and an `aria-describedby` that points to its visible error text. Valid fields have neither. Required is `aria-required="true"` on the textboxes and the radiogroup, not on individual radios.
- Quiz: the hint is a native `button` named "Hint" with `aria-expanded` and `aria-controls`. Progress is a native `progress` named "Quiz progress: question N of T". Feedback goes to an always-present `<output>`.
- Everywhere: native controls, tab order equal to DOM order, no focus trap, and every button has an opaque background.

Role, name and order are checked with Playwright `toMatchAriaSnapshot` and `getByRole`. The repository does not test synthetic screen-reader speech.

## What each check proves

| Check | What it shows | What it does not show |
| --- | --- | --- |
| Playwright with `toMatchAriaSnapshot` and `getByRole` | In Chrome, the named controls expose the expected role, name, state and order. Keyboard paths work, focus moves where specified, and there is no focus trap. | What a screen reader says. Behavior in other browsers or on mobile. Anything not covered by a written test. |
| Property tests (fast-check) | Stated invariants hold for many generated inputs: unique 09:30 labels, one error per bad field in DOM order, email rules, quiz score in range, monotonic progress, hints never change the score. | That the invariants are the right ones, or that the UI beyond the modeled logic is correct. The quiz test that compares UI score to model score checks that one model, not usability. |
| axe (`@axe-core/playwright`) | In the listed states only (template page, portal, clinic form/error/review/confirmation, quiz question/hint/error/feedback/results), in Chrome, axe's automated rules reported no violations. | That the apps are accessible or free of violations generally. States, browsers and rules not tested are not covered. Automated rules cover only part of WCAG, and axe cannot judge whether names or flows make sense. |
| Ghost X-ray | A sighted-view footer that prints the focused element's computed name, role, state and which supported control type it used. It has no live region and speaks nothing. A clinic test checks its radio names against the browser-computed names. | It is not a screen reader and not the browser accessibility tree. Elements outside its supported list are labeled "approximation". Pseudo-element content is not included. |
| Hook and `ghost-report` | The local test suite ran and a report was written. | Anything beyond the test suite. It does not fix, and it does not review design. |

### Real screen reader evidence

A supervisor's external recording of the fictional booking form in Safari with VoiceOver, made on a company Mac with a prerelease version, showed untouched required controls read as "Required. Invalid data". Browser-only automated checks had not exposed that. In response, native `required` was removed, `aria-required` is used on the two textboxes and the named radiogroup, JavaScript validation is kept, and invalid is set only after an actual failed submission. Local Chromium tests and Playwright WebKit verified that state change. The corrected speech has not been tested, and no local result verifies it.

That recording was reviewed but is not committed to this repository, and it is not evidence of fixed speech. No screen-reader result from this project (VoiceOver, NVDA, JAWS or TalkBack) is committed or claimed. Until someone runs one on the corrected build and records it, the contract above is the strongest accessibility statement this project makes.

## Ghost Mode and the baseline

These are two different things and should not be confused.

**Ghost Mode is an intentional, opt-in demo.** In the clinic app, the native checkbox "Enable Ghost Mode" deliberately breaks the two 09:30 choices: both radios get the accessible name "09:30", and the doctor appears only visually outside the label. The page banner says it is intentionally demonstrated and not a natural baseline. Turning it off restores the names and keeps the selection. Keyboard use is never trapped, and no ARIA is used to mask the problem. Tests assert that the labels collide by design, and the Ghost X-ray shows the identical names. Ghost Mode is a constructed example. It is not a measurement of what an AI tool produces by default.

**The baseline is separate and was generated independently.** Commit `8ab6624` (branch `ghost/baseline`, "Record unsteered Kiro demos as comparison baseline") contains two single-file apps, `apps/clinic-booking/index.html` and `apps/haunted-quiz/index.html`, that were recorded as unsteered Kiro output. Chronologically it came after the first trial (`caa9794`, 13:22) and the hook (`52d21ab`, 13:27) and before the full steered apps (`4bcfec2`) and evidence (`3ee86b1`). It is an independent orphan commit at 13:30 and is **not** in `main`'s history. Viewers need the `ghost/baseline` ref (or a fetched branch of that name). It is an independent named ref that is not in `main`. This documentation does not claim it is public. Its Ghost Mode counterpart in the final clinic app is a separate, specified demo (see `.kiro/specs/clinic-booking/spec.md`, item 7), not a result taken from the baseline.

What the committed baseline source shows, by reading it:

- Clinic: the two radios are labeled "Dr. Kim, 09:30" and "Dr. Park, 09:30". They are distinct. The baseline did **not** reproduce the same-time naming bug on its own.
- Quiz: the hint button toggles visible text but has no `aria-expanded`, and it disables itself after use. This is a natural state-exposure gap in the baseline. No severity was recorded for it, and it was not fixed in the baseline commit.

A private local note also records that this baseline was generated from a shared prompt in a separate worktree with no project or global `.kiro` steering, and that its accessibility tree was checked in Chrome through Playwright. That note and the raw session log are not committed, so those statements are not independently checkable from this repository. Because the baseline is one run on one prompt, it is an anecdote and not a statistical comparison.

## Disclosure

An AI agent directed Kiro, and Kiro wrote the project code.

Hyongsop Kim is the listed author and the copyright holder in `LICENSE`. See [`docs/kiro-usage.md`](docs/kiro-usage.md) for how Kiro was used, what is recorded, and how to audit it. These two documents were also written by Kiro, in a later session, from the committed files.

## Credits

The 1 to 4 severity scale (1 serious, 2 moderate, 3 minor, 4 informational) used in the ghost report and in `.kiro/steering/accessibility.md` is a pre-existing approach, not something this entry invented. It is credited separately from the code and tests. Findings that existed before this work are meant to be documented as pre-existing, not fixed here.

The accessible name computation in `template/a11y-name.js` follows the public W3C accessible name specification in a reduced form. Tooling: Playwright, fast-check and axe-core (`@axe-core/playwright`), at the versions in `package-lock.json`.

## Repository map

- `.kiro/steering/accessibility.md`: the steering rules.
- `.kiro/specs/*/spec.md`: one spec per slice (booking slots, clinic, quiz, template/portal/build). Each lists requirements, tests and task state.
- `.kiro/hooks/on-save-test.json`: the hook.
- `scripts/`: `build.mjs`, `serve.mjs`, `ghost-report.mjs`.
- `tests/`: Playwright and property tests. `slots.spec.js` is the first test (the 09:30 slot contract).
- `kiro-logs/`: committed run output for the RED and GREEN test gates of each slice and the final report. Raw session logs and the transient ghost report are git-ignored.
- `src/index.html`: the minimal page used by the first slot test and the first hook test.

## Not claimed

This repository does not claim, and no file here verifies: corrected screen-reader speech (the external recording described above is not committed), a committed screen-reader result from this project, usability testing, a hosted deployment, a published or submitted entry, a demo recording, or manual-save hook behavior. No remote action was taken by these documents.

## License

MIT. See `LICENSE` (Copyright 2026 Hyongsop Kim).
