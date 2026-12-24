// =============================================================
//  quiz.js — раздел «Проверь свои знания»
// =============================================================
import { QUIZ, DATA } from './data.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function initQuiz(container, { onShowOnModel, onAnswer = () => {}, onResult = () => {}, onPlay = () => {}, best = () => 0 }) {
  let order = [], idx = 0, score = 0, answered = false, history = [];

  function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  function start() {
    // обязательные пять вопросов — первыми, остальные — в случайном порядке
    order = [0, 1, 2, 3, 4, ...shuffle([...Array(QUIZ.length - 5).keys()].map((i) => i + 5))].map((qi) => {
      const q = QUIZ[qi];
      const opts = shuffle(q.options.map((text, i) => ({ text, correct: i === q.answer })));
      return { ...q, opts };
    });
    idx = 0; score = 0; history = [];
    render();
  }

  function render() {
    if (idx >= order.length) return renderResult();
    const q = order[idx];
    answered = false;
    container.innerHTML = `
      <div class="quiz-card">
        <div class="quiz-top"><span>Вопрос ${idx + 1} из ${order.length}</span><span class="quiz-score">Счёт: ${score}</span></div>
        <div class="progress"><div style="width:${(idx / order.length) * 100}%"></div></div>
        <h2>${esc(q.q)}</h2>
        <div class="options">
          ${q.opts.map((o, i) => `<button class="option" data-i="${i}"><span class="key">${'АБВГ'[i]}</span><span>${esc(o.text)}</span></button>`).join('')}
        </div>
        <div class="fb-slot" role="status" aria-live="polite"></div>
        <div class="quiz-actions"></div>
      </div>`;
    container.querySelectorAll('.option').forEach((b) => b.addEventListener('click', () => answer(+b.dataset.i)));
  }

  function answer(i) {
    if (answered) return;
    answered = true;
    const q = order[idx];
    const ok = q.opts[i].correct;
    if (ok) score++;
    onAnswer(ok);
    history.push({ q: q.q, ok });
    container.querySelectorAll('.option').forEach((b, k) => {
      b.disabled = true;
      if (q.opts[k].correct) { b.classList.add('correct'); b.insertAdjacentHTML('beforeend', '<em>✓ верно</em>'); }
      else if (k === i) { b.classList.add('wrong'); b.insertAdjacentHTML('beforeend', '<em>✗ ваш ответ</em>'); }
    });
    const right = q.opts.find((o) => o.correct).text;
    container.querySelector('.quiz-score').textContent = `Счёт: ${score}`;
    container.querySelector('.fb-slot').innerHTML = `
      <div class="feedback ${ok ? 'ok' : 'no'}">
        <b>${ok ? '✓ Верно!' : '✗ Неверно.'} Правильный ответ: ${esc(right)}</b>
        ${esc(q.explain)}
      </div>`;
    const act = container.querySelector('.quiz-actions');
    act.innerHTML = `
      ${q.target ? `<button class="btn" data-act="show">Показать «${esc(DATA[q.target].name)}» на 3D‑модели</button>` : ''}
      <button class="btn accent" data-act="next">${idx + 1 < order.length ? 'Следующий вопрос →' : 'Посмотреть результат'}</button>`;
    act.querySelector('[data-act=next]').addEventListener('click', () => { idx++; render(); });
    const show = act.querySelector('[data-act=show]');
    if (show) show.addEventListener('click', () => onShowOnModel(q.target));
  }

  function renderResult() {
    const pct = Math.round((score / order.length) * 100);
    const was = best(); onResult(pct);
    const msg = pct === 100 ? 'Превосходно! Вы отлично знаете анатомию.' : pct >= 75 ? 'Отличный результат!' : pct >= 50 ? 'Хорошо, но есть что повторить.' : 'Стоит ещё раз изучить модель — у вас всё получится!';
    container.innerHTML = `
      <div class="quiz-card result">
        <div class="quiz-top"><span>Викторина завершена</span><span class="quiz-score">${score} / ${order.length}</span></div>
        <div class="progress"><div style="width:100%"></div></div>
        <div class="big">${pct}%</div>
        <p>${msg}</p>
        <p class="note">${was && pct > was ? `Новый рекорд! Раньше было ${was}%.` : was ? `Ваш лучший результат: ${Math.max(was, pct)}%.` : 'Результат записан в дневник игры.'}</p>
        <ul>${history.map((h) => `<li><span style="color:${h.ok ? 'var(--good)' : 'var(--bad)'}">${h.ok ? '✓' : '✗'}</span>${esc(h.q)}</li>`).join('')}</ul>
        <div class="quiz-actions" style="justify-content:center"><button class="btn accent" id="quizRestart">Пройти ещё раз</button><button class="btn" id="quizPlay">Искать органы с Пульсом</button></div>
      </div>`;
    container.querySelector('#quizRestart').addEventListener('click', start);
    container.querySelector('#quizPlay').addEventListener('click', onPlay);
  }

  // управление с клавиатуры: 1–4 / А–Г для ответа, Enter — дальше
  document.addEventListener('keydown', (e) => {
    if (!container.classList.contains('active')) return;
    const map = { '1': 0, '2': 1, '3': 2, '4': 3 };
    if (!answered && e.key in map && order[idx] && map[e.key] < order[idx].opts.length) answer(map[e.key]);
    else if (answered && e.key === 'Enter') { const n = container.querySelector('[data-act=next]'); if (n) n.click(); }
  });

  start();
}
