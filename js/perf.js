// =============================================================
//  perf.js — скорость: граница FPS, уровни графики и упрощённые
//  сетки. Точки модели не меняются, меняется только список
//  треугольников: издалека мелкие объединяются, а кожа под одеждой
//  не рисуется совсем. Поэтому возраст, позы и линза работают как раньше.
// =============================================================
import * as THREE from 'three';
import { setAniso } from './look.js';

const KEY = 'hbl-settings';
export const settings = { fps: 60, q: 'auto', show: false, dev: false, sound: true, hello: false };
try { Object.assign(settings, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* хранилище закрыто — живём без него */ }
export function saveSettings() { try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch (e) { /* то же */ } }

export const LEVELS = {
  low: { name: 'Низкая', ratio: 1, far: 0.8, shadow: 0, gloss: false, lite: true, aniso: 1, fur: 0 },
  medium: { name: 'Средняя', ratio: 1.5, far: 1.3, shadow: 1024, gloss: false, lite: false, aniso: 1, fur: 7 },
  high: { name: 'Высокая', ratio: 2, far: 2.1, shadow: 2048, gloss: true, lite: false, aniso: 4, fur: 13 },
};
const ORDER = ['low', 'medium', 'high'];

// ---------------- упрощение: соседние точки → одна ----------------
function coarse(geo, src, cell) {
  const p = geo.attributes.position, n = geo.attributes.normal, K = geo.attributes.color, N = p.count, bal = new Float64Array(N);
  // у внутренней точки каждый сосед встречается «туда» и «обратно» по разу; на краю баланс не нулевой
  for (let i = 0; i < src.length; i += 3) {
    const a = src[i], b = src[i + 1], c = src[i + 2];
    bal[a] += b - c; bal[b] += c - a; bal[c] += a - b;
  }
  const map = new Map(), sum = [], own = new Int32Array(N).fill(-1);
  const used = new Uint8Array(N); for (let i = 0; i < src.length; i++) used[src[i]] = 1;
  for (let i = 0; i < N; i++) {
    if (!used[i] || bal[i]) continue; // край остаётся на месте, чтобы между частями не было щелей
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const o = n ? (n.getX(i) > 0 ? 1 : 0) + (n.getY(i) > 0 ? 2 : 0) + (n.getZ(i) > 0 ? 4 : 0) : 0;
    const k = (((Math.floor(x / cell) + 2048) * 4096 + Math.floor(y / cell) + 2048) * 4096 + Math.floor(z / cell) + 2048) * 8 + o;
    const w = K ? (Math.min(3, K.getX(i) * 4 | 0) * 4 + Math.min(3, K.getY(i) * 4 | 0)) * 4 + Math.min(3, K.getZ(i) * 4 | 0) : 0; // разные цвета не смешиваем
    let q = map.get(k * 64 + w);
    if (q === undefined) { q = sum.length; map.set(k * 64 + w, q); sum.push([0, 0, 0, 0, -1, 1e9]); }
    const s = sum[q]; s[0] += x; s[1] += y; s[2] += z; s[3]++; own[i] = q;
  }
  for (let i = 0; i < N; i++) {
    if (own[i] < 0) continue;
    const s = sum[own[i]], d = (p.getX(i) - s[0] / s[3]) ** 2 + (p.getY(i) - s[1] / s[3]) ** 2 + (p.getZ(i) - s[2] / s[3]) ** 2;
    if (d < s[5]) { s[5] = d; s[4] = i; }
  }
  const out = [], r = (i) => (own[i] < 0 ? i : sum[own[i]][4]);
  for (let i = 0; i < src.length; i += 3) { const a = r(src[i]), b = r(src[i + 1]), c = r(src[i + 2]); if (a !== b && b !== c && a !== c) out.push(a, b, c); }
  return out;
}
// ---------------- кожа, которую всё равно не видно под тканью ----------------
function strip(rest, src, hidden) {
  const h = new Uint8Array(rest.length / 3);
  for (let i = 0; i < h.length; i++) h[i] = hidden(Math.abs(rest[i * 3]), rest[i * 3 + 1], rest[i * 3 + 2]) ? 1 : 0;
  const out = [];
  for (let i = 0; i < src.length; i += 3) if (!(h[src[i]] && h[src[i + 1]] && h[src[i + 2]])) out.push(src[i], src[i + 1], src[i + 2]);
  return out;
}

// уровень по видеокарте; спрашиваем отдельным маленьким холстом, ещё до создания сцены
let guessed = null;
export function guess() {
  if (guessed) return guessed;
  const phone = matchMedia('(pointer: coarse)').matches;
  let gpu = '';
  try {
    const gl = document.createElement('canvas').getContext('webgl2'), e = gl.getExtension('WEBGL_debug_renderer_info');
    gpu = e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : '';
    const l = gl.getExtension('WEBGL_lose_context'); if (l) l.loseContext();
  } catch (e) { /* неизвестная видеокарта */ }
  if (/SwiftShader|llvmpipe|Basic Render|HD Graphics [234]\d{3}\b|HD Graphics Family|Mali-[4T]|Adreno \(TM\) [345]\d\d/i.test(gpu)) return (guessed = 'low');
  return (guessed = phone || /Intel|Mali|Adreno|PowerVR/i.test(gpu) ? 'medium' : 'high');
}
// сглаживание краёв стоит дорого: на плотных экранах телефонов и слабых видеокартах оно не нужно
export const wantAA = () => (settings.q === 'auto' ? guess() : settings.q) !== 'low' && (window.devicePixelRatio || 1) < 1.9;

// сколько точек рисовать на одну точку страницы; на плотных экранах телефонов меньше единицы нельзя — видно квадратики
const dense = () => (window.devicePixelRatio || 1) >= 1.9;
const capOf = (lv) => Math.min(window.devicePixelRatio || 1, LEVELS[lv].ratio + (dense() ? 0.3 : 0));
const floorOf = (lv) => (dense() ? 1 : lv === 'low' ? 0.65 : 0.8);

export function initPerf({ renderer, scene, studio }) {
  const items = [], mats = new Set();
  let hem = 0.62, queue = [], level = 'high', ratio = 1, first = true;
  const HIDE = {
    cloth: (x, y, z) => y < 0.095 || (y > hem && y < 1.44 - 0.36 * z + 2.2 * x * x && (x < 0.19 || (x - 0.2) * 0.105 - 0.994 * (y - 1.31) < 0.108)),
    gear: (x, y) => y < 1.455 && !(y < 0.9 && x > 0.19),
  };
  const attr = (a, n) => new THREE.BufferAttribute(n > 65535 ? new Uint32Array(a) : new Uint16Array(a), 1);

  function add(root, { skin = null, cell = 0.0055 } = {}) {
    root.updateMatrixWorld(true);
    root.traverse((o) => {
      if (!o.isMesh || o.isInstancedMesh || !o.geometry.index || o.userData.perf) return;
      o.userData.perf = true;
      const g = o.geometry, isSkin = !!skin && skin.includes(o), n = g.index.count / 3;
      if (n < 2500 && !isSkin) return;
      const it = { o, g, full: g.index, v: {}, cell, isSkin, n, now: '|' };
      if (isSkin) { it.rest = new Float32Array(g.attributes.position.count * 3); const v = new THREE.Vector3(); for (let i = 0; i < it.rest.length / 3; i++) v.fromBufferAttribute(g.attributes.position, i).applyMatrix4(o.matrixWorld).toArray(it.rest, i * 3); }
      g.userData.fullIndex = g.index;
      items.push(it);
      queue.push([it, 'far|']);
      if (isSkin) queue.push([it, '|cloth'], [it, 'far|cloth']);
    });
    dress(root);
  }
  function build(it, key) {
    if (it.v[key]) return it.v[key];
    const [far, hide] = key.split('|');
    let a = it.full.array;
    if (hide) a = strip(it.rest, a, HIDE[hide]);
    if (far && it.n >= 2500) a = coarse(it.g, a, it.cell);
    return (it.v[key] = attr(a, it.g.attributes.position.count));
  }
  const put = (it, ix, key) => { if (it.now !== key) { it.g.setIndex(ix); it.now = key; } };

  // ---------------- материалы под выбранный уровень ----------------
  function dress(root) {
    root.traverse((o) => { for (const m of Array.isArray(o.material) ? o.material : o.material ? [o.material] : []) if (m.isMeshStandardMaterial && !mats.has(m)) { mats.add(m); m.userData.gloss = [m.sheen || 0, m.clearcoat || 0]; look(m); } });
  }
  function look(m) {
    const L = LEVELS[level], [s, c] = m.userData.gloss;
    if (m.isMeshPhysicalMaterial) { m.sheen = L.gloss ? s : 0; m.clearcoat = L.gloss ? c : 0; }
    if (m.userData.lens) { m.defines = { ...m.defines }; if (L.lite) m.defines.LITE = ''; else delete m.defines.LITE; }
    m.needsUpdate = true;
  }
  const blob = (() => { // мягкое пятно под ногами вместо настоящей тени
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(0,0,0,.6)'); g.addColorStop(0.5, 'rgba(0,0,0,.28)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.6), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.y = 0.001; m.renderOrder = -1; m.visible = false; scene.add(m);
    return m;
  })();
  const api = {
    add, dress, pending: false, ratio: 1, fps: 0, onResize: null, onLevel: null,
    get level() { return level; }, get L() { return LEVELS[level]; },
    info: () => renderer.info.render,
    // Новые шейдеры видеокарта готовит секундами. Не ждём её на месте (страница бы замерла),
    // а оставляем прежний кадр, пока всё не будет готово
    gate(camera) {
      const P = renderer.info.programs;
      if (api.pending) { if (P.some((p) => !p.isReady())) { note.hidden = performance.now() - asked < 400; return false; } api.pending = false; note.hidden = true; }
      const list = [];
      scene.traverseVisible((o) => { const m = o.material; if (m && !Array.isArray(m) && done.get(m) !== m.version) { done.set(m, m.version); list.push(o); } });
      if (!list.length) return true;
      renderer.compile({ traverse: (f) => list.forEach(f), traverseVisible: () => {} }, camera, scene);
      if (P.some((p) => !p.isReady())) { api.pending = true; asked = performance.now(); return false; }
      return true;
    },
    // вернуть полные сетки (для точных лучей по коже)
    full() { for (const it of items) put(it, it.full, '|'); },
    setHem(y) { hem = y + 0.02; },
    again() { first = true; }, // следующий apply() настроит всё заново
    apply(lv, keepRatio) {
      const was = level; level = lv;
      const L = LEVELS[lv], max = capOf(lv);
      ratio = keepRatio ? Math.min(ratio, max) : max;
      dots();
      if (was !== lv || first) {
        first = false;
        for (const m of mats) look(m);
        setAniso(L.aniso);
        const key = studio.key;
        for (const l of studio.extra) l.visible = lv !== 'low';
        key.castShadow = !!L.shadow; blob.visible = !L.shadow;
        if (L.shadow && key.shadow.mapSize.x !== L.shadow) { key.shadow.mapSize.set(L.shadow, L.shadow); if (key.shadow.map) { key.shadow.map.dispose(); key.shadow.map = null; } }
        renderer.shadowMap.needsUpdate = true;
        if (api.onLevel) api.onLevel(L);
      }
      if (api.onResize) api.onResize();
    },
    setQuality(q) { settings.q = q; sum = n = calm = 0; skip = 2; api.apply(q === 'auto' ? guess() : q); },
    // раз в кадр: какая сетка нужна. hide: '' | 'cloth' | 'gear', d — расстояние до модели
    pick(d, hide) {
      if (queue.length) { const t = performance.now(); while (queue.length && performance.now() - t < 5) build(...queue.shift()); }
      const far = d > LEVELS[level].far ? 'far' : '';
      for (const it of items) {
        const key = far + '|' + (it.isSkin ? hide : '');
        if (it.now === key || !it.o.visible) continue;
        if (key === '|') put(it, it.full, key); else if (it.v[key] || !queue.length) put(it, build(it, key), key);
      }
    },
    // если кадров не хватает: сначала чуть меньше точек, потом уровень ниже.
    // Решаем по среднему за окно в 0,7 с, чтобы один долгий кадр ничего не менял
    adapt(dt, drawn) {
      if (document.hidden || dt > 0.5 || !drawn || queue.length) return;
      sum += dt; n++;
      if (sum < 0.7) return;
      const avg = sum / n, want = Math.max(1 / 42, settings.fps ? 1.25 / settings.fps : 0), max = capOf(level), min = floorOf(level);
      sum = n = 0;
      if (skip) { skip--; return; }
      if (avg > want) {
        calm = 0;
        if (ratio > min + 0.01) { ratio = Math.max(min, ratio * Math.max(0.72, Math.min(0.94, Math.sqrt(want / avg)))); resize(); skip = 1; }
        else if (settings.q === 'auto' && level !== 'low') { ratio = dense() ? 1.3 : 1; api.apply(ORDER[ORDER.indexOf(level) - 1], true); skip = 2; }
      } else if (avg < want * 0.86 && ratio < max && ++calm > 14) { calm = 0; ratio = Math.min(max, ratio * 1.08); resize(); }
    },
  };
  const done = new WeakMap(), note = document.querySelector('#gpuNote');
  let asked = 0;
  let sum = 0, n = 0, calm = 0, skip = 2;
  function dots() { api.ratio = ratio; if (renderer.getPixelRatio() !== ratio) renderer.setPixelRatio(ratio); }
  const resize = () => { dots(); if (api.onResize) api.onResize(); };
  return api;
}

// ---------------- граница FPS ----------------
export function initLimiter() {
  let last = 0, n = 0, from = 0, prev = 0, gap = 16.7;
  const lim = { fps: 0, onFps: null, idle: 0,
    // кадр нарисован (drawn) или пропущен, потому что ничего не меняется
    count(drawn) { if (drawn) n++; else lim.idle++; },
    // пора ли рисовать новый кадр
    ready(now) {
      const step = settings.fps ? 1000 / settings.fps : 0;
      if (now > prev) gap += (Math.min(100, now - prev) - gap) * 0.1; // как часто нас вообще зовут
      prev = now;
      if (step && now - last < step - gap * 0.45) return false;
      last = step ? Math.max(now - step, last + step) : now;
      if (now - last > 1000) last = now;
      if (now - from >= 500) { lim.fps = Math.round(n * 1000 / (now - from)); const rest = lim.idle > n; n = lim.idle = 0; from = now; if (lim.onFps) lim.onFps(lim.fps, rest); }
      return true;
    } };
  return lim;
}
