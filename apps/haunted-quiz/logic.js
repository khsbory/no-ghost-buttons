// Pure quiz state machine (no DOM). States are never mutated; every function returns a new state,
// or the same state when the action is not allowed.
//   phase: 'asking' -> answer() -> 'answered' -> advance() -> 'asking' (next) or 'done'

export function createQuiz(questions) {
  return { questions, index: 0, phase: 'asking', answers: [], hintsShown: [] };
}

export function currentQuestion(state) {
  return state.questions[state.index];
}

/** Record a choice for the current question. Ignored unless asking and the choice is valid. */
export function answer(state, choice) {
  if (state.phase !== 'asking') return state;
  const q = currentQuestion(state);
  if (!Number.isInteger(choice) || choice < 0 || choice >= q.choices.length) return state;
  return { ...state, phase: 'answered', answers: [...state.answers, { choice, correct: choice === q.correct }] };
}

/** Move on after an answer. Ignored unless the current question has been answered. */
export function advance(state) {
  if (state.phase !== 'answered') return state;
  if (state.index + 1 >= state.questions.length) return { ...state, phase: 'done' };
  return { ...state, index: state.index + 1, phase: 'asking' };
}

/** A hint is optional and never affects score or sequence. */
export function showHint(state) {
  if (state.phase === 'done' || state.hintsShown.includes(state.index)) return state;
  return { ...state, hintsShown: [...state.hintsShown, state.index] };
}

export function score(state) {
  return state.answers.filter((a) => a.correct).length;
}

export function progress(state) {
  const total = state.questions.length;
  return {
    value: state.answers.length,
    max: total,
    label: state.phase === 'done' ? 'Quiz progress: complete' : `Quiz progress: question ${state.index + 1} of ${total}`,
  };
}

export function feedback(question, choice) {
  const correct = choice === question.correct;
  const text = correct
    ? `Correct! ${question.explanation}`
    : `Not quite. The correct answer is ${question.choices[question.correct]}. ${question.explanation}`;
  return { correct, text };
}

export function ratingFor(points, total) {
  if (total > 0 && points >= total) return 'Perfect! You are a true ghost expert.';
  if (total > 0 && points / total >= 0.5) return 'Spooky good. A few ghosts got away.';
  if (points > 0) return 'A good start. Play again to catch more ghosts.';
  return 'The ghosts won this round. Play again!';
}
