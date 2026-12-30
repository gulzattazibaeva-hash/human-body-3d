// =============================================================
//  numbers.js — «Моё тело в числах»: сколько ударов сделало сердце,
//  сколько воздуха и крови прошло через тело за прожитые годы.
//  Счёт идёт по таблицам возраста (age.js) и тикает вживую.
// =============================================================
import { ageInfo, yearsWord } from './age.js';

const MIN = 525960; // минут в году
// обычные значения для человека в покое; за год жизни — среднее между возрастами
function perMinute(age) {
  const i = ageInfo(Math.max(1, Math.min(100, Math.round(age))));
  const blood = 5 * (i.weight / 72) ** 0.75, air = i.rr * 0.007 * Math.min(i.weight, 75);
  return { beats: i.hr, breaths: i.rr, blood, air, blinks: 10, sleep: 1 / 60 * (age < 3 ? 12 : age < 13 ? 10 : age < 18 ? 9 : 8) / 24 };
}
export function lifeOf(age) {
  const sum = { beats: 0, breaths: 0, blood: 0, air: 0, blinks: 0, sleep: 0 };
  for (let y = 0; y < age; y++) { const p = perMinute(y + 0.5); for (const k in sum) sum[k] += p[k] * MIN; }
  return { sum, now: perMinute(age) };
}
const LANG = document.documentElement.lang === 'en' ? 'en' : 'ru';
export const big = (n) => Math.floor(n).toLocaleString(LANG);

const ROWS = [
  ['beats', 'ударов сделало сердце', '#ff6b6b', 'M12 20S4 14.5 4 8.8A4.3 4.3 0 0 1 12 6.7a4.3 4.3 0 0 1 8 2.1C20 14.5 12 20 12 20z'],
  ['blood', 'литров крови оно перекачало', '#e0525c', 'M12 3c3.5 4.6 6 7.8 6 11a6 6 0 0 1-12 0c0-3.2 2.5-6.4 6-11z'],
  ['breaths', 'вдохов сделали лёгкие', '#7cc4ec', 'M3 9h11a3 3 0 1 0-3-3M3 13h15a3 3 0 1 1-3 3M3 17h8'],
  ['air', 'литров воздуха через них прошло', '#9fe3ff', 'M6 18h11a4 4 0 0 0 .5-7.9A6 6 0 0 0 6 9.5 4.3 4.3 0 0 0 6 18z'],
  ['blinks', 'раз вы моргнули', '#c9a7ff', 'M2.5 12S6 6 12 6s9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6zM12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z'],
  ['sleep', 'часов вы спали', '#ffd479', 'M19 14.5A8 8 0 0 1 9.5 5a8 8 0 1 0 9.5 9.5z'],
];
// понятные сравнения: бассейн 50 × 25 × 2 м — это 2 500 000 литров, цистерна — 60 000 литров
function compare(L) {
  const pools = L.sum.blood / 2.5e6, cars = L.sum.blood / 6e4, years = L.sum.sleep / 24 / 365.25;
  const n = (v) => (v < 10 ? v.toFixed(1).replace('.', LANG === 'en' ? '.' : ',') : big(v));
  return [pools >= 1 ? `Если перелить всю эту кровь в олимпийские бассейны, их будет ${n(pools)}.` : `Если перелить всю эту кровь в железнодорожные цистерны, их будет ${n(cars)}.`, `Если сложить весь ваш сон, получится столько лет: ${n(years)}.`];
}

export function openNumbers({ age, showAge, toast, share, photoOf }) {
  if (document.querySelector('.numbers')) return;
  const d = document.createElement('dialog'), born = Date.now();
  d.className = 'dlg numbers'; d.setAttribute('aria-labelledby', 'numTitle');
  d.innerHTML = `<header><h2 id="numTitle">Моё тело в числах</h2><button class="x" data-close aria-label="Закрыть">✕</button></header>
    <label class="num-age"><span>Мне</span><input type="number" inputmode="numeric" min="1" max="100" value="${age}" aria-label="Возраст человека"><span data-word></span></label>
    <input class="num-range" type="range" min="1" max="100" value="${age}" aria-label="Возраст человека">
    <ul class="num-list">${ROWS.map(([k, t, c, p]) => `<li style="--c:${c}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${p}"/></svg><b data-k="${k}"></b><span>${t}</span></li>`).join('')}</ul>
    <div class="num-cmp"></div>
    <div class="num-acts"><button class="btn accent" data-pic>Сохранить картинку</button><button class="btn" data-body>Показать тело в этом возрасте</button><button class="btn" data-link>Поделиться</button></div>
    <p class="note">Это примерный подсчёт для человека в покое. У вас числа будут немного другими.</p>`;
  document.body.append(d);
  const q = (s) => d.querySelector(s), num = q('.num-age input'), range = q('.num-range');
  let L, A = age, from = born, timer = 0;
  const value = (k) => L.sum[k] + L.now[k] * (Date.now() - from) / 60000;
  function tick() { for (const [k] of ROWS) { const el = q(`[data-k="${k}"]`), t = big(value(k)); if (el.textContent !== t) el.textContent = t; } }
  function set(a) { A = Math.max(1, Math.min(100, Math.round(a) || 1)); L = lifeOf(A); from = Date.now(); q('[data-word]').textContent = yearsWord(A); q('.num-cmp').innerHTML = compare(L).map((t) => `<p>${t}</p>`).join(''); tick(); }
  num.oninput = () => { if (+num.value >= 1 && +num.value <= 100) { range.value = num.value; set(+num.value); } };
  num.onchange = () => { num.value = A; };
  range.oninput = () => { num.value = range.value; set(+range.value); };
  set(age); timer = setInterval(tick, 200);
  d.addEventListener('close', () => { clearInterval(timer); d.remove(); });
  d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('[data-close]')) d.close(); });
  q('[data-body]').onclick = () => { d.close(); showAge(A); };
  q('[data-link]').onclick = () => share('numbers', 'Моё тело в числах');
  q('[data-pic]').onclick = () => picture(A, value, toast, photoOf);
  d.showModal(); range.focus({ preventScroll: true });
  return d;
}

// картинка 1080 × 1350 для историй и сообщений
function picture(age, value, toast, photoOf) {
  const cv = document.createElement('canvas'), W = cv.width = 1080, H = cv.height = 1350, x = cv.getContext('2d'), F = 'Inter, system-ui, sans-serif';
  const g = x.createRadialGradient(W * 0.75, H * 0.3, 0, W * 0.75, H * 0.3, H * 0.8); g.addColorStop(0, '#33435a'); g.addColorStop(0.55, '#1b212b'); g.addColorStop(1, '#0f1217');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  const heart = document.createElement('canvas'); heart.width = 640; heart.height = 640; photoOf('heart', heart); x.drawImage(heart, 560, 40, 480, 480);
  x.fillStyle = '#fff'; x.font = `700 74px ${F}`; x.fillText('Моё тело', 80, 170); x.fillText('в числах', 80, 254);
  x.fillStyle = '#4fc3f7'; x.font = `700 60px ${F}`; x.fillText(`${age} ${yearsWord(age)}`, 80, 370);
  ROWS.forEach(([k, t, c], i) => {
    const y = 560 + i * 116;
    x.fillStyle = c; x.beginPath(); x.roundRect(80, y - 52, 10, 84, 5); x.fill();
    x.fillStyle = '#fff'; x.font = `700 54px ${F}`; x.fillText(big(value(k)), 116, y - 4);
    x.fillStyle = '#b4bfcc'; x.font = `500 30px ${F}`; x.fillText(t, 116, y + 34);
  });
  x.fillStyle = '#fff'; x.font = `700 32px ${F}`; x.fillText('Human Body Lab', 80, H - 48);
  x.fillStyle = '#8fa3b8'; x.font = `500 28px ${F}`; const s = 'А сколько у вас?'; x.fillText(s, W - 80 - x.measureText(s).width, H - 48);
  cv.toBlob(async (b) => {
    const name = `human-body-lab-${age}.png`, file = new File([b], name, { type: 'image/png' });
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    toast('Картинка сохранена в «Загрузки».');
  });
}
