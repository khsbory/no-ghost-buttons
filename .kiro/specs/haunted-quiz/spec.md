# Spec: Haunted Quiz demo (stage 3, slice 3)

Entry: `apps/haunted-quiz/index.html`. Reuses `template/`. Original questions, no external assets, no storage, no network beyond static files.

## Requirements
1. At least three questions (this demo has four). One question is visible at a time: an `h2` "Question N of T", a native `fieldset` whose legend is the question, and four native radios.
2. Optional hint: a native `button` named "Hint" with `aria-expanded` and `aria-controls`. It reveals/hides the hint text. A hint never changes the score.
3. "Check answer" without a choice shows an error linked with `aria-describedby` (radios get `aria-invalid` only then) and moves focus to the first radio. It does not advance.
4. After checking, an always-present `<output>` (implicit status role) immediately receives the feedback ("Correct! ..." or "Not quite. The correct answer is ..."). Radios become disabled and the correct and chosen choices are marked in text. The same button becomes "Next question" (or "See results" on the last one) so focus stays put and nothing interrupts the status.
5. Advancing moves focus to the new question's `h2`. The hint is closed and the status cleared. Questions cannot be skipped or revisited.
6. Progress: a native `progress` (role progressbar) named "Quiz progress: question N of T", value = answered count, max = T.
7. Results: `h2` "Results" is focused, shows "You scored S of T." and a message. "Play again" resets everything and focuses question 1.
8. axe finds no violations in question, hint-open, feedback and results states. Buttons are never ghost buttons.

## Invariants (property tests, `tests/quiz.properties.spec.js`, plus a UI/model equivalence property)
- Score equals the count of answers equal to the correct choice and lies in [0, T].
- Sequence: index advances by exactly one per answered question; no skipping, no double answering; the quiz always ends in `done` after T answers.
- Progress is monotonic non-decreasing and ends at T.
- Hints never change score or sequence. Invalid choices are ignored.
- Question data: at least 3 questions, unique ids, at least 2 distinct choices, valid correct index, non-empty hint.

## Tests
`tests/quiz.spec.js`, `tests/quiz.properties.spec.js`.

## Tasks
- [x] Spec and tests written first
- [x] RED captured (`kiro-logs/stage3-s3-red.*`)
- [x] GREEN captured (`kiro-logs/stage3-s3-green.*`)
