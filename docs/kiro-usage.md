# How Kiro was used

Project: No Ghost Buttons, Kiroween 2026 Skeleton Crew entry.
Author: Hyongsop Kim

## Disclosure

An AI agent directed Kiro, and Kiro wrote the project code.

This file describes what the repository can and cannot show about that. Commits in the history carry the git identity `khsbory`. Git authorship does not show which tool wrote a given line, so the claims below rest on the recorded evidence listed here and not on the commit author field.

## Kiro features used

| Feature | Where | Use |
| --- | --- | --- |
| Steering | `.kiro/steering/accessibility.md` | Rules the implementation sessions worked under: native controls, meaningful accessible names, distinct names for same-time doctors, linked errors, no focus traps, test role/name/order with `toMatchAriaSnapshot`, no claims about synthetic screen-reader speech, report-only scope, nothing remote. |
| Specs | `.kiro/specs/*/spec.md` | One spec per slice: `booking-slots`, `clinic-booking`, `haunted-quiz`, `template-portal-build`. Each lists requirements, invariants, tests and a task checklist. |
| Hook | `.kiro/hooks/on-save-test.json` | A v3 `PostFileSave` command hook that runs `node scripts/ghost-report.mjs`. Report only. |
| Kiro CLI, engine v2 and v3 | outside the repo | Used to run sessions non-interactively. The local raw log of the first trial (`m1-slot-session`) records `runStarted` with engine v2. The hook, baseline, apps and later sessions used explicit v3. Not all sessions were v3. |

## Workflow recorded in the repository

Commit history on `main`, oldest first:

| Commit | Subject | What it adds |
| --- | --- | --- |
| `caa9794` | Verify same-time booking slot accessibility contract | Steering, `booking-slots` spec, `src/index.html`, `tests/slots.spec.js`, Playwright config, and RED and GREEN logs (`kiro-logs/red.*`, `kiro-logs/green.*`). |
| `52d21ab` | Run local accessibility checks on Kiro file saves | The hook, `scripts/ghost-report.mjs`, and a test addition. |
| `4bcfec2` | Build reusable accessibility skeleton and two demos | `template/`, both apps, portal, build and serve scripts, three specs, and the Playwright and property tests. |
| `3ee86b1` | Record local accessibility and static-build verification | RED, GREEN and full-run logs for each slice (`kiro-logs/stage3-*`) and `kiro-logs/stage4-final-report.txt`. |

**Baseline commit, not on `main`.** `8ab6624` ("Record unsteered Kiro demos as comparison baseline", two single-file apps) is an independent orphan commit on branch `ghost/baseline`. By git history and time, `caa9794` (13:22) and `52d21ab` (13:27) came first, then `8ab6624` (13:30), then `4bcfec2` and `3ee86b1`. `main` does not contain `8ab6624`, so it is left out of the table above. Viewers need the `ghost/baseline` ref or a fetched branch. It is an independent named ref that is not in `main`. This file does not claim it is public.

The pattern is test-first. Each spec says "Spec and tests written first", then a RED run, then a GREEN run. The RED and GREEN outputs are committed in `kiro-logs/`:

- Slot slice: `red.stdout.log` / `red.exit`, then `green.stdout.log` / `green.exit`.
- Template, clinic and quiz slices: `stage3-s1-*`, `stage3-s2-*`, `stage3-s3-*` (each with `red` and `green`, plus `red-ui` runs for slices 2 and 3), then `stage3-full.*`.
- Final on `3ee86b1` (historical): `stage4-final-report.txt`, exit 0, 100 passed, 0 failed. The app is now frozen at `92e069c`, where the recorded fresh run is 102 passed, 0 failed.

You can read the RED logs to see the tests fail for the stated reason before the implementation existed. For example, `red.stdout.log` shows the slot test failing because no radios existed. Note that the slice 1 gates excluded three tests that need the apps, as recorded in `template-portal-build/spec.md`. They pass in `stage3-full.*`.

### Ghost report hook

`.kiro/hooks/on-save-test.json`:

- `trigger`: `PostFileSave`
- `matcher`: paths under `src/`, `template/`, `apps/` or `tests/` with a web-source or JSON extension, excluding `node_modules`
- `action`: `command`, `node scripts/ghost-report.mjs`
- `timeout`: 120

The script runs the local Playwright suite and writes `kiro-logs/ghost-report.txt` and `.json` (git-ignored). Severity labels use the 1 to 4 scale: a failing test is severity 1. It never edits files and never calls an agent.

**Scope of what was tested.** The trigger was verified in the native Kiro CLI, engine v3 (the first trial session was v2, but the hook session used explicit v3), when the agent's file-edit tool saved a matching file. A private local note says the test session did not invoke the report or tests directly; that note and the session log are not committed. Manual editor saves do not trigger the tested CLI behavior. This file makes no claim about the Kiro IDE, other Kiro clients, or manual saves.

### Ghost auditor and the fix loop

The [`ghost-auditor`](../.kiro/agents/ghost-auditor.json) profile is read-only (read tool only, writes and shell denied). In one run on an injected Hint regression, it read the report and merged 4 failed Hint checks into a single severity 1 issue, made no edits, and in a separate single run on the clean frozen `main` tree, before the isolated repair (not on the restored worktree), it read a report of 102 passed, 0 failed and found none. The separate post-repair report from the native save hook recorded 102 passed, 0 failed in the worktree.

In the fix loop, saving a file triggered the hook, which produced a report of 98 passed, 4 failed; the auditor read that report, then Kiro (not the hook) restored the spec behavior in an isolated worktree, a fresh report showed 102 passed, 0 failed, and the main app was untouched at `92e069c`.

The evidence is in [`kiro-logs/m4-hook-loop-evidence.json`](../kiro-logs/m4-hook-loop-evidence.json). The first red attempt timed out with 0 passed and 0 failed recorded, so it is not a completed report. Not every generated report completed. The raw session logs named in the JSON are private and not committed.

## Ghost Mode versus the independent baseline

- Ghost Mode (`apps/clinic-booking`, opt-in checkbox) is an intentional demonstration. Both 09:30 radios are given the name "09:30". It is specified in `clinic-booking/spec.md` item 7 and labeled in the page as not a natural baseline.
- The baseline (`8ab6624`, branch `ghost/baseline`, not in `main`) is separate. It was recorded as unsteered Kiro output for comparison. Reading its committed source: the clinic radios are named "Dr. Kim, 09:30" and "Dr. Park, 09:30" (distinct, so no same-time naming bug appeared there), and the quiz hint button has no `aria-expanded`. No severity was recorded for the quiz gap.

A private local note says the baseline was produced from a shared prompt in a separate worktree with no project or global steering, and was audited in Chrome through Playwright with those results. That note is not committed. The two findings above are the ones I could re-derive from the committed source in this session.

## What AI directed, and what Kiro wrote

- The directing agent chose the scope, wrote the task prompts, and set the gates (RED then GREEN, an independent re-run of the suite, and a review before each commit). The repository does not contain the prompts as committed files.
- Kiro wrote the code, specs, tests, hook and scripts in the implementation sessions.
- Hyongsop Kim is the listed author and license holder.

The statements in this section come from the disclosure and from the recorded process described in a private local progress note. The repository itself can show what exists and that tests pass. It cannot by itself prove who typed each line.

## How to reproduce or audit Kiro's role

You do not need raw session logs to do any of this. Raw session logs are git-ignored (`kiro-logs/*.jsonl`, `kiro-logs/*.stderr.log`) and are not published here, because they can contain local paths, tool output and other private context.

1. **Check the committed evidence.** Run `git log --stat` and compare each commit with the table above. Open the RED and GREEN logs in `kiro-logs/` and confirm the exit codes in the `.exit` files.
2. **Re-run the suite.** `npm install`, then `npm test`. Expect 100 passed on `3ee86b1` (historical) and 102 passed on the frozen `92e069c`. Then `npm run build` and confirm "relative links only".
3. **Re-run the hook trigger yourself.** In a clean clone with dependencies installed, delete `kiro-logs/ghost-report.*`. Start the Kiro CLI in the repo and ask the agent to make a small edit to a file under `src/`, `template/`, `apps/` or `tests/` using its file-edit tool, and nothing else. Afterwards check that `kiro-logs/ghost-report.json` exists and that its `generatedAt` is after your request. Then undo the edit. To compare, save a matching file by hand in your editor and see whether a report appears. Do not assume it will, because that path was not verified.
4. **Re-create the baseline.** This needs the `ghost/baseline` ref, which `main` does not contain. With it available, check out `8ab6624` in a separate worktree: `git worktree add ../baseline-check 8ab6624`. Open the two HTML files. Compare the radio names and the hint button against the current apps. If you want a fresh baseline, give your own agent a clinic-booking and quiz prompt in a directory with no steering and compare. That is a new baseline, not a replication of this one.
5. **Test the steering effect.** Run the same task once with `.kiro/steering/accessibility.md` and once without, then run `npm test`-style checks on both. One run each is an anecdote.
6. **Share a redacted transcript, if you wish.** If someone wants to publish proof of Kiro's role, export the session, remove paths, tokens and personal data (`scripts/ghost-report.mjs` shows one redaction approach for output), and publish that file. This repository has not done so.
7. **Ask for the missing items.** The prompts and the private progress note are not committed. A reviewer who needs them can ask the author, who can choose what to disclose.

## What is not claimed

A supervisor's external recording of the fictional booking form in Safari with VoiceOver (Alex voice) on a company Mac, which is not shipped in this repository, showed untouched required controls read as "Required. Invalid data", which browser-only automated checks had not exposed, so we removed native `required`, used `aria-required` on the two textboxes and the named radiogroup, kept the JavaScript validation and set invalid only after an actual failed submission; local Chromium tests and Playwright WebKit verified that state change (0/3/0), but the corrected speech has not yet been tested and no local result verifies it.

The external recording above was reviewed but is not committed, and it is not evidence of fixed speech. Corrected speech remains unverified. No screen-reader (VoiceOver, NVDA, JAWS, TalkBack) result from this project is committed or claimed, and no human QA or usability study, demo recording, hosted deployment, or submission or publication of this entry is claimed or evidenced in this repository. Test results above are from local runs only.
