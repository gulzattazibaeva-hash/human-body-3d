// =============================================================
//  settings.js — окно «Настройки», секретный код, новогоднее
//  послание и режим разработчика со своими «игрушками».
// =============================================================
import * as THREE from 'three';
import { settings, saveSettings, LEVELS } from './perf.js';
import { tsk } from './sound.js';

export const CODE = '5511';
const FPS = [[30, '30'], [60, '60'], [120, '120'], [0, 'Без границы']];
const QUAL = [['auto', 'Авто'], ['low', 'Низкая'], ['medium', 'Средняя'], ['high', 'Высокая']];

export function initSettings({ perf, limiter, scene, studio, wake, toast, switchView, openLab, openPet, openWoman, meetCat, onDev }) {
  const $ = (s) => document.querySelector(s);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ex = { speed: 1, grid: false, snow: null, disco: false, get active() { return !!ex.snow || ex.disco; } };

  // ---------------- окно настроек ----------------
  const dlg = document.createElement('dialog');
  dlg.className = 'dlg set-dlg'; dlg.setAttribute('aria-labelledby', 'setTitle');
  document.body.append(dlg);
  let page = 'main', typed = '';
  const seg = (name, list, cur) => `<div class="seg" role="group">${list.map(([v, t]) => `<button data-${name}="${v}" aria-pressed="${String(v) === String(cur)}" class="${String(v) === String(cur) ? 'on' : ''}">${t}</button>`).join('')}</div>`;
  const toggle = (id, text, on, hint = '') => `<label class="switch"><input type="checkbox" id="${id}" ${on ? 'checked' : ''}><i></i><span>${text}${hint ? `<small>${hint}</small>` : ''}</span></label>`;
  function draw() {
    if (page === 'code') {
      dlg.innerHTML = `<header><h2 id="setTitle">Введите код</h2><button class="x" data-close aria-label="Закрыть">✕</button></header>
        <div class="dots" aria-live="polite" aria-label="Введено цифр: ${typed.length}">${[0, 1, 2, 3].map((i) => `<i class="${i < typed.length ? 'on' : ''}"></i>`).join('')}</div>
        <div class="keypad">${[1, 2, 3, 4, 5, 6, 7, 8, 9, '←', 0, '⌫'].map((k) => `<button data-key="${k}" aria-label="${k === '←' ? 'Назад к настройкам' : k === '⌫' ? 'Стереть' : k}">${k}</button>`).join('')}</div>`;
      dlg.querySelectorAll('[data-key]').forEach((b) => (b.onclick = () => press(b.dataset.key)));
    } else if (page === 'dev') {
      dlg.innerHTML = `<header><h2 id="setTitle">Режим разработчика</h2><button class="x" data-close aria-label="Закрыть">✕</button></header>
        <div class="dev-go">
          <button data-go="dance"><b>13 новых танцев</b><span>Чарльстон, танго, брейк‑данс, хоровод…</span></button>
          <button data-go="hero"><b>12 полководцев</b><span>Наполеон, Кутузов, Македонский: органы, жизнь и фразы</span></button>
          <button data-go="disease"><b>5 новых болезней</b><span>Бронхит, гепатит А, гипотиреоз, атеросклероз, артроз</span></button>
          <button data-go="cat"><b>Кошка Снежинка</b><span>Мурлычет, ловит снежинки. Шерсть, мышцы, скелет и все органы</span></button>
          <button data-go="floor"><b>Танцпол</b><span>Пульс и Снежинка танцуют в очках: брейк‑данс, вальс, танго…</span></button>
          <button data-go="woman"><b>Женщина</b><span>Все слои и органы, любой возраст, работы и танцы</span></button>
        </div>
        <h3>Опыты со сценой</h3>
        ${toggle('dGrid', 'Сетка модели', ex.grid, 'видно, из каких треугольников собрано тело')}
        ${toggle('dSnow', 'Снег', !!ex.snow)}
        ${toggle('dDisco', 'Дискосвет', ex.disco)}
        <h3>Скорость времени</h3>${seg('speed', [[0.25, '¼'], [0.5, '½'], [1, 'Обычная'], [2, '2×']], ex.speed)}
        <div class="btn-row"><button class="btn" data-party>Показать послание ещё раз</button><button class="btn" data-off>Выключить режим</button></div>`;
      dlg.querySelectorAll('[data-go]').forEach((b) => (b.onclick = () => { dlg.close(); const g = b.dataset.go; if (g === 'woman') openWoman(); else if (g === 'cat' || g === 'floor') openPet(g); else openLab(g === 'hero' ? 'h_napoleon' : g === 'dance' ? 'charleston' : 'bronchitis'); }));
      $('#dGrid').onchange = (e) => { ex.grid = e.target.checked; grid(); };
      $('#dSnow').onchange = (e) => snow(e.target.checked);
      $('#dDisco').onchange = (e) => { ex.disco = e.target.checked; if (!ex.disco) studio.key.color.set(0xfff0df); };
      dlg.querySelectorAll('[data-speed]').forEach((b) => (b.onclick = () => { ex.speed = +b.dataset.speed; draw(); }));
      dlg.querySelector('[data-party]').onclick = () => { dlg.close(); party(); };
      dlg.querySelector('[data-off]').onclick = () => { setDev(false); dlg.close(); toast('Режим разработчика выключен.'); };
    } else {
      dlg.innerHTML = `<header><h2 id="setTitle">Настройки</h2><button class="x" data-close aria-label="Закрыть">✕</button></header>
        <h3>Граница FPS</h3>${seg('fps', FPS, settings.fps)}
        <p class="note">FPS — сколько кадров в секунду рисует устройство. 30 бережёт батарею телефона, 60 — плавно. Больше, чем умеет экран, не получится.</p>
        <h3>Графика</h3>${seg('q', QUAL, settings.q)}
        <p class="note">${settings.q === 'auto' ? `Сайт сам подбирает уровень. Сейчас: ${LEVELS[perf.level].name.toLowerCase()}.` : 'Если картинка тормозит, выберите уровень ниже или «Авто».'}</p>
        ${toggle('sFps', 'Показывать счётчик FPS', settings.show)}
        ${toggle('sSound', 'Звуки', settings.sound !== false, 'цыканье и лай Пульса, сигналы игры')}
        ${settings.dev ? '<button class="btn wide accent" data-dev>Режим разработчика</button>' : ''}
        <button class="secret" data-secret aria-label="Снежинка">❄</button>`;
      dlg.querySelectorAll('[data-fps]').forEach((b) => (b.onclick = () => { settings.fps = +b.dataset.fps; saveSettings(); draw(); }));
      dlg.querySelectorAll('[data-q]').forEach((b) => (b.onclick = () => { perf.setQuality(b.dataset.q); saveSettings(); wake(); draw(); }));
      $('#sFps').onchange = (e) => { settings.show = e.target.checked; saveSettings(); meter.hidden = !settings.show; };
      $('#sSound').onchange = (e) => { settings.sound = e.target.checked; saveSettings(); if (settings.sound) tsk(2); };
      const d = dlg.querySelector('[data-dev]'); if (d) d.onclick = () => { page = 'dev'; draw(); };
      dlg.querySelector('[data-secret]').onclick = () => { page = 'code'; typed = ''; draw(); };
    }
    dlg.querySelector('[data-close]').onclick = () => dlg.close();
  }
  function press(k) {
    if (k === '←') { page = 'main'; draw(); return; }
    if (k === '⌫') typed = typed.slice(0, -1); else if (typed.length < 4) typed += k;
    draw();
    if (typed.length < 4) return;
    if (typed === CODE) { openAudio(); setTimeout(() => { dlg.close(); party(); }, 180); } else {
      const d = dlg.querySelector('.dots'); d.classList.add('bad');
      setTimeout(() => { typed = ''; if (page === 'code' && dlg.open) draw(); }, 550);
    }
  }
  dlg.addEventListener('keydown', (e) => { if (page === 'code') { if (/^\d$/.test(e.key)) press(e.key); else if (e.key === 'Backspace') press('⌫'); } });
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  const open = (p) => { page = p; typed = ''; draw(); dlg.showModal(); };
  $('#setBtn').onclick = () => open('main');
  $('#devBtn').onclick = () => open('dev');

  // ---------------- счётчик ----------------
  const meter = $('#fpsMeter'); meter.hidden = !settings.show;
  limiter.onFps = (n, rest) => {
    if (!settings.show) return;
    const i = perf.info();
    meter.textContent = rest ? 'покой · картинка не меняется' : `${n} FPS${settings.dev ? ` · ${LEVELS[perf.level].name.toLowerCase()} · ×${perf.ratio.toFixed(2)} · ${Math.round(i.triangles / 1000)} тыс. треуг. · ${i.calls} вызовов` : ''}`;
  };

  function setDev(on) {
    settings.dev = on; saveSettings();
    $('#devBtn').hidden = !on;
    if (!on) { ex.grid = false; grid(); snow(false); ex.disco = false; studio.key.color.set(0xfff0df); ex.speed = 1; }
    onDev(on); wake();
  }

  // ---------------- игрушки ----------------
  function grid() { scene.traverse((o) => { if (o.isMesh && o.material.isMeshStandardMaterial && o !== studio.floor && !o.isInstancedMesh && !o.userData.fur) o.material.wireframe = ex.grid; }); wake(); }
  function snow(on) {
    if (!on) { if (ex.snow) { scene.remove(ex.snow); ex.snow.geometry.dispose(); ex.snow.material.dispose(); ex.snow = null; wake(); } return; }
    if (ex.snow) return;
    const n = 900, p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { p[i * 3] = (Math.random() - 0.5) * 4; p[i * 3 + 1] = Math.random() * 2.6; p[i * 3 + 2] = (Math.random() - 0.5) * 4; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const c = document.createElement('canvas'); c.width = c.height = 32;
    const x = c.getContext('2d'), r = x.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, '#fff'); r.addColorStop(0.5, 'rgba(255,255,255,.7)'); r.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = r; x.fillRect(0, 0, 32, 32);
    ex.snow = new THREE.Points(g, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(c), size: 0.022, transparent: true, depthWrite: false, opacity: 0.9 }));
    ex.snow.frustumCulled = false; ex.snow.raycast = () => {}; ex.snow.renderOrder = 30;
    scene.add(ex.snow); wake();
  }
  let gridAt = 0;
  ex.update = (dt, t) => {
    if (ex.grid && t - gridAt > 0.5) { gridAt = t; grid(); }
    if (ex.disco) studio.key.color.setHSL((t * 0.22) % 1, 0.85, 0.62);
    if (ex.snow) {
      const a = ex.snow.geometry.attributes.position, p = a.array;
      for (let i = 0; i < p.length; i += 3) {
        p[i + 1] -= dt * (0.16 + (i % 7) * 0.02); p[i] += Math.sin(t * 0.8 + i) * dt * 0.06;
        if (p[i + 1] < 0) p[i + 1] = 2.6;
      }
      a.needsUpdate = true;
    }
  };

  // ---------------- новогоднее послание ----------------
  let ac = null;
  function openAudio() { const AC = window.AudioContext || window.webkitAudioContext; if (!ac && AC) ac = new AC(); if (ac && ac.state === 'suspended') ac.resume().catch(() => {}); }
  // «Jingle Bells» (1857, общественное достояние) — колокольчики: [нота, доли]
  const TUNE = [[76, 1], [76, 1], [76, 2], [76, 1], [76, 1], [76, 2], [76, 1], [79, 1], [72, 1.5], [74, 0.5], [76, 4], [77, 1], [77, 1], [77, 1.5], [77, 0.5], [77, 1], [76, 1], [76, 1], [76, 0.5], [76, 0.5], [76, 1], [74, 1], [74, 1], [76, 1], [74, 2], [79, 2],
    [76, 1], [76, 1], [76, 2], [76, 1], [76, 1], [76, 2], [76, 1], [79, 1], [72, 1.5], [74, 0.5], [76, 4], [77, 1], [77, 1], [77, 1.5], [77, 0.5], [77, 1], [76, 1], [76, 1], [76, 0.5], [76, 0.5], [79, 1], [79, 1], [77, 1], [74, 1], [72, 4]];
  const BASS = [48, 48, 48, 48, 53, 48, 50, 43];
  function tune() {
    if (!ac) return () => {};
    const out = ac.createGain(), lim = ac.createDynamicsCompressor(); out.gain.value = 0.5; out.connect(lim).connect(ac.destination);
    const beat = 60 / 196, hz = (m) => 440 * 2 ** ((m - 69) / 12);
    const bell = (m, at, len, v, partials) => { for (const [k, a] of partials) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = hz(m) * k; g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(v * a, at + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, at + len / Math.sqrt(k)); o.connect(g).connect(out); o.start(at); o.stop(at + len + 0.05); } };
    let stop = false, timer = 0;
    const total = TUNE.reduce((s, n) => s + n[1], 0) * beat;
    const loop = (t0) => {
      if (stop) return;
      let t = t0; for (const [m, d] of TUNE) { bell(m + 12, t, 1.1, 0.16, [[1, 1], [2.76, 0.35], [5.4, 0.14]]); t += d * beat; }
      for (let i = 0; i * beat < total; i += 2) { const b = BASS[Math.floor(i / 4) % 8]; bell(b, t0 + i * beat, 0.4, 0.22, [[1, 1], [2, 0.2]]); bell(b + 16, t0 + (i + 1) * beat, 0.22, 0.05, [[1, 1]]); bell(b + 19, t0 + (i + 1) * beat, 0.22, 0.05, [[1, 1]]); }
      timer = setTimeout(() => loop(t0 + total + beat * 2), (t0 + total - ac.currentTime) * 1000);
    };
    loop(ac.currentTime + 0.15);
    return () => { stop = true; clearTimeout(timer); out.gain.setTargetAtTime(0, ac.currentTime, 0.15); setTimeout(() => out.disconnect(), 900); };
  }
  function party() {
    openAudio();
    const now = new Date(), year = now.getMonth() >= 6 ? now.getFullYear() + 1 : now.getFullYear();
    const d = document.createElement('dialog'); d.className = 'party'; d.setAttribute('aria-labelledby', 'nyTitle');
    const cols = ['#ff5a5f', '#ffd166', '#4ade80', '#4fc3f7', '#e879f9'];
    d.innerHTML = `<canvas aria-hidden="true"></canvas>
      <div class="garland" aria-hidden="true">${Array.from({ length: 24 }, (_, i) => `<i style="--c:${cols[i % 5]};--d:${(i % 5) * 0.24}s;--y:${Math.round(Math.abs(Math.sin(i / 24 * Math.PI * 4)) * 22)}px"></i>`).join('')}</div>
      <button class="ny-sound" aria-pressed="true">Музыка: вкл.</button>
      <div class="ny-card">
        <p class="ny-top">Секретное послание</p>
        <h2 id="nyTitle">С Новым<br><span>${year}</span><br>годом!</h2>
        <p>Пусть сердце бьётся ровно, лёгкие дышат легко, а смех звучит каждый день. Здоровья тебе и твоей семье!</p>
        <button class="ny-ok" autofocus>ОК</button>
        <small>Вы открыли секретный режим. Нажмите «ОК»: кто‑то уже ждёт</small>
      </div>`;
    document.body.append(d); d.showModal();
    let stopTune = tune();
    const mus = d.querySelector('.ny-sound');
    mus.onclick = () => { if (stopTune) { stopTune(); stopTune = null; } else { openAudio(); stopTune = tune(); } mus.setAttribute('aria-pressed', !!stopTune); mus.textContent = `Музыка: ${stopTune ? 'вкл.' : 'выкл.'}`; };
    // --- небо: звёзды, снег, салют, ёлка ---
    const cv = d.querySelector('canvas'), x = cv.getContext('2d');
    let W = 0, H = 0, raf = 0, last = performance.now(), boom = 0, T = 0; const R = Math.random;
    const size = () => { const k = Math.min(devicePixelRatio || 1, 1.5); W = innerWidth; H = innerHeight; cv.width = W * k; cv.height = H * k; x.setTransform(k, 0, 0, k, 0, 0); };
    size(); addEventListener('resize', size);
    const small = W < 700, flakes = Array.from({ length: small ? 70 : 150 }, () => ({ x: R(), y: R(), r: 0.8 + R() * 2.6, v: 0.03 + R() * 0.06, p: R() * 6 })), stars = Array.from({ length: 90 }, () => [R(), R() * 0.8, R() * 1.3 + 0.3, R() * 6]);
    const rockets = [], sparks = [], lights = Array.from({ length: 46 }, (_, i) => { const v = (i + 0.6) / 46; return [v, (i * 0.618 % 1) * 2 - 1, cols[i % 5], R() * 6]; });
    function tree(cx, base, h) {
      x.fillStyle = '#4a2f1d'; x.fillRect(cx - h * 0.035, base - h * 0.1, h * 0.07, h * 0.1);
      for (let l = 0; l < 5; l++) {
        const y0 = base - h * (0.08 + l * 0.165), hh = h * (0.3 - l * 0.022), w = h * (0.31 - l * 0.055);
        const g = x.createLinearGradient(cx - w, 0, cx + w, 0); g.addColorStop(0, '#0f5130'); g.addColorStop(0.45, '#1d7a48'); g.addColorStop(1, '#0a3a23');
        x.fillStyle = g; x.beginPath(); x.moveTo(cx, y0 - hh); x.quadraticCurveTo(cx + w * 0.35, y0 - hh * 0.35, cx + w, y0); 
        for (let i = 6; i >= -6; i--) x.quadraticCurveTo(cx + w * (i + 0.5) / 6.5, y0 + h * 0.028, cx + w * i / 6.5, y0 - h * 0.004);
        x.quadraticCurveTo(cx - w * 0.35, y0 - hh * 0.35, cx, y0 - hh); x.fill();
        x.strokeStyle = 'rgba(255,255,255,.5)'; x.lineWidth = h * 0.007; x.beginPath(); x.moveTo(cx - w * 0.92, y0 - h * 0.012); x.quadraticCurveTo(cx - w * 0.3, y0 - hh * 0.36, cx - w * 0.06, y0 - hh * 0.86); x.stroke();
      }
      for (const [v, u, c, p] of lights) {
        const y = base - h * (0.1 + v * 0.82), w = h * 0.27 * (1 - v) * u, b = 0.55 + 0.45 * Math.sin(T * 3 + p), r = h * 0.011;
        x.globalAlpha = 0.28 * b; x.fillStyle = c; x.beginPath(); x.arc(cx + w, y, r * 3, 0, 7); x.fill(); x.globalAlpha = 0.5 + 0.5 * b; x.beginPath(); x.arc(cx + w, y, r, 0, 7); x.fill();
      }
      x.globalAlpha = 1; x.save(); x.translate(cx, base - h * 1.05); x.rotate(Math.sin(T) * 0.12); x.fillStyle = '#ffd94f'; x.shadowColor = '#ffd94f'; x.shadowBlur = 24; x.beginPath();
      for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = h * (i % 2 ? 0.022 : 0.052); x.lineTo(Math.cos(a) * q, Math.sin(a) * q); } x.fill(); x.restore();
    }
    function frame(n) {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (n - last) / 1000); last = n; T += dt;
      const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#070b22'); g.addColorStop(0.6, '#15224d'); g.addColorStop(1, '#2b3f78'); x.fillStyle = g; x.fillRect(0, 0, W, H);
      x.fillStyle = '#fff'; for (const [a, b, r, p] of stars) { x.globalAlpha = 0.4 + 0.5 * Math.sin(T * 1.5 + p) ** 2; x.fillRect(a * W, b * H, r, r); } x.globalAlpha = 1;
      // салют
      if (T > boom) { boom = T + (calm ? 2.4 : 0.55 + R() * 0.7); rockets.push({ x: W * (0.1 + R() * 0.8), y: H, v: H * (0.75 + R() * 0.25), top: H * (0.1 + R() * 0.32), c: cols[Math.floor(R() * 5)] }); }
      x.globalCompositeOperation = 'lighter';
      for (let i = rockets.length - 1; i >= 0; i--) {
        const q = rockets[i]; q.y -= q.v * dt; x.fillStyle = '#ffe9b0'; x.fillRect(q.x - 1, q.y, 2, 16);
        if (q.y < q.top) { rockets.splice(i, 1); const m = small ? 46 : 84, s = Math.min(W, H) * (0.24 + R() * 0.2), ring = R() < 0.35; for (let k = 0; k < m; k++) { const a = k / m * Math.PI * 2 + R() * 0.1, v = s * (ring ? 1 : 0.25 + R() * 0.85); sparks.push({ x: q.x, y: q.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: 1, c: R() < 0.2 ? '#fff' : q.c }); } }
      }
      x.lineWidth = 2; x.lineCap = 'round';
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i]; s.l -= dt * 0.62; if (s.l <= 0) { sparks.splice(i, 1); continue; }
        const f = Math.exp(-dt * 1.7); s.vx *= f; s.vy = s.vy * f + H * 0.09 * dt; s.x += s.vx * dt; s.y += s.vy * dt;
        x.globalAlpha = Math.min(1, s.l * 1.4); x.strokeStyle = s.c; x.beginPath(); x.moveTo(s.x, s.y); x.lineTo(s.x - s.vx * 0.05, s.y - s.vy * 0.05); x.stroke();
      }
      x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1;
      // сугробы и ёлки
      const hill = (y, a, c) => { x.fillStyle = c; x.beginPath(); x.moveTo(0, H); for (let i = 0; i <= 20; i++) x.lineTo(i / 20 * W, H * y + Math.sin(i * 0.55 + a) * H * 0.018); x.lineTo(W, H); x.fill(); };
      hill(0.86, 0, '#8fa7dc'); 
      if (W > 820) { tree(W * 0.13, H * 0.93, H * 0.58); tree(W * 0.87, H * 0.93, H * 0.58); } else { tree(W * 0.17, H * 0.955, H * 0.2); tree(W * 0.83, H * 0.955, H * 0.2); }
      hill(0.93, 2, '#e9f0ff');
      x.fillStyle = '#fff'; for (const f of flakes) { f.y += f.v * dt * 1.6; if (f.y > 1.02) f.y = -0.02; x.globalAlpha = 0.85; x.beginPath(); x.arc((f.x + Math.sin(T * 0.7 + f.p) * 0.012) * W, f.y * H, f.r, 0, 7); x.fill(); } x.globalAlpha = 1;
    }
    raf = requestAnimationFrame(frame);
    const done = () => {
      cancelAnimationFrame(raf); removeEventListener('resize', size); if (stopTune) stopTune(); d.remove();
      setDev(true); meetCat();
    };
    d.querySelector('.ny-ok').onclick = done;
    d.addEventListener('cancel', (e) => { e.preventDefault(); done(); });
  }
  ex.party = party; ex.setDev = setDev; ex.openDev = () => open('dev'); ex.setSnow = snow;
  $('#devBtn').hidden = !settings.dev;
  if (settings.dev) onDev(true);
  return ex;
}
