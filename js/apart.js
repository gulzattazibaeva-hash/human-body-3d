// =============================================================
//  apart.js — «Разобрать тело». Ползунок раздвигает модель:
//  «По системам» — шесть фигур в ряд (кожа, мышцы, скелет, органы,
//  сосуды, нервы); «По частям» — кости расходятся, органы встают
//  по бокам с подписями. Ничего не строится заново, части только сдвигаются.
// =============================================================
import * as THREE from 'three';

const COLS = [['skin', 'Кожа'], ['muscles', 'Мышцы'], ['skeleton', 'Скелет'], ['organs', 'Органы'], ['circulatory', 'Сосуды'], ['nervous', 'Нервы']];
const colOf = (s) => { const i = COLS.findIndex((c) => c[0] === s.systems[0]); return i < 0 ? 3 : i; }; // бронхи и диафрагма — к органам
// где стоят органы в режиме «По частям»: сторона и высота
const PHONE = { brain: [0, 2.17], thyroid: [-0.72, 1.95], trachea: [0.7, 1.93], esophagus: [0.86, 1.85], bronchi: [0.72, 1.55], lungR: [-0.72, 1.66], lungL: [0.72, 1.27], heart: [-0.72, 1.36], diaphragm: [-0.72, 1.1],
  liver: [-0.72, 0.86], stomach: [0.72, 0.95], spleen: [0.72, 0.69], gallbladder: [-0.72, 0.64], pancreas: [-0.72, 0.46], adrenals: [0.72, 0.5], kidneyR: [-0.72, 0.27], kidneyL: [0.72, 0.31], smallIntestine: [-0.72, 0.03], largeIntestine: [0.72, 0.02], ureters: [-0.95, 0.27], bladder: [0.72, -0.24] };
const WIDE = { brain: [0, 2.17], thyroid: [-1.32, 1.98], lungR: [-1.32, 1.62], liver: [-1.32, 1.2], kidneyR: [-1.32, 0.84], smallIntestine: [-1.32, 0.42], heart: [-0.74, 1.8], diaphragm: [-0.74, 1.42], gallbladder: [-0.74, 1.08], pancreas: [-0.74, 0.78], ureters: [-0.74, 0.4],
  trachea: [0.74, 1.86], bronchi: [0.74, 1.46], stomach: [0.74, 1.08], spleen: [0.74, 0.74], bladder: [0.74, 0.4], esophagus: [1.32, 1.86], lungL: [1.32, 1.4], adrenals: [1.32, 1.08], kidneyL: [1.32, 0.8], largeIntestine: [1.32, 0.38] };
const SHORT = { esophagus: 1, ureters: 1 }; // на телефоне без подписи: тесно

export function initApart({ body, structures, state, stage, atlas, camera, controls, wake, applyLayers, flyTo, resetView, select, esc, ageOf }) {
  const root = body.root, objs = new Map(); // верхний объект → { off, s, mesh }
  const top = (o) => { while (o.parent !== root) o = o.parent; return o; };
  for (const s of structures.values()) { s.off = new THREE.Vector3(); for (const m of [...s.meshes, ...s.extras]) { const o = top(m); if (!objs.has(o)) objs.set(o, { off: new THREE.Vector3(), full: new THREE.Vector3(), s, m }); } }
  objs.set(body.clothes, { off: new THREE.Vector3(), full: new THREE.Vector3(), s: structures.get('skin'), m: null });
  const D = body.anim.diaphragm;

  const ap = { on: false, k: 0, mode: 'systems', want: 0 };
  let held = 0, planned = '', snap = null, stop = null;
  const el = document.createElement('div'); el.className = 'apart'; el.hidden = true;
  const names = document.createElement('div'); names.className = 'apart-names'; names.hidden = true;
  stage.append(names, el);
  const tall = () => stage.clientWidth < stage.clientHeight, seats = () => (tall() ? PHONE : WIDE);

  // куда уедет каждая часть при ползунке до конца; считается по телу «в сборе»
  const box = new THREE.Box3(), c = new THREE.Vector3();
  function plan() {
    const key = `${ap.mode}|${tall()}|${ageOf()}`; if (key === planned) return; planned = key;
    hold(() => {
      root.updateMatrixWorld(true);
      const H = structures.get('skin').box.max.y;
      for (const [o, it] of objs) {
        const s = it.s;
        if (ap.mode === 'systems') {
          const i = colOf(s), W = Math.max(0.5, H * 0.38);
          if (tall()) it.full.set((i % 3 - 1) * W, i < 3 ? H * 1.12 : 0, 0); else it.full.set((i - 2.5) * W, 0, 0);
        } else if (seats()[s.id]) {
          s.box.getCenter(c); const [x, y] = seats()[s.id], g = H / 1.75;
          it.full.set(x * g - c.x, y * g + 0.02 - c.y, 0.05 - c.z);
          if (s.id === 'brain') it.full.z = 0;
        } else {
          if (it.m && it.m.geometry) { box.makeEmpty(); o.traverse((q) => { if (q.geometry) { if (!q.geometry.boundingBox) q.geometry.computeBoundingBox(); box.union(box2.copy(q.geometry.boundingBox).applyMatrix4(q.matrixWorld)); } }); box.getCenter(c); }
          it.full.set(c.x * 0.62, (c.y - H * 0.55) * 0.3, 0);
        }
      }
      for (const s of structures.values()) { const m = (s.anchors[0] || s.meshes[0]); s.full = objs.get(top(m)).full; }
    });
  }
  const box2 = new THREE.Box3();
  function move(k) {
    for (const [o, it] of objs) { o.position.sub(it.off); it.off.copy(it.full).multiplyScalar(k); o.position.add(it.off); }
    for (const s of structures.values()) s.off.copy(s.full || s.off).multiplyScalar(k);
    D.userData.lift = objs.get(top(D)).off.y;
  }
  // на время перестройки возраста и портретов тело ненадолго «в сборе»
  function hold(fn) {
    if (!ap.k || held) return fn();
    held = 1; for (const [o, it] of objs) o.position.sub(it.off);
    D.userData.lift = 0; root.updateMatrixWorld(true);
    try { return fn(); } finally { for (const [o, it] of objs) o.position.add(it.off); D.userData.lift = objs.get(top(D)).off.y; root.updateMatrixWorld(true); held = 0; }
  }
  ap.hold = body.hold = hold;

  // ---------------- камера и подписи ----------------
  const tan = Math.tan(THREE.MathUtils.degToRad(17.5));
  ap.home = (dur = 1100) => {
    const H = structures.get('skin').box.max.y, g = H / 1.75, sys = ap.mode === 'systems', k = ap.want;
    const W = sys ? (tall() ? H * 0.38 * 2 * k + 0.7 * g : H * 0.38 * 5 * k + 0.7 * g) : (0.72 + (tall() ? 1.15 : 2.3) * k) * g, h = sys ? (tall() ? H * (1 + 1.12 * k) : H) : (1.75 + 0.75 * k) * g;
    const y = sys ? (tall() ? H * (0.5 + 0.56 * k) : H / 2) : (0.88 + 0.1 * k) * g, S = stage.clientHeight, asp = stage.clientWidth / S;
    const up = 92, down = el.offsetHeight + 40, room = (S - up - down) / S; // сверху кнопки и названия, снизу ползунок
    const d = Math.max(h / room / tan / 2, W / 2 / tan / asp * 1.04) + 0.25;
    const low = (down - up) / S * tan;
    flyTo(new THREE.Vector3(0, y + 0.02 * d - low * d, d), new THREE.Vector3(0, y - low * d, 0), dur);
  };
  let tags = [];
  function captions() {
    names.innerHTML = '';
    tags = ap.mode === 'systems' ? COLS.map(([id, name]) => ({ name, first: [...structures.values()].find((s) => colOf(s) === COLS.findIndex((q) => q[0] === id)), sys: true }))
      : Object.keys(PHONE).filter((id) => !SHORT[id] || !tall()).map((id) => ({ name: structures.get(id).data.name.replace(/ \(.*/, ''), s: structures.get(id) }));
    for (const t of tags) {
      t.el = document.createElement(t.sys ? 'span' : 'button'); t.el.textContent = t.name; names.append(t.el);
      if (t.s) t.el.onclick = () => select(t.s.id);
    }
  }
  const v = new THREE.Vector3();
  function label() {
    const show = ap.k > 0.6 && !state.isolate, W = stage.clientWidth, H = stage.clientHeight; names.style.opacity = show ? Math.min(1, (ap.k - 0.6) * 4) : 0;
    names.classList.toggle('off', !show);
    if (!show) return;
    for (const t of tags) {
      const s = t.s || t.first;
      if (t.sys) v.set(s.full.x * ap.k, s.full.y * ap.k + structures.get('skin').box.max.y + 0.05, 0);
      else { s.box.getCenter(v).add(s.off); v.y = s.box.min.y + s.off.y - 0.004; }
      v.project(camera);
      const x = (v.x * 0.5 + 0.5) * W, y = (0.5 - v.y * 0.5) * H;
      const hw = (t.w ||= t.el.offsetWidth) / 2 + 4; // у края экрана подпись не обрезается
      t.el.style.transform = `translate(${Math.max(hw, Math.min(W - hw, x)).toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, ${t.sys ? '-100%' : '0'})`;
      t.el.style.visibility = v.z < 1 && y > 0 && y < H && x > 0 && x < W && s.target ? 'visible' : 'hidden';
    }
  }

  // ---------------- панель ----------------
  function render() {
    el.innerHTML = `<div class="apart-row"><div class="seg" role="group" aria-label="Как разобрать"><button data-m="systems">По системам</button><button data-m="parts">По частям</button></div><button class="tool" data-x aria-label="Собрать тело и закрыть">✕</button></div>
      <label class="apart-slide"><span>Собрано</span><input type="range" min="0" max="1" step="0.01" value="${ap.want}" aria-label="Насколько разобрано тело"><span>Разобрано</span></label>`;
    el.querySelectorAll('[data-m]').forEach((b) => { const on = b.dataset.m === ap.mode; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); b.onclick = () => { if (ap.mode !== b.dataset.m) setMode(b.dataset.m); }; });
    el.querySelector('[data-x]').onclick = () => ap.close();
    el.querySelector('input').oninput = (e) => { ap.want = +e.target.value; ap.quick = true; wake(1500); };
    el.querySelector('input').onchange = () => { if (!state.selected) ap.home(500); };
  }
  function layers() {
    if (ap.mode === 'systems') applyLayers(COLS.map((q) => q[0]), 1, 1); else applyLayers(['skeleton', 'organs', 'respiratory'], 1, 1);
    state.labelFilter = new Set();
  }
  function setMode(m) { // сначала сложиться, потом разойтись по‑новому
    select(null); move(0); ap.k = 0; ap.mode = m; ap.want = 1; ap.quick = false; plan(); layers(); captions(); render(); ap.home(900); wake(3000);
  }
  ap.open = (mode) => {
    if (ap.on) return;
    select(null);
    controls.maxDistance = 14; // шесть фигур на узком экране помещаются только издалека
    snap = { layers: { ...state.layers }, skin: state.skinOpacity, muscle: state.muscleOpacity };
    ap.on = true; state.isolate = null; atlas.classList.add('apart-mode'); el.hidden = names.hidden = false;
    ap.mode = mode || (tall() ? 'parts' : 'systems'); // в узком окне части крупнее
    setMode(ap.mode); setTimeout(() => ap.on && ap.home(900), 60);
  };
  function leave() {
    controls.maxDistance = 8;
    move(0); ap.k = ap.want = 0; planned = ''; ap.on = false; atlas.classList.remove('apart-mode'); el.hidden = names.hidden = true; state.labelFilter = null;
    applyLayers(Object.keys(snap.layers).filter((k) => snap.layers[k]), snap.skin, snap.muscle);
  }
  ap.close = (now) => { if (!ap.on) return; if (now) { stop = null; leave(); return; } select(null); state.isolate = null; ap.want = 0; ap.quick = false; stop = leave; resetView(); wake(2000); };
  ap.refit = () => { if (!ap.on) return; const was = planned; plan(); if (was !== planned) { captions(); move(ap.k); } if (!state.selected) ap.home(0.01); };
  ap.moving = () => ap.on && ap.k !== ap.want;
  ap.update = (dt) => {
    if (!ap.on) return;
    if (ap.k !== ap.want) {
      const d = ap.want - ap.k; ap.k = Math.abs(d) < 0.002 ? ap.want : ap.k + d * Math.min(1, dt * (ap.quick ? 14 : 3.2));
      plan(); move(ap.k);
      if (stop && ap.k < 0.03) { const f = stop; stop = null; f(); return; }
    }
    label();
  };
  return ap;
}
