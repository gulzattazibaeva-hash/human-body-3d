// =============================================================
//  main.js — сцена, взаимодействие, интерфейс
// =============================================================
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildBody } from './body.js';
import { DATA, SYSTEMS, FIELD_LABELS } from './data.js';
import { initQuiz } from './quiz.js';
import { initLab } from './lab.js';
import { initPose } from './pose.js';
import { initAge, ageInfo, yearsWord, ADULT_AGE } from './age.js';

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const SYS = Object.fromEntries(SYSTEMS.map((s) => [s.id, s]));
const DEEP = ['skeleton', 'organs', 'circulatory', 'nervous', 'respiratory', 'digestive'];

// ---------------- состояние ----------------
const state = {
  layers: Object.fromEntries(SYSTEMS.map((s) => [s.id, s.id === 'skin'])),
  skinOpacity: 1,
  muscleOpacity: 1,
  labels: true,
  flow: true,
  life: true,
  selected: null,
  selectedPart: null,
  hovered: null,
  isolate: null,
  hidden: new Set(),
  labHide: new Set(), // что лаборатория убирает, чтобы не заслоняло органы
  clothes: true,     // переключатель «Одежда»
  clothFade: 1,      // текущая непрозрачность одежды (плавно)
  hr: 72, rr: 13,    // частота сердцебиения и дыхания модели (меняет «Лаборатория»)
  heartK: 1, breathK: 1, // размер сердца и глубина вдоха («Тренировки»)
  labelFilter: null, // если задано — подписи только для этих структур
};

// Одежда полностью видна только в режиме «человек снаружи» (одна кожа, без
// прозрачности). Как только открыты скелет, органы и т.п. — она прячется,
// чтобы не закрывать анатомию.
const CLOTH_GHOST = 0;
function clothTarget() {
  // у детской модели непрозрачная кожа всегда показывается в одежде
  if (ager && ager.age < 18 && state.layers.skin && state.skinOpacity > 0.3 && (!state.isolate || state.isolate === 'skin')) return 1;
  if (!state.clothes) return 0;
  if (!state.isolate && !SYSTEMS.some((s) => state.layers[s.id])) return 0; // «Скрыть всё»
  const onlySkin = SYSTEMS.every((s) => (s.id === 'skin') === !!state.layers[s.id]);
  if (onlySkin && !state.isolate && state.skinOpacity > 0.5) return 1;
  return CLOTH_GHOST;
}
function updateClothes(dt) {
  const tgt = clothTarget();
  if (state.clothFade !== tgt) {
    state.clothFade += (tgt - state.clothFade) * Math.min(1, dt * 7);
    if (Math.abs(state.clothFade - tgt) < 0.003) state.clothFade = tgt;
  }
  const op = state.clothFade;
  body.clothes.visible = op > 0.005;
  for (const m of body.clothMats) {
    if (Math.abs(m.opacity - op) > 1e-4) m.opacity = op;
    const tr = op < 0.999;
    if (m.transparent !== tr) { m.transparent = tr; m.needsUpdate = true; }
    m.depthWrite = op > 0.5;
  }
}

// ---------------- рендерер и сцена ----------------
const canvas = $('#canvas');
const stage = $('#stage');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.92;
const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(renderer), 0.04).texture;

const camera = new THREE.PerspectiveCamera(35, 1, 0.01, 50);
const HOME = { pos: new THREE.Vector3(0, 1.0, 3.45), target: new THREE.Vector3(0, 0.9, 0) };
camera.position.copy(HOME.pos);
const controls = new OrbitControls(camera, canvas);
controls.target.copy(HOME.target);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.minDistance = 0.12;
controls.maxDistance = 8;
controls.zoomToCursor = true;
controls.autoRotateSpeed = 1.2;

scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x2a2420, 0.55));
const key = new THREE.DirectionalLight(0xfff3e6, 1.6); key.position.set(1.5, 2.6, 2.4); scene.add(key);
const rim = new THREE.DirectionalLight(0x8fb8ff, 1.3); rim.position.set(-2, 1.8, -2.5); scene.add(rim);
const fill = new THREE.DirectionalLight(0xffffff, 0.45); fill.position.set(-2, 0.6, 1.5); scene.add(fill);

// подиум
{
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, 'rgba(79,195,247,0.22)'); g.addColorStop(0.45, 'rgba(79,195,247,0.06)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const disc = new THREE.Mesh(new THREE.CircleGeometry(0.75, 64), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
  disc.rotation.x = -Math.PI / 2; disc.position.y = 0.001;
  scene.add(disc);
  for (const [r, o] of [[0.45, 0.35], [0.6, 0.18]]) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(r, r + 0.004, 96), new THREE.MeshBasicMaterial({ color: 0x4fc3f7, transparent: true, opacity: o, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.002;
    scene.add(ring);
  }
}

let body, structures, lab = null, ager = null, poser = null;
const meshList = [];

// ---------------- построение ----------------
setTimeout(() => {
  try {
    body = buildBody();
    structures = body.structures;
    scene.add(body.root);
    for (const s of structures.values()) for (const m of s.meshes) meshList.push(m);
    ager = initAge(body);
    poser = initPose(body.root);
    buildUI();
    setupAge();
    lab = initLab({ body, poser, setAge, getAge: () => ager.age, scene, camera, structures, state, esc, panel: $('#labInfo'), stage, applyLayers, flyTo, resetView });
    applyVisibilityImmediate();
    $('#loading').classList.add('done');
    onResize();
    requestAnimationFrame(loop);
  } catch (err) {
    console.error(err);
    $('#loading').innerHTML = `<p style="color:#f87171">Ошибка построения модели: ${esc(err.message)}</p>`;
  }
}, 30);

// ---------------- видимость и прозрачность ----------------
function structVisible(s) {
  if (state.isolate) return s.id === state.isolate;
  if (state.hidden.has(s.id) || state.labHide.has(s.id)) return false;
  return s.systems.some((sys) => state.layers[sys]);
}
function layerFactor(s) {
  if (state.isolate === s.id) return 1;
  if (s.systems[0] === 'skin') return state.skinOpacity;
  if (s.systems[0] === 'muscles') return state.muscleOpacity;
  return 1;
}
function applyMaterials(s) {
  const op = s.fade * layerFactor(s);
  for (const m of s.materials) {
    const eff = m.userData.baseOpacity * op;
    if (Math.abs(m.opacity - eff) > 1e-4) m.opacity = eff;
    const tr = eff < 0.999;
    if (m.transparent !== tr) { m.transparent = tr; m.needsUpdate = true; }
    m.depthWrite = eff > 0.5;
  }
  const vis = s.fade > 0.01 && layerFactor(s) > 0.005;
  for (const mesh of s.meshes) mesh.visible = vis;
  for (const e of s.extras) { e.visible = vis && state.flow; e.material.opacity = 0.95 * s.fade; }
}
function applyVisibilityImmediate() {
  for (const s of structures.values()) { s.target = structVisible(s) ? 1 : 0; s.fade = s.target; applyMaterials(s); }
}
function refresh() {
  for (const s of structures.values()) s.target = structVisible(s) ? 1 : 0;
  updateLayerUI();
  const anyVisible = [...structures.values()].some((s) => s.target > 0);
  $('#emptyHint').hidden = anyVisible;
  $('#legend').hidden = !(state.layers.circulatory || (state.isolate && structures.get(state.isolate).systems.includes('circulatory')));
  $('#showHidden').hidden = state.hidden.size === 0;
  $('#showHidden').textContent = `Показать скрытые объекты (${state.hidden.size})`;
  const iso = $('#isoBanner');
  if (state.isolate) {
    iso.hidden = false;
    iso.innerHTML = `Изолировано: <b>${esc(DATA[state.isolate].name)}</b><button id="isoExit">Показать всё ✕</button>`;
    $('#isoExit').onclick = () => setIsolate(null);
  } else iso.hidden = true;
}

function setLayer(id, on, { auto = true } = {}) {
  state.layers[id] = on;
  if (on && auto) autoXray(id);
  refresh();
}
function autoXray(id) {
  const msgs = [];
  if (id !== 'skin' && state.layers.skin && state.skinOpacity > 0.5) { setSkinOpacity(0.14); msgs.push('кожа'); }
  if (DEEP.includes(id) && state.layers.muscles && state.muscleOpacity > 0.5) { setMuscleOpacity(0.28); msgs.push('мышцы'); }
  if (msgs.length) toast(`Чтобы было видно внутренние структуры, ${msgs.join(' и ')} сделан${msgs.length > 1 ? 'ы' : 'а'} полупрозрачн${msgs.length > 1 ? 'ыми' : 'ой'}. Настраивается ползунками «Прозрачность».`);
}
function setSkinOpacity(v) { state.skinOpacity = v; $('#skinOpacity').value = v; $('#skinOpacityOut').textContent = Math.round(v * 100) + '%'; }
function setMuscleOpacity(v) { state.muscleOpacity = v; $('#muscleOpacity').value = v; $('#muscleOpacityOut').textContent = Math.round(v * 100) + '%'; }
function setIsolate(id) {
  state.isolate = id;
  refresh();
  if (id) focusOn(structures.get(id));
  renderInfo();
}
function ensureVisible(s) {
  if (state.isolate && state.isolate !== s.id) state.isolate = null;
  state.hidden.delete(s.id);
  if (!s.systems.some((sys) => state.layers[sys])) setLayer(s.systems[0], true);
  else {
    if (s.systems[0] !== 'skin' && state.layers.skin && state.skinOpacity > 0.5) autoXray(s.systems[0]);
    refresh();
  }
}

// ---------------- выбор и подсветка ----------------
const HL = new THREE.Color(0x4fc3f7);
const tmpC = new THREE.Color();
function setHighlight(s, amount) {
  for (const m of s.materials) {
    if (m.isLineBasicMaterial) { m.color.copy(m.userData.baseColor).lerp(HL, Math.min(1, amount * 1.6)); continue; }
    if (m.emissive) m.emissive.copy(m.userData.baseEmissive || tmpC.set(0)).lerp(HL, amount);
  }
}
function select(id, part = null, { fly = true } = {}) {
  if (state.selected && state.selected !== id) setHighlight(structures.get(state.selected), 0);
  state.selected = id;
  state.selectedPart = part;
  if (id) {
    const s = structures.get(id);
    ensureVisible(s);
    if (fly) focusOn(s);
  }
  renderInfo();
  updateTreeSel();
}

// ---------------- камера ----------------
let tween = null;
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
function flyTo(pos, target, dur = 900) {
  tween = { p0: camera.position.clone(), t0: controls.target.clone(), p1: pos.clone(), t1: target.clone(), start: performance.now(), dur };
}
function focusOn(s) {
  ager.flush();
  const center = s.box.getCenter(new THREE.Vector3());
  const size = s.box.getSize(new THREE.Vector3());
  const dist = THREE.MathUtils.clamp(Math.max(size.x, size.y * 0.9, size.z) * 2.8 + 0.15, 0.3, 3.4);
  let dir = camera.position.clone().sub(controls.target).normalize();
  if (s.data.view === 'back') dir.set(0, 0.12, -1).normalize();
  else if (dir.z < -0.2) dir.set(0, 0.12, 1).normalize();
  flyTo(center.clone().addScaledVector(dir, dist), center);
}
// камера вплотную к органам выбранной системы
function frameSystem(sys) {
  ager.flush();
  const box = new THREE.Box3();
  for (const s of structures.values()) if (s.systems.includes(sys)) box.union(s.box);
  const c = box.getCenter(new THREE.Vector3()), q = box.getSize(new THREE.Vector3());
  const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const dist = Math.max(q.y / 2 / tan, q.x / 2 / tan / camera.aspect) * 1.12 + q.z / 2;
  flyTo(c.clone().add(new THREE.Vector3(0, 0.04, dist)), c);
}
function camView(name) {
  const t = controls.target.clone();
  const d = camera.position.distanceTo(t);
  const dirs = { front: [0, 0.08, 1], back: [0, 0.08, -1], left: [1, 0.08, 0], right: [-1, 0.08, 0] };
  flyTo(t.clone().addScaledVector(new THREE.Vector3(...dirs[name]).normalize(), d), t, 700);
}
function resetView() { flyTo(HOME.pos, HOME.target); }

// ---------------- возраст ----------------
const ageCam = (H) => ({ y: 0.9 * H / 1.75, k: 0.42 + 0.58 * H / 1.75 }); // ребёнка показываем чуть ближе
function setAge(a, { now = false } = {}) {
  const old = HOME.target.clone(), oldD = HOME.pos.distanceTo(HOME.target);
  ager.set(a, { now });
  const info = ageInfo(ager.age), cam = ageCam(info.height / 100);
  HOME.target.y = cam.y - 0.05 * cam.k;
  HOME.pos.set(0, HOME.target.y + 0.1 * cam.k, 3.6 * cam.k);
  // если пользователь смотрит на всё тело — камера следует за ростом
  const d = camera.position.distanceTo(controls.target);
  if (tween && tween.t1.distanceTo(old) < 0.01) flyTo(HOME.pos, HOME.target, 500);
  else if (!tween && controls.target.distanceTo(old) < 0.15 && d > oldD * 0.6) {
    const ratio = HOME.pos.distanceTo(HOME.target) / oldD;
    const off = camera.position.clone().sub(controls.target).multiplyScalar(ratio);
    controls.target.y += HOME.target.y - old.y;
    camera.position.copy(controls.target).add(off);
  }
  if (!(lab && lab.active)) { state.hr = info.hr; state.rr = info.rr; }
  $('#ageRange').value = ager.age;
  $('#ageRange').setAttribute('aria-valuetext', `${ager.age} ${yearsWord(ager.age)}`);
  $('#ageNum').textContent = ager.age;
  $('#ageWord').textContent = yearsWord(ager.age);
  $('#ageStage').textContent = info.stage;
  $('#ageFact').textContent = info.fact;
  $('#ageStats').innerHTML = [['Рост', info.height + ' см'], ['Вес', info.weight + ' кг'], ['Пульс', info.hr + '/мин'], ['Дыхание', info.rr + '/мин'], ['Мозг', info.brain + ' г'], ['Сердце', info.heart + ' г']]
    .map(([k, v]) => `<span>${k} <b>≈ ${v}</b></span>`).join('');
  document.querySelectorAll('#ageChips button').forEach((b) => b.classList.toggle('on', +b.dataset.age === ager.age));
}
function setupAge() {
  const chips = $('#ageChips');
  for (const a of [1, 5, 10, 15, 30, 50, 70, 100]) {
    const b = document.createElement('button');
    b.dataset.age = a; b.textContent = a;
    b.setAttribute('aria-label', `${a} ${yearsWord(a)}`);
    b.onclick = () => setAge(a);
    chips.appendChild(b);
  }
  let want = 0; // не чаще одной перестройки за кадр
  $('#ageRange').oninput = (e) => { if (!want) requestAnimationFrame(() => { const v = want; want = 0; setAge(v); }); want = +e.target.value; };
  $('#ageMinus').onclick = () => setAge(ager.age - 1);
  $('#agePlus').onclick = () => setAge(ager.age + 1);
  setAge(ADULT_AGE);
}

// ---------------- указатель ----------------
const raycaster = new THREE.Raycaster();
raycaster.params.Line.threshold = 0.004;
raycaster.params.Points.threshold = 0;
const ndc = new THREE.Vector2();
let pointer = null, downAt = null;
function pick(clientX, clientY) {
  const r = canvas.getBoundingClientRect();
  ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  const cand = meshList.filter((m) => {
    if (!m.visible) return false;
    const s = structures.get(m.userData.sid);
    return s.fade * layerFactor(s) * m.material.userData.baseOpacity >= 0.5;
  });
  const hit = raycaster.intersectObjects(cand, false)[0];
  return hit ? { id: hit.object.userData.sid, part: hit.object.userData.part } : null;
}
canvas.addEventListener('pointermove', (e) => { pointer = { x: e.clientX, y: e.clientY }; });
canvas.addEventListener('pointerleave', () => { pointer = null; setHover(null); });
canvas.addEventListener('pointerdown', (e) => { downAt = { x: e.clientX, y: e.clientY, t: performance.now() }; tween = null; });
canvas.addEventListener('pointerup', (e) => {
  if (!downAt || e.button !== 0) return;
  const moved = Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y);
  if (moved < 6 && performance.now() - downAt.t < 600) {
    const h = pick(e.clientX, e.clientY);
    if (h && !(lab && lab.active)) select(h.id, h.part);
  }
  downAt = null;
  if (e.pointerType === 'touch') { pointer = null; setHover(null); } // на телефоне нет «наведения»
});
function setHover(h) {
  const id = h ? h.id : null;
  if (state.hovered && state.hovered !== id && state.hovered !== state.selected) setHighlight(structures.get(state.hovered), 0);
  state.hovered = id;
  const tip = $('#tooltip');
  if (!h || !pointer) { tip.hidden = true; canvas.style.cursor = ''; return; }
  canvas.style.cursor = 'pointer';
  tip.hidden = false;
  tip.innerHTML = `<b>${esc(DATA[id].name)}</b>${h.part && h.part !== DATA[id].name ? `<span>${esc(h.part)}</span>` : ''}`;
  const r = stage.getBoundingClientRect();
  const x = Math.min(pointer.x - r.left + 14, r.width - tip.offsetWidth - 8);
  tip.style.left = x + 'px';
  tip.style.top = (pointer.y - r.top + 16) + 'px';
}

// ---------------- подписи ----------------
const labelEls = new Map();
function buildLabels() {
  const host = $('#labels');
  leads.appendChild(document.createElementNS('http://www.w3.org/2000/svg', 'path'));
  host.appendChild(leads);
  for (const s of structures.values()) {
    if (s.id === 'skin') continue;
    const el = document.createElement('div');
    el.className = 'label';
    el.textContent = s.data.name;
    el.style.setProperty('--c', SYS[s.systems[0]].color);
    el.style.opacity = 0;
    el.addEventListener('click', () => select(s.id));
    host.appendChild(el);
    labelEls.set(s.id, { el, w: s.data.name.length * 6.6 + 26 });
  }
}
const proj = new THREE.Vector3(), corner = new THREE.Vector3();
const leads = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
leads.setAttribute('class', 'leads');
leads.setAttribute('aria-hidden', 'true');
const ROW = 25;
// Подписи стоят двумя колонками по бокам, к органам идут тонкие линии — сами органы не закрыты
function sideLabels(items, W, H) {
  let x0 = Infinity, x1 = -Infinity;
  for (const { s } of items) for (let i = 0; i < 8; i++) {
    corner.set(i & 1 ? s.box.max.x : s.box.min.x, i & 2 ? s.box.max.y : s.box.min.y, i & 4 ? s.box.max.z : s.box.min.z).project(camera);
    const x = (corner.x * 0.5 + 0.5) * W;
    x0 = Math.min(x0, x); x1 = Math.max(x1, x);
  }
  const mid = (Math.max(0, x0) + Math.min(W, x1)) / 2, cols = { l: [], r: [] };
  const lg = $('#legend'), top = { l: lg.offsetHeight ? lg.offsetTop + lg.offsetHeight + 16 : 14, r: 14 }; // не поверх пояснения о цвете крови
  const room = (side) => Math.min(W > 560 ? 13 : 8, Math.floor((H - 14 - top[side]) / ROW)); // больше подписей — уже каша из линий
  for (const it of items) {
    it.ok = it.x > 0 && it.x < W && it.y > 0 && it.y < H;
    if (!it.ok) continue;
    const L = it.L;
    // сторона не скачет туда-сюда у органов на средней линии
    if (!L.side || Math.abs(it.x - mid) > 14) L.side = it.x < mid ? 'l' : 'r';
    let col = cols[L.side];
    if (Math.abs(it.x - mid) <= 14 && col.length > cols[L.side === 'l' ? 'r' : 'l'].length + 2) { L.side = L.side === 'l' ? 'r' : 'l'; col = cols[L.side]; }
    if (col.length < room(L.side)) col.push(it); else it.ok = false;
  }
  let d = '';
  for (const side of ['l', 'r']) {
    const col = cols[side].sort((a, b) => a.y - b.y);
    let y = top[side];
    for (const it of col) { it.ly = Math.max(y, it.y); y = it.ly + ROW; }
    y = H - 14;
    for (let i = col.length - 1; i >= 0; i--) { col[i].ly = Math.min(col[i].ly, y); y = col[i].ly - ROW; }
    for (const it of col) {
      const w = it.L.el.offsetWidth || it.L.w;
      const lx = side === 'l' ? Math.max(4, x0 - 26 - w) : Math.min(W - w - 4, x1 + 26);
      it.L.el.style.transform = `translate(${lx}px, ${it.ly - 11}px)`;
      const ex = side === 'l' ? lx + w : lx, bx = ex + (side === 'l' ? 12 : -12);
      if (side === 'l' ? bx < it.x : bx > it.x) d += `M${ex.toFixed(1)} ${it.ly.toFixed(1)}L${bx.toFixed(1)} ${it.ly.toFixed(1)}L${it.x.toFixed(1)} ${it.y.toFixed(1)}`;
      d += `M${(it.x - 2).toFixed(1)} ${it.y.toFixed(1)}a2 2 0 1 0 4 0a2 2 0 1 0 -4 0`;
    }
  }
  for (const it of items) {
    it.L.el.classList.toggle('sel', it.s.id === state.selected);
    it.L.el.style.opacity = it.ok ? 1 : 0;
    it.L.el.style.pointerEvents = it.ok ? 'auto' : 'none';
  }
  leadPath(d);
}
let lastD = '';
function leadPath(d) { if (d !== lastD) { lastD = d; leads.firstChild.setAttribute('d', d); } }
function updateLabels() {
  const W = stage.clientWidth, H = viewH();
  const items = [];
  for (const s of structures.values()) {
    const L = labelEls.get(s.id);
    if (!L) continue;
    const show = (state.labelFilter ? state.labelFilter.has(s.id) : (state.labels || s.id === state.selected)) && s.fade > 0.6 && layerFactor(s) > 0.2;
    if (!show) { L.el.style.opacity = 0; L.el.style.pointerEvents = 'none'; continue; }
    poser.point(proj.copy(s.anchorPoint)).project(camera);
    if (proj.z > 1) { L.el.style.opacity = 0; L.el.style.pointerEvents = 'none'; continue; }
    const x = (proj.x * 0.5 + 0.5) * W, y = (-proj.y * 0.5 + 0.5) * H;
    const pri = s.id === state.selected ? -1e6 : s.id === state.hovered ? -1e5 : camera.position.distanceTo(s.anchorPoint);
    items.push({ s, L, x, y, pri });
  }
  items.sort((a, b) => a.pri - b.pri);
  if (!state.labelFilter && items.length > 1) { sideLabels(items, W, H); return; }
  leadPath('');
  const placed = [];
  for (const it of items) {
    const rect = { x: it.x - 4, y: it.y - 11, w: it.L.w, h: 22 };
    const off = rect.x < 0 || rect.y < 0 || rect.x + rect.w > W || rect.y + rect.h > H;
    const clash = placed.some((p) => rect.x < p.x + p.w && rect.x + rect.w > p.x && rect.y < p.y + p.h && rect.y + rect.h > p.y);
    const ok = !off && (!clash || it.pri < 0) && placed.length < 45;
    it.L.el.classList.toggle('sel', it.s.id === state.selected);
    if (ok) {
      placed.push(rect);
      it.L.el.style.opacity = 1;
      it.L.el.style.pointerEvents = 'auto';
      it.L.el.style.transform = `translate(${it.x - 4}px, ${it.y - 11}px)`;
    } else { it.L.el.style.opacity = 0; it.L.el.style.pointerEvents = 'none'; }
  }
}

// ---------------- главный цикл ----------------
const clock = new THREE.Clock();
let heartPh = 0, breathPh = 0;
let lastPick = 0;
function loop() {
  requestAnimationFrame(loop);
  const dt = Math.min(clock.getDelta(), 0.1);
  const t = clock.elapsedTime;

  if (tween) {
    const k = Math.min(1, (performance.now() - tween.start) / tween.dur);
    const e = ease(k);
    camera.position.lerpVectors(tween.p0, tween.p1, e);
    controls.target.lerpVectors(tween.t0, tween.t1, e);
    if (k >= 1) tween = null;
  }
  controls.update();

  for (const s of structures.values()) {
    if (s.fade !== s.target) {
      s.fade += (s.target - s.fade) * Math.min(1, dt * 7);
      if (Math.abs(s.fade - s.target) < 0.004) s.fade = s.target;
    }
    applyMaterials(s);
  }
  if (body && body.clothes) updateClothes(dt);

  heartPh = (heartPh + dt * state.hr / 60) % 1;
  breathPh = (breathPh + dt * state.rr / 60) % 1;
  const beat = Math.exp(-(((heartPh - 0.08) / 0.05) ** 2)) + 0.55 * Math.exp(-(((heartPh - 0.3) / 0.07) ** 2));
  if (state.life) {
    body.anim.heart.scale.setScalar(state.heartK * (1 + 0.05 * beat));
    const br = (0.5 - 0.5 * Math.cos(breathPh * Math.PI * 2)) * state.breathK;
    for (const g of body.anim.lungs) g.scale.set(1 + 0.03 * br, 1 + 0.045 * br, 1 + 0.035 * br);
    body.anim.diaphragm.position.y = body.anim.diaphragmY - 0.008 * br;
  }
  if (state.flow) body.updateFlow(t);

  if (state.selected) setHighlight(structures.get(state.selected), 0.2 + 0.1 * Math.sin(t * 4));
  if (poser.on) { if (state.hovered) setHover(null); } // танцора указателем не поймать
  else if (pointer && !downAt && t - lastPick > 0.05) {
    lastPick = t;
    const h = pick(pointer.x, pointer.y);
    setHover(h);
    if (h && h.id !== state.selected) setHighlight(structures.get(h.id), 0.18);
  }

  if (lab) lab.update(dt, t, Math.min(1, beat));
  renderer.render(scene, camera);
  updateLabels();
}

// панель возраста занимает низ сцены: модель рисуется над ней
function viewH() {
  const bar = $('#ageBar').offsetHeight; // 0, когда панель скрыта («Лаборатория»)
  return stage.clientHeight - (bar ? bar + 14 : 0);
}
function onResize() {
  const w = stage.clientWidth, h = viewH();
  if (!w || !h) return;
  canvas.style.height = h + 'px';
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', onResize);
{ const ro = new ResizeObserver(onResize); ro.observe(stage); ro.observe($('#ageBar')); }

// ---------------- интерфейс ----------------
function countBySystem(id) { return [...structures.values()].filter((s) => s.systems.includes(id)).length; }
function buildUI() {
  // слои
  const lay = $('#layers');
  for (const sys of SYSTEMS) {
    const b = document.createElement('button');
    b.className = 'layer';
    b.dataset.id = sys.id;
    b.innerHTML = `<span class="dot" style="background:${sys.color}"></span><span class="name">${sys.name}</span><span class="count">${countBySystem(sys.id)}</span><span class="tog"></span>`;
    b.addEventListener('click', () => setLayer(sys.id, !state.layers[sys.id]));
    lay.appendChild(b);
  }
  $('#showAll').onclick = () => {
    state.isolate = null; state.hidden.clear();
    SYSTEMS.forEach((s) => (state.layers[s.id] = true));
    setSkinOpacity(0.1); setMuscleOpacity(0.25);
    refresh();
    toast('Показаны все слои. Кожа и мышцы полупрозрачны, чтобы было видно внутренние структуры.');
  };
  $('#hideAll').onclick = () => { state.isolate = null; SYSTEMS.forEach((s) => (state.layers[s.id] = false)); refresh(); };

  // быстрые режимы
  const presets = [
    { name: 'Человек', on: ['skin'], skin: 1 },
    { name: 'Мышцы', on: ['muscles'], muscle: 1 },
    { name: 'Скелет', on: ['skeleton'] },
    { name: 'Органы', on: ['organs', 'skin'], skin: 0.1, zoom: 'organs' },
    { name: 'Сосуды', on: ['circulatory', 'skin'], skin: 0.1 },
    { name: 'Нервы', on: ['nervous', 'skin'], skin: 0.1 },
    { name: 'Дыхание', on: ['respiratory', 'skin', 'skeleton'], skin: 0.1, zoom: 'respiratory' },
    { name: 'Пищеварение', on: ['digestive', 'skin'], skin: 0.1, zoom: 'digestive' },
    { name: 'Анатомия целиком', on: ['skeleton', 'organs', 'circulatory', 'nervous', 'respiratory', 'digestive'] },
  ];
  const pr = $('#presets');
  let framed = false; // камера сейчас приближена быстрым режимом
  for (const p of presets) {
    const b = document.createElement('button');
    b.className = 'chip';
    b.textContent = p.name;
    b.onclick = () => {
      state.isolate = null;
      SYSTEMS.forEach((s) => (state.layers[s.id] = p.on.includes(s.id)));
      if (p.skin !== undefined) setSkinOpacity(p.skin);
      setMuscleOpacity(p.muscle ?? (p.on.includes('muscles') ? 1 : state.muscleOpacity));
      refresh();
      if (p.zoom) frameSystem(p.zoom); else if (framed) resetView();
      framed = !!p.zoom;
    };
    pr.appendChild(b);
  }

  // ползунки и переключатели
  $('#skinOpacity').oninput = (e) => setSkinOpacity(+e.target.value);
  $('#muscleOpacity').oninput = (e) => setMuscleOpacity(+e.target.value);
  $('#optClothes').onchange = (e) => {
    state.clothes = e.target.checked;
    if (state.clothes && clothTarget() < 1) toast('Одежда включена. Пока открыты внутренние слои, она спрятана. Полностью она видна в режиме «Человек».');
  };
  $('#optLabels').onchange = (e) => (state.labels = e.target.checked);
  $('#optFlow').onchange = (e) => (state.flow = e.target.checked);
  $('#optLife').onchange = (e) => {
    state.life = e.target.checked;
    if (!state.life) { body.anim.heart.scale.setScalar(1); body.anim.lungs.forEach((g) => g.scale.setScalar(1)); body.anim.diaphragm.position.y = body.anim.diaphragmY; }
  };
  $('#optRotate').onchange = (e) => (controls.autoRotate = e.target.checked);
  document.querySelectorAll('[data-cam]').forEach((b) => (b.onclick = () => camView(b.dataset.cam)));
  $('#resetView').onclick = resetView;
  $('#showHidden').onclick = () => { state.hidden.clear(); refresh(); };

  // дерево структур
  const tree = $('#tree');
  $('#structCount').textContent = `(${structures.size})`;
  for (const sys of SYSTEMS) {
    const list = [...structures.values()].filter((s) => s.systems[0] === sys.id);
    if (!list.length) continue;
    const d = document.createElement('details');
    d.innerHTML = `<summary><span class="dot" style="background:${sys.color}"></span>${sys.name}<small>${list.length}</small></summary><ul></ul>`;
    const ul = d.querySelector('ul');
    for (const s of list) {
      const li = document.createElement('li');
      li.textContent = s.data.name;
      li.dataset.id = s.id;
      li.onclick = () => { select(s.id); closeLeftOnMobile(); };
      ul.appendChild(li);
    }
    tree.appendChild(d);
  }

  buildLabels();
  setupSearch();
  refresh();
}
function updateLayerUI() {
  document.querySelectorAll('.layer').forEach((b) => b.classList.toggle('on', !!state.layers[b.dataset.id]));
}
function updateTreeSel() {
  document.querySelectorAll('.tree li').forEach((li) => li.classList.toggle('sel', li.dataset.id === state.selected));
}

// ---------------- поиск ----------------
function setupSearch() {
  const input = $('#search'), list = $('#searchResults');
  const norm = (s) => s.toLowerCase().replace(/ё/g, 'е');
  const index = [...structures.values()].map((s) => ({
    s,
    keys: [s.data.name, s.data.latin || '', ...(s.data.aliases || []), ...s.meshes.map((m) => m.userData.part || '')].map(norm),
  }));
  let results = [], active = 0;
  function run() {
    const q = norm(input.value.trim());
    if (!q) { list.classList.remove('open'); return; }
    results = index
      .map((it) => {
        const nameHit = norm(it.s.data.name).indexOf(q);
        const any = it.keys.some((k) => k.includes(q));
        return any ? { s: it.s, score: nameHit === 0 ? 0 : nameHit > 0 ? 1 : 2 } : null;
      })
      .filter(Boolean).sort((a, b) => a.score - b.score).slice(0, 10).map((r) => r.s);
    active = 0;
    list.innerHTML = results.length
      ? results.map((s, i) => `<li data-i="${i}" class="${i === 0 ? 'active' : ''}"><span class="dot" style="background:${SYS[s.systems[0]].color}"></span>${esc(s.data.name)}<small>${esc(SYS[s.systems[0]].name)}</small></li>`).join('')
      : '<li class="none">Ничего не найдено</li>';
    list.classList.add('open');
    list.querySelectorAll('li[data-i]').forEach((li) => li.addEventListener('mousedown', (e) => { e.preventDefault(); choose(+li.dataset.i); }));
  }
  function choose(i) {
    const s = results[i];
    if (!s) return;
    switchView('atlas');
    select(s.id);
    input.value = s.data.name;
    list.classList.remove('open');
    input.blur();
  }
  input.addEventListener('input', run);
  input.addEventListener('focus', run);
  input.addEventListener('blur', () => setTimeout(() => list.classList.remove('open'), 100));
  input.addEventListener('keydown', (e) => {
    if (!list.classList.contains('open')) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      active = (active + (e.key === 'ArrowDown' ? 1 : -1) + results.length) % Math.max(1, results.length);
      list.querySelectorAll('li[data-i]').forEach((li, i) => li.classList.toggle('active', i === active));
    } else if (e.key === 'Enter') { e.preventDefault(); choose(active); }
    else if (e.key === 'Escape') { list.classList.remove('open'); input.blur(); }
  });
}

// ---------------- информационная панель ----------------
function renderInfo() {
  const box = $('#infoBody'), empty = $('#infoEmpty'), panel = $('#info');
  if (!state.selected) { box.hidden = true; empty.hidden = false; panel.classList.remove('open'); return; }
  const s = structures.get(state.selected), d = s.data;
  const sec = (key, cls = '') => {
    const v = d[key];
    if (!v || (Array.isArray(v) && !v.length)) return '';
    const body = Array.isArray(v) ? `<ul>${v.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : `<p>${esc(v)}</p>`;
    return `<div class="info-sec ${cls}"><h5>${FIELD_LABELS[key]}</h5>${body}</div>`;
  };
  const related = (d.related || []).filter((r) => structures.has(r));
  box.innerHTML = `
    <div class="info-head">
      <div><h2>${esc(d.name)}</h2>${d.latin ? `<div class="latin">${esc(d.latin)}</div>` : ''}</div>
      <button class="close-btn" id="infoClose" title="Закрыть (Esc)">✕</button>
    </div>
    <div class="badges">${s.systems.map((id) => `<span class="badge" style="color:${SYS[id].color};border-color:${SYS[id].color}55">${SYS[id].name}</span>`).join('')}</div>
    ${state.selectedPart && state.selectedPart !== d.name ? `<div class="part">Выбранная часть: <b>${esc(state.selectedPart)}</b></div>` : ''}
    <div class="info-actions">
      <button class="btn" id="actFocus">⌖ Приблизить</button>
      <button class="btn" id="actIso">${state.isolate === s.id ? '◎ Показать всё' : '◉ Изолировать'}</button>
      <button class="btn" id="actHide">⊘ Скрыть</button>
    </div>
    ${sec('location')}${sec('anatomy')}${sec('functions')}${sec('how')}${sec('interactions')}
    ${related.length ? `<div class="info-sec"><h5>Связанные структуры</h5><div class="related">${related.map((r) => `<button class="chip" data-rel="${r}">${esc(DATA[r].name)}</button>`).join('')}</div></div>` : ''}
    ${sec('facts', 'fact')}${sec('size')}${sec('failure')}
    <p class="disclaimer">Образовательная информация. Модель процедурная и упрощённая: формы и пропорции переданы схематично. Не является медицинской консультацией.</p>`;
  box.hidden = false; empty.hidden = true; panel.classList.add('open');
  box.scrollTop = 0; panel.scrollTop = 0;
  $('#infoClose').onclick = () => select(null);
  $('#actFocus').onclick = () => focusOn(s);
  $('#actIso').onclick = () => setIsolate(state.isolate === s.id ? null : s.id);
  $('#actHide').onclick = () => {
    if (state.isolate === s.id) state.isolate = null;
    state.hidden.add(s.id);
    toast(`«${d.name}» скрыт(а). Вернуть — кнопкой «Показать скрытые объекты».`);
    select(null);
    refresh();
  };
  box.querySelectorAll('[data-rel]').forEach((b) => (b.onclick = () => select(b.dataset.rel)));
}

// ---------------- разное ----------------
let toastTimer;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 4200);
}
function switchView(name) {
  if (name === 'lab' && !lab) return; // модель ещё строится
  const viewId = name === 'lab' ? 'atlas' : name;
  document.querySelectorAll('.tab').forEach((b) => b.classList.toggle('active', b.dataset.view === name));
  document.querySelectorAll('.view').forEach((v) => v.classList.toggle('active', v.id === viewId));
  if (lab) {
    if (name === 'lab') { select(null); state.isolate = null; closeLeftOnMobile(); lab.enter(); }
    else if (lab.active) lab.exit();
  }
  if (viewId === 'atlas') requestAnimationFrame(onResize);
}
// включить набор слоёв (как «быстрые режимы»)
function applyLayers(on, skin = 1, muscle = 1) {
  state.isolate = null;
  SYSTEMS.forEach((s) => (state.layers[s.id] = on.includes(s.id)));
  setSkinOpacity(skin); setMuscleOpacity(muscle);
  refresh();
}
document.querySelectorAll('.tab').forEach((b) => (b.onclick = () => switchView(b.dataset.view)));
$('#toggleLeft').onclick = () => $('#left').classList.toggle('open');
function closeLeftOnMobile() { $('#left').classList.remove('open'); }

window.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') return;
  if (!$('#atlas').classList.contains('active') || (lab && lab.active)) return;
  if (e.key === 'Escape') { if (state.isolate) setIsolate(null); else select(null); }
  else if (e.key === 'r' || e.key === 'к') resetView();
  else if ((e.key === 'f' || e.key === 'а') && state.selected) focusOn(structures.get(state.selected));
});

initQuiz($('#quiz'), {
  onShowOnModel: (id) => { switchView('atlas'); setTimeout(() => select(id), 50); },
});

// для отладки и автоматической проверки
window.HB = { state, select, setLayer, switchView, get lab() { return lab; }, setAge, get ager() { return ager; }, get structures() { return structures; }, camera, controls, pick };
