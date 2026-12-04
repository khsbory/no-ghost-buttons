import { test, expect } from '@playwright/test';
import fc from 'fast-check';
import { QUESTIONS } from '../apps/haunted-quiz/questions.js';
import { createQuiz, answer, advance, showHint, score, progress, ratingFor } from '../apps/haunted-quiz/logic.js';

const N = QUESTIONS.length;
const choicesArb = fc.array(fc.nat({ max: 3 }), { minLength: N, maxLength: N });

function play(choices, { hints = false } = {}) {
  let s = createQuiz(QUESTIONS);
  const values = [];
  for (const c of choices) {
    if (hints) s = showHint(s);
    s = answer(s, c);
    s = advance(s);
    values.push(progress(s).value);
  }
  return { s, values };
}

test.describe('quiz invariants (property-based)', () => {
  test('question data is well formed', () => {
    expect(N).toBeGreaterThanOrEqual(3);
    expect(new Set(QUESTIONS.map((q) => q.id)).size).toBe(N);
    for (const q of QUESTIONS) {
      expect(q.text.length).toBeGreaterThan(0);
      expect(q.choices.length).toBeGreaterThanOrEqual(2);
      expect(new Set(q.choices).size).toBe(q.choices.length);
      expect(Number.isInteger(q.correct)).toBe(true);
      expect(q.correct).toBeGreaterThanOrEqual(0);
      expect(q.correct).toBeLessThan(q.choices.length);
      expect(q.hint.length).toBeGreaterThan(0);
      expect(q.explanation.length).toBeGreaterThan(0);
    }
  });

  test('score equals the number of correct answers and stays within [0, N]', () => {
    fc.assert(
      fc.property(choicesArb, (choices) => {
        const { s } = play(choices);
        const expected = choices.filter((c, i) => c === QUESTIONS[i].correct).length;
        expect(score(s)).toBe(expected);
        expect(score(s)).toBeGreaterThanOrEqual(0);
        expect(score(s)).toBeLessThanOrEqual(N);
        expect(s.phase).toBe('done');
        expect(s.answers.map((a) => a.choice)).toEqual(choices);
      }),
    );
  });

  test('all correct scores N, all wrong scores 0', () => {
    expect(score(play(QUESTIONS.map((q) => q.correct)).s)).toBe(N);
    expect(score(play(QUESTIONS.map((q) => (q.correct + 1) % q.choices.length)).s)).toBe(0);
  });

  test('sequence: index advances by exactly one per answered question; no skipping', () => {
    fc.assert(
      fc.property(choicesArb, (choices) => {
        let s = createQuiz(QUESTIONS);
        for (let i = 0; i < N; i += 1) {
          expect(s.index).toBe(i);
          expect(s.phase).toBe('asking');
          expect(advance(s)).toEqual(s); // cannot advance before answering
          s = answer(s, choices[i]);
          expect(s.phase).toBe('answered');
          expect(s.index).toBe(i); // still on the same question
          s = advance(s);
        }
        expect(s.phase).toBe('done');
        expect(s.answers).toHaveLength(N);
      }),
    );
  });

  test('answering twice or after the end changes nothing', () => {
    fc.assert(
      fc.property(choicesArb, fc.nat({ max: 3 }), (choices, extra) => {
        let s = createQuiz(QUESTIONS);
        s = answer(s, choices[0]);
        expect(answer(s, extra)).toEqual(s);
        const done = play(choices).s;
        expect(answer(done, extra)).toEqual(done);
        expect(advance(done)).toEqual(done);
      }),
    );
  });

  test('invalid choices are ignored', () => {
    fc.assert(
      fc.property(fc.oneof(fc.integer({ max: -1 }), fc.integer({ min: 4 }), fc.constant(NaN), fc.constant(1.5)), (bad) => {
        const s = createQuiz(QUESTIONS);
        expect(answer(s, bad)).toEqual(s);
      }),
    );
  });

  test('progress is monotonic, bounded and ends at N', () => {
    fc.assert(
      fc.property(choicesArb, (choices) => {
        const { s, values } = play(choices);
        expect(values).toEqual(Array.from({ length: N }, (_, i) => i + 1));
        for (let i = 1; i < values.length; i += 1) expect(values[i]).toBeGreaterThanOrEqual(values[i - 1]);
        const p = progress(s);
        expect(p.value).toBe(N);
        expect(p.max).toBe(N);
        expect(p.label).toBe('Quiz progress: complete');
      }),
    );
  });

  test('progress label names the current question while playing', () => {
    let s = createQuiz(QUESTIONS);
    for (let i = 0; i < N; i += 1) {
      expect(progress(s).label).toBe(`Quiz progress: question ${i + 1} of ${N}`);
      expect(progress(s).value).toBe(i);
      s = advance(answer(s, 0));
    }
  });

  test('hints never change the score or the sequence', () => {
    fc.assert(
      fc.property(choicesArb, (choices) => {
        const a = play(choices, { hints: false });
        const b = play(choices, { hints: true });
        expect(score(b.s)).toBe(score(a.s));
        expect(b.values).toEqual(a.values);
        expect(b.s.answers).toEqual(a.s.answers);
      }),
    );
  });

  test('rating message exists for every possible score', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 20 }).chain((t) => fc.tuple(fc.integer({ min: 0, max: t }), fc.constant(t))), ([sc, t]) => {
        expect(ratingFor(sc, t).length).toBeGreaterThan(0);
      }),
    );
  });
});
