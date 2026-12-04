import { initPage, h, focusHeading } from '../../template/template.js';
import { QUESTIONS } from './questions.js';
import { createQuiz, currentQuestion, answer, advance, showHint, score, progress, feedback, ratingFor } from './logic.js';

initPage();

const $ = (id) => document.getElementById(id);
const views = { question: $('view-question'), results: $('view-results') };
const status = $('quiz-status');
const hintButton = $('hint-button');
const hintText = $('hint-text');
const action = $('action-button');
const choicesEl = $('choices');
const choiceError = $('choice-error');

let state = createQuiz(QUESTIONS);

function radios() {
  return [...choicesEl.querySelectorAll('input[name="choice"]')];
}

function renderProgress() {
  const p = progress(state);
  $('progress-label').textContent = p.label;
  const bar = $('quiz-progress');
  bar.max = p.max;
  bar.value = p.value;
}

function clearChoiceError() {
  choiceError.hidden = true;
  choiceError.textContent = '';
  for (const r of radios()) {
    r.removeAttribute('aria-invalid');
    r.removeAttribute('aria-describedby');
  }
}

function setHint(open) {
  hintButton.setAttribute('aria-expanded', String(open));
  hintText.hidden = !open;
}

function renderQuestion() {
  const q = currentQuestion(state);
  $('question-title').textContent = `Question ${state.index + 1} of ${state.questions.length}`;
  const legend = h('legend', { text: q.text });
  const items = q.choices.map((text, i) =>
    h('label', {}, h('input', { type: 'radio', name: 'choice', id: `choice-${i}`, value: String(i) }), h('span', { class: 'choice-text', text })),
  );
  choicesEl.replaceChildren(legend, ...items);
  hintText.textContent = q.hint;
  setHint(false);
  clearChoiceError();
  status.textContent = '';
  status.className = 'feedback';
  action.textContent = 'Check answer';
  renderProgress();
}

function showView(name) {
  for (const [k, el] of Object.entries(views)) el.hidden = k !== name;
  status.hidden = name !== 'question';
}

function renderResults() {
  const total = state.questions.length;
  $('final-score').textContent = `You scored ${score(state)} of ${total}.`;
  $('rating').textContent = ratingFor(score(state), total);
  status.textContent = '';
  renderProgress();
  showView('results');
  focusHeading($('results-title'));
}

function checkAnswer() {
  const checked = radios().find((r) => r.checked);
  if (!checked) {
    const first = radios()[0];
    choiceError.textContent = 'Error: Choose an answer before checking.';
    choiceError.hidden = false;
    for (const r of radios()) {
      r.setAttribute('aria-invalid', 'true');
      r.setAttribute('aria-describedby', choiceError.id);
    }
    first.focus();
    return;
  }
  const q = currentQuestion(state);
  const pick = Number(checked.value);
  state = answer(state, pick);
  const fb = feedback(q, pick);
  // Mark the result in text so it never relies on color alone.
  radios().forEach((r, i) => {
    const mark = i === q.correct ? ' (Correct answer)' : i === pick ? ' (Your answer)' : '';
    if (mark) r.closest('label').querySelector('.choice-text').textContent = `${q.choices[i]}${mark}`;
  });
  const hadFocusOnRadio = radios().includes(document.activeElement);
  radios().forEach((r) => {
    r.disabled = true;
  });
  if (hadFocusOnRadio) action.focus();
  // Same button keeps focus; its label now names the next step.
  const last = state.index + 1 >= state.questions.length;
  action.textContent = last ? 'See results' : 'Next question';
  status.className = `feedback ${fb.correct ? 'feedback-ok' : 'feedback-bad'}`;
  status.textContent = fb.text;
  renderProgress();
}

function nextStep() {
  state = advance(state);
  if (state.phase === 'done') {
    renderResults();
    return;
  }
  renderQuestion();
  focusHeading($('question-title'));
}

$('question-form').addEventListener('submit', (e) => {
  e.preventDefault();
  if (state.phase === 'asking') checkAnswer();
  else if (state.phase === 'answered') nextStep();
});

choicesEl.addEventListener('change', clearChoiceError);

hintButton.addEventListener('click', () => {
  const open = hintButton.getAttribute('aria-expanded') !== 'true';
  if (open) state = showHint(state);
  setHint(open);
});

$('restart-button').addEventListener('click', () => {
  state = createQuiz(QUESTIONS);
  showView('question');
  renderQuestion();
  focusHeading($('question-title'));
});

showView('question');
renderQuestion();
