// =============================================================
//  quiz.js — раздел «Проверь свои знания»
// =============================================================
import { QUIZ, DATA } from './data.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function initQuiz(container, { onShowOnModel, onAnswer = () => {}, onResult = () => {}, onPlay = () => {}, best = () => 0, picture = () => {} }) {
  const ROUND = 10;
  let order = [], idx = 0, score = 0, answered = false, history = [], topic = 'all', fresh = !best(), row = 0;
  const used = new Set(); // чтобы вопросы не повторялись, пока не кончатся

  function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  const TOPICS = [['all', 'Всё подряд', () => true], ['organs', 'Органы', (s) => ['skin', 'organs', 'respiratory', 'digestive'].includes(s)], ['frame', 'Кости и мышцы', (s) => ['skeleton', 'muscles'].includes(s)], ['wires', 'Кровь и нервы', (s) => ['circulatory', 'nervous'].includes(s)]];
  function choose() {
    const ok = TOPICS.find((t) => t[0] === topic)[2], pool = QUIZ.map((q, i) => i).filter((i) => ok(DATA[QUIZ[i].target].systems[0]));
    // самый первый раз начинается с пяти главных вопросов, дальше — случайные
    if (fresh && topic === 'all') return [0, 1, 2, 3, 4, ...shuffle(pool.filter((i) => i > 4))].slice(0, ROUND);
    let left = shuffle(pool.filter((i) => !used.has(i)));
    if (left.length < ROUND) { pool.forEach((i) => used.delete(i)); left = [...left, ...shuffle(pool.filter((i) => !left.includes(i)))]; }
    return left.slice(0, ROUND);
  }

  function start() {
    const list = choose(); fresh = false; list.forEach((i) => used.add(i)); row = 0;
    order = list.map((qi) => {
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
      ${idx || history.length ? '' : `<div class="quiz-topics" role="group" aria-label="Тема викторины">${TOPICS.map(([id, name]) => `<button class="chip${id === topic ? ' on' : ''}" data-topic="${id}" aria-pressed="${id === topic}">${name}</button>`).join('')}</div>`}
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
    container.querySelectorAll('[data-topic]').forEach((b) => b.addEventListener('click', () => { topic = b.dataset.topic; start(); }));
    container.scrollTop = 0;
  }

  function answer(i) {
    if (answered) return;
    answered = true;
    const q = order[idx];
    const ok = q.opts[i].correct;
    if (ok) score++;
    row = ok ? row + 1 : 0;
    container.querySelectorAll('.quiz-topics').forEach((t) => t.remove());
    onAnswer(ok);
    history.push({ q: q.q, ok });
    container.querySelectorAll('.option').forEach((b, k) => {
      b.disabled = true;
      if (q.opts[k].correct) { b.classList.add('correct'); b.insertAdjacentHTML('beforeend', '<em>✓ верно</em>'); }
      else if (k === i) { b.classList.add('wrong'); b.insertAdjacentHTML('beforeend', '<em>✗ ваш ответ</em>'); }
    });
    const right = q.opts.find((o) => o.correct).text;
    container.querySelector('.quiz-score').textContent = `Счёт: ${score}${row > 2 ? ` · подряд: ${row}` : ''}`;
    container.querySelector('.fb-slot').innerHTML = `
      <div class="feedback ${ok ? 'ok' : 'no'}">
        ${q.target ? '<canvas class="quiz-pic" width="320" height="240" aria-hidden="true"></canvas>' : ''}
        <div><b>${ok ? '✓ Верно!' : '✗ Неверно.'} Правильный ответ: ${esc(right)}</b>
        ${esc(q.explain)}</div>
      </div>`;
    const cv = container.querySelector('.quiz-pic'); if (cv) requestAnimationFrame(() => picture(q.target, cv));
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
        <div class="quiz-actions" style="justify-content:center"><button class="btn accent" id="quizRestart">Новые вопросы</button><button class="btn" id="quizPlay">Искать органы с Пульсом</button></div>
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
