// =============================================================
//  main.js — сцена, взаимодействие, интерфейс
// =============================================================
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { buildBody } from './body.js';
import { DATA, SYSTEMS, FIELD_LABELS } from './data.js';
import { initQuiz } from './quiz.js';
import { initLab } from './lab.js';
import { initPose } from './pose.js';
import { initLook, initStudio, restOfTextures } from './look.js';
import { warmShaders } from './early.js';
import { initIphone, onApple } from './iphone.js';
import { initPerf, initLimiter, settings, saveSettings, wantAA } from './perf.js';
import { initSettings } from './settings.js';
import { initZoo } from './zoo.js';
import { initGame, diary, saveDiary } from './game.js';
import { chime, tsk } from './sound.js';
import { initTour, chooseTrip, tripCards, TRIPS } from './tour.js';
import { initApart } from './apart.js';
import { openNumbers } from './numbers.js';
import { shareLink } from './share.js';
import { FOOTBALLERS } from './footballers.js';
import { WOMAN_FACTS, WOMAN_NOTE } from './woman.js';
import { initAge, ageInfo, organMass, yearsWord, ADULT_AGE, WORN } from './age.js';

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
  lens: null,        // «рентген‑линза»: какая система видна в круге
  reveal: null,      // цель, которую Пульс показал за лакомство
  peekOn: null,      // найденный в игре орган: соседи становятся прозрачными, чтобы его было видно
  labelFilter: null, // если задано — подписи только для этих структур
};

// Одежда полностью видна только в режиме «человек снаружи» (одна кожа, без
// прозрачности). Как только открыты скелет, органы и т.п. — она прячется,
// чтобы не закрывать анатомию.
const CLOTH_GHOST = 0;
const dressed = () => !!ager && (ager.age < 18 || ager.fem);
function clothTarget() {
  // у детской и женской модели непрозрачная кожа всегда показывается в одежде
  if (apart && apart.on) return apart.mode === 'systems' && state.layers.skin && (!state.isolate || state.isolate === 'skin') ? 1 : 0;
  if (dressed() && state.layers.skin && state.skinOpacity > 0.3 && (!state.isolate || state.isolate === 'skin')) return 1;
  if (!state.clothes) return 0;
  if (!state.isolate && !SYSTEMS.some((s) => state.layers[s.id])) return 0; // «Скрыть всё»
  const onlySkin = SYSTEMS.every((s) => (s.id === 'skin') === !!state.layers[s.id]);
  if (onlySkin && !state.isolate && state.skinOpacity > 0.5) return 1;
  return CLOTH_GHOST;
}
function updateClothes(dt) {
  const tgt = clothTarget();
  if (tgt && dressed()) state.clothFade = tgt; // без плавного появления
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
const renderer = new THREE.WebGLRenderer({ canvas, antialias: wantAA(), alpha: true, powerPreference: 'high-performance' });
renderer.debug.checkShaderErrors = false; // проверка заставляет ждать видеокарту
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.9;
const scene = new THREE.Scene();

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

const studio = initStudio(renderer, scene);
const perf = initPerf({ renderer, scene, studio }), limiter = initLimiter();
// сцена рисуется заново, только когда в ней что-то меняется: меньше греется телефон и садится батарея
let awake = 0;
const wake = (ms = 900) => { awake = Math.max(awake, performance.now() + ms); };
for (const e of ['pointerdown', 'pointerup', 'click', 'input', 'change', 'keydown', 'wheel', 'touchmove']) window.addEventListener(e, () => wake(1400), { passive: true, capture: true });

let zoo = null, extras = null, game = null, tour = null, apart = null;
const share = (id, name) => shareLink(id, name, toast);
let body, structures, lab = null, ager = null, poser = null, look = null;
const meshList = [];
let sizeWas = [0, 0];

// ---------------- построение ----------------
document.body.classList.add('intro-on'); // до первого замера: на заставке сцена во весь экран
perf.setQuality(settings.q); // от уровня графики зависят свет и шейдеры
onResize();
let begun = false;
function build() {
  if (begun) return;
  begun = true;
  try {
    warmShaders({ renderer, scene, camera, perf }); // видеокарта готовит шейдеры, пока процессор считает модель
    perf.again();
    body = buildBody();
    structures = body.structures;
    scene.add(body.root);
    for (const s of structures.values()) for (const m of s.meshes) meshList.push(m);
    ager = initAge(body);
    look = initLook({ body, structures });
    poser = initPose(body.root);
    perf.setHem(new THREE.Box3().setFromObject(body.clothes.children[1]).min.y);
    perf.add(body.root, { skin: structures.get('skin').meshes });
    buildUI();
    setupAge();
    lab = initLab({ toast, body, poser, ager, setSex, refresh, setAge, getAge: () => ager.age, hatY: ager.hatY, scene, camera, structures, state, esc, panel: $('#labInfo'), stage, applyLayers, flyTo, resetView, perf });
    zoo = initZoo({ scene, camera, renderer, stage, panel: $('#zooInfo'), atlas: $('#atlas'), esc, flyTo, body, perf, ager, wake, toast, isDev: () => settings.dev, backToGame: () => switchView('game'), openDev: () => extras.openDev(), openAtlas: (id) => { switchView('atlas'); select(id); }, openIll: (id) => { switchView('lab'); lab.open(id); }, setSnow: (on) => extras.setSnow(on), catOpen: () => settings.dev || !!diary.cat, light: (c, k) => { mood = c && { c: new THREE.Color(c), k }; wake(1500); } });
    game = initGame({ scene, camera, controls, stage, panel: $('#gameInfo'), atlas: $('#atlas'), esc, structures, state, body, zoo, toast, wake, applyLayers, flyTo, focusOn, pick, cast, setHighlight, portrait, setSex, getSex: () => ager.fem, setAge: (a, o) => { if (a !== null) setAge(a, o); return ager.age; }, switchView, openAtlas: (id) => { switchView('atlas'); select(id); } });
    const ages = (a, o) => { if (a !== null) setAge(a, o); return ager.age; };
    tour = initTour({ scene, camera, controls, stage, atlas: $('#atlas'), esc, structures, state, wake, applyLayers, setHighlight, setSex, getSex: () => ager.fem, setAge: ages, switchView, share, openAtlas: (id) => { switchView('atlas'); select(id); } });
    apart = initApart({ body, structures, state, stage, atlas: $('#atlas'), camera, controls, wake, applyLayers, flyTo, resetView, select, esc, ageOf: () => ager.age });
    perf.onResize = onResize;
    perf.onLevel = (L) => zoo.setLevel(L);
    perf.setQuality(settings.q);
    extras = initSettings({ perf, limiter, scene, studio, body, stage, state, wake, toast, switchView, openLab: (id) => { switchView('lab'); lab.open(id); }, openWoman: () => { switchView('atlas'); setSex(true); applyLayers(['skin']); toast('Женская модель открыта. Вернуть мужчину — кнопкой вверху.'); }, openPet: (k) => { if (k === 'floor') zoo.floor(true); else { zoo.floor(false); zoo.choose(k); } switchView('zoo'); }, meetCat: () => { diary.cat = true; saveDiary(); zoo.meet(); switchView('zoo'); }, onDev });
    lab.intro(true); introCam();
    applyVisibilityImmediate();
    onResize();
    requestAnimationFrame(loop);
  } catch (err) {
    console.error(err);
    $('#loading').innerHTML = `<p style="color:#f87171">Ошибка построения модели: ${esc(err.message)}</p>`;
  }
}
// сначала на экране появляется «Загрузка», потом начинается тяжёлая работа;
// второй способ — для вкладки, открытой в фоне: кадров в ней нет
requestAnimationFrame(() => setTimeout(build, 0));
setTimeout(build, 200);

// ---------------- заставка: танцор и кнопка «Начать» ----------------
const introOn = () => document.body.classList.contains('intro-on');
const introRest = [$('.topbar'), $('#left'), $('#info'), $('#labInfo'), $('#gameInfo')]; // пока открыта заставка, сюда не попасть и с клавиатуры
introRest.forEach((el) => (el.inert = true));
function introCam() { // на широком экране танцор справа от текста, на телефоне — над ним
  const tall = stage.clientWidth < stage.clientHeight, x = tall ? 0 : -0.72, y = tall ? 0.5 : 0.92, d = tall ? 5.4 : 4.1;
  tween = null; controls.target.set(x, y, 0); camera.position.set(x + 0.5, y + 0.25, d); controls.update();
}
function start(e) {
  if (!introOn() || !lab) return;
  document.body.classList.remove('intro-on');
  introRest.forEach((el) => (el.inert = false));
  controls.enabled = true;
  lab.intro(false); onResize(); wake(2000);
  if (!settings.hello && !(e && e.quiet)) hello(); // первый раз: куда нажимать
}
controls.enabled = false;
$('#introStart').onclick = start;
initIphone((msg) => toast(msg));

// ---------------- другой язык: соседняя страница; если этот файл скачан один, без неё — сайт в интернете ----------------
document.querySelectorAll('.to-lang').forEach((a) => (a.onclick = (e) => {
  if (e.ctrlKey || e.metaKey || e.shiftKey) return;
  e.preventDefault();
  const go = (url) => location.assign(url + (introOn() ? '' : '#go')); // заставку второй раз не показываем
  if (location.protocol !== 'file:' || !a.dataset.web) { go(a.href); return; }
  const probe = document.createElement('script'); // открыто двойным щелчком: проверяем, лежит ли рядом папка en
  probe.onload = () => go(a.href); probe.onerror = () => go(a.dataset.web);
  probe.src = 'en/here.js'; document.head.append(probe);
}));

// ---------------- ссылки на соседние игры: в программах для Windows и Android папки app рядом нет, тогда игра открывается с сайта ----------------
document.querySelectorAll('.more-games a').forEach((a) => (a.onclick = (e) => {
  if (e.ctrlKey || e.metaKey || e.shiftKey || (location.protocol !== 'file:' && location.hostname !== 'appassets.androidplatform.net')) return;
  e.preventDefault();
  const probe = new Image(); // иконка лежит в той же папке app
  probe.onload = () => location.assign(a.href); probe.onerror = () => location.assign(a.dataset.web);
  probe.src = document.querySelector('link[rel="apple-touch-icon"]').href;
}));

// ---------------- «С чего начать?»: открывается один раз сама, потом по кнопке «?» ----------------
const WAYS = [['trip', 'Полететь внутрь', 'Короткое кино: путь капли крови, вдоха или бутерброда', 'main'], ['game', 'Поиграть', 'Пёс Пульс чует след, а вы ищете орган по загадке'], ['atlas', 'Рассмотреть тело', 'Кости, мышцы, органы и возраст от 1 до 100 лет'], ['lab', 'Зайти в лабораторию', 'Травмы, болезни, тренировки, профессии и танцы'], ['quiz', 'Пройти викторину', '42 вопроса с картинками и объяснениями']];
function hello() {
  if (document.querySelector('.hello')) return;
  const touch = matchMedia('(pointer: coarse)').matches, d = document.createElement('dialog');
  d.className = 'dlg hello'; d.setAttribute('aria-labelledby', 'helloTitle');
  d.innerHTML = `<header><h2 id="helloTitle">С чего начать?</h2><button class="x" data-close aria-label="Закрыть">✕</button></header>
    <div class="ways">${WAYS.map(([v, t, text, c]) => `<button data-way="${v}" class="${c || ''}"><b>${t}</b><span>${text}</span></button>`).join('')}</div>
    <h3>Как управлять моделью</h3><ul class="keys">${(touch ? [['Один палец', 'повернуть'], ['Два пальца', 'приблизить или сдвинуть'], ['Нажатие', 'выбрать часть тела']] : [['Левая кнопка мыши', 'повернуть'], ['Колесо', 'приблизить'], ['Правая кнопка мыши', 'сдвинуть'], ['Щелчок', 'выбрать часть тела']]).map(([k, t]) => `<li><b>${k}</b> — ${t}</li>`).join('')}</ul>`;
  document.body.append(d);
  const done = () => { settings.hello = true; saveSettings(); d.remove(); };
  d.addEventListener('close', done);
  d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
  d.querySelector('[data-close]').onclick = () => d.close();
  d.querySelectorAll('[data-way]').forEach((b) => (b.onclick = () => { d.close(); if (b.dataset.way === 'trip') chooseTrip(openTrip); else switchView(b.dataset.way); }));
  d.showModal(); d.querySelector('.main').focus();
}
$('#helpBtn').onclick = hello;

// ---------------- путешествия, «Разобрать», «Моё тело в числах» и ссылки на них ----------------
function openTrip(id) { switchView('atlas'); tour.enter(id); }
$('#tripBtn').onclick = () => chooseTrip(openTrip);
$('#trips').innerHTML = tripCards();
$('#trips').onclick = (e) => { const b = e.target.closest('[data-trip]'); if (b) openTrip(b.dataset.trip); };
$('#apartBtn').onclick = () => { if (!apart) return; if (state.lens) setLens(null); if (apart.on) apart.close(); else apart.open(); };
const numbers = () => openNumbers({ age: ager.age, toast, share, photoOf: (id, cv) => portrait(structures.get(id), cv), showAge: (a) => { switchView('atlas'); select(null); applyLayers(['skin']); setAge(a); resetView(); } });
$('#numBtn').onclick = numbers;
// адрес …/#heart, …/#tour-blood, …/#numbers, …/#apart
function openHash() {
  const id = decodeURIComponent(location.hash.slice(1)), trip = id.startsWith('tour-') && id.slice(5);
  const go = id === 'go' ? () => {} : id === 'numbers' ? numbers : id === 'apart' ? () => { switchView('atlas'); apart.open(); } : id === 'game' || id === 'quiz' || id === 'lab' ? () => switchView(id)
    : id === 'footballers' || FOOTBALLERS.some((f) => f.id === id) ? () => { switchView('lab'); lab.open(id === 'footballers' ? 'messi' : id); }
    : TRIPS.some((T) => T.id === trip) ? () => openTrip(trip) : structures.has(id) && !DATA[id].sex ? () => { switchView('atlas'); select(id); } : null;
  if (!go) return false;
  history.replaceState(null, '', location.pathname + location.search);
  start({ quiet: id !== 'go' }); go();
  return true;
}
window.addEventListener('hashchange', () => { if (opened) openHash(); });

// ---------------- видимость и прозрачность ----------------
const lensHas = (s) => !!state.lens && s.systems.includes(state.lens);
// что есть только у женской или только у мужской модели
const has = (s) => !s.data.sex || ager && ager.fem;
const longHair = () => state.longHair || !!ager && ager.fem && ager.age > 3;
const meshOn = (m) => { const f = m.userData.sex === 'f'; return m.userData.part === 'Волосы' ? !state.bald && f === longHair() : !f || (!!ager && ager.fem); };
function structVisible(s) {
  if (!has(s)) return false;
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
// Выбранный внутренний орган видно всегда: всё, что его заслоняет, становится прозрачным
const INNER = new Set(['organs', 'nervous', 'circulatory', 'respiratory', 'digestive']);
let ghost = new Set(), ghostKey = '';
function updateGhost() {
  const id = state.peekOn || state.reveal || state.selected, side = camera.position.z < controls.target.z ? -1 : 1, key = `${id}|${state.isolate}|${side}|${ager && ager.age}`;
  if (key === ghostKey && !(apart && apart.on)) return;
  ghostKey = key; ghost = new Set();
  if (apart && apart.on) return; // органы и так стоят отдельно
  const a = id && !state.isolate && structures.get(id);
  if (!a || !(a.systems.some((q) => INNER.has(q)) || state.peekOn || state.reveal)) return;
  const A = a.box, mid = (A.min.z + A.max.z) / 2;
  for (const b of structures.values()) {
    const B = b.box; if (b === a || b.systems[0] === 'skin') continue;
    if (B.min.x < A.max.x && B.max.x > A.min.x && B.min.y < A.max.y && B.max.y > A.min.y && (side > 0 ? B.max.z > mid : B.min.z < mid)) ghost.add(b.id);
  }
}
const peekOf = (s) => (s.peek ??= 1);
function applyMaterials(s) {
  const op = s.fade * layerFactor(s) * peekOf(s);
  for (const m of s.materials) {
    const eff = m.userData.baseOpacity * op;
    if (Math.abs(m.opacity - eff) > 1e-4) m.opacity = eff;
    const tr = eff < 0.999;
    if (m.transparent !== tr) { m.transparent = tr; m.needsUpdate = true; }
    m.depthWrite = eff > 0.5;
  }
  const vis = s.fade > 0.01 && layerFactor(s) > 0.005;
  const cut = s.lensOnly ? 1 : state.lens && !lensHas(s) ? -1 : 0; // в линзе / только вне линзы / везде
  for (const m of s.materials) m.userData.lens.value = cut;
  const cast = vis && !cut && op > 0.5;
  for (const mesh of s.meshes) { mesh.visible = vis && meshOn(mesh); mesh.castShadow = cast; }
  for (const e of s.extras) { e.visible = vis && state.flow; e.material.opacity = 0.95 * s.fade; }
}
function applyVisibilityImmediate() {
  for (const s of structures.values()) { s.target = structVisible(s) ? 1 : 0; s.fade = s.target; applyMaterials(s); }
}
function refresh() {
  wake();
  for (const s of structures.values()) {
    const on = structVisible(s), inLens = !on && has(s) && lensHas(s) && !state.hidden.has(s.id);
    if (on || inLens) s.lensOnly = inLens;
    s.target = on || inLens ? 1 : 0;
  }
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
  if (apart && apart.on) return;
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
  if (lensHas(s)) { refresh(); return; }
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
  }
  renderInfo();
  if (!id && apart && apart.on && apart.want) apart.home();
  if (id && fly) focusOn(structures.get(id)); // после карточки: её высота нужна камере
  updateTreeSel();
}

// ---------------- камера ----------------
let tween = null;
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
function flyTo(pos, target, dur = 900) {
  tween = { p0: camera.position.clone(), t0: controls.target.clone(), p1: pos.clone(), t1: target.clone(), start: performance.now(), dur };
}
function focusOn(s, far = 1, low = 0) { // low — какую долю сцены снизу закрывает панель
  ager.flush();
  const center = s.box.getCenter(new THREE.Vector3()).add(s.off);
  // на телефоне карточка закрывает низ сцены: орган показываем над ней
  if (!low && innerWidth <= 900 && !game.active && !(lab && lab.active) && state.selected === s.id) low = Math.max(0, Math.min(0.6, ($('#info').offsetHeight - (stage.clientHeight - viewH())) / viewH()));
  const size = s.box.getSize(new THREE.Vector3());
  const dist = THREE.MathUtils.clamp(Math.max(size.x, size.y * 0.9, size.z) * 2.8 + 0.15, 0.3, 3.4);
  let dir = camera.position.clone().sub(controls.target).normalize();
  if (s.data.view === 'back') dir.set(0, 0.12, -1).normalize();
  else if (dir.z < -0.2) dir.set(0, 0.12, 1).normalize();
  if (low) center.y -= low / 2 * 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * dist * far;
  flyTo(center.clone().addScaledVector(dir, dist * far), center);
}
// камера вплотную к органам выбранной системы
function frameSystem(sys) {
  ager.flush();
  const box = new THREE.Box3();
  for (const s of structures.values()) if (has(s) && s.systems.includes(sys)) box.union(s.box);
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
function resetView() { if (apart && apart.on && apart.want) apart.home(); else flyTo(HOME.pos, HOME.target); }

// ---------------- возраст ----------------
const ageCam = (H) => ({ y: 0.9 * H / 1.75, k: 0.42 + 0.58 * H / 1.75 }); // ребёнка показываем чуть ближе
// орган крупным планом: рост меняется — камера едет за органом, не приближаясь, чтобы было видно, как он растёт
let follow = null;
const midOf = (s) => s.box.getCenter(new THREE.Vector3());
function followOrgan() {
  const s = state.selected && structures.get(state.selected);
  if (!s || game.active || (lab && lab.active) || (tour && tour.active) || (apart && apart.on)) return;
  if (!follow || follow.s !== s) { const c = midOf(s); if ((tween ? tween.t1 : controls.target).distanceTo(c) > 0.3) return; follow = { s, c }; }
  clearTimeout(follow.timer);
  follow.timer = setTimeout(() => {
    const f = follow; follow = null;
    if (!f || state.selected !== f.s.id) return;
    ager.flush();
    const d = midOf(f.s).sub(f.c);
    flyTo((tween ? tween.p1 : camera.position).clone().add(d), (tween ? tween.t1 : controls.target).clone().add(d), 450);
    wake();
  }, 250);
}
function setAge(a, { now = false } = {}) {
  followOrgan();
  const old = HOME.target.clone(), oldD = HOME.pos.distanceTo(HOME.target);
  body.hold(() => ager.set(a, { now, full: !!(lab && lab.active) }));
  const info = ageInfo(ager.age, ager.fem), cam = ageCam(info.height / 100);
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
  renderStats();
  document.querySelectorAll('#ageChips button').forEach((b) => b.classList.toggle('on', +b.dataset.age === ager.age));
}
// числа под ползунком; у выбранного органа — ещё и его масса в этом возрасте
function renderStats() {
  const info = ageInfo(ager.age, ager.fem), s = state.selected && structures.get(state.selected), m = s && organMass(s.id, ager.age, ager.fem);
  $('#ageStats').innerHTML = [...(m ? [[s.data.name, m + ' г']] : []), ['Рост', info.height + ' см'], ['Вес', info.weight + ' кг'], ['Пульс', info.hr + '/мин'], ['Дыхание', info.rr + '/мин'], ['Мозг', info.brain + ' г'], ['Сердце', info.heart + ' г']]
    .map(([k, v]) => `<span>${k} <b>≈ ${v}</b></span>`).join('');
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
    if (state.lens) return lensHas(s) && s.fade > 0.5;
    return s.fade * layerFactor(s) * m.material.userData.baseOpacity >= 0.5;
  });
  const hit = raycaster.intersectObjects(cand, false)[0];
  return hit ? { id: hit.object.userData.sid, part: hit.object.userData.part, point: hit.point } : null;
}
// луч в кожу и одежду, даже если они сейчас прозрачные
function cast(clientX, clientY, id = 'skin') {
  const r = canvas.getBoundingClientRect();
  ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  const hit = raycaster.intersectObjects([...structures.get(id).meshes, ...(id === 'skin' ? body.clothes.children : [])].filter((m) => m.isMesh), false)[0];
  return hit ? { id, part: null, point: hit.point } : null;
}
canvas.addEventListener('pointermove', (e) => { pointer = { x: e.clientX, y: e.clientY, fresh: true }; });
canvas.addEventListener('pointerleave', () => { if (!state.lens) pointer = null; setHover(null); });
canvas.addEventListener('pointerdown', (e) => { downAt = { x: e.clientX, y: e.clientY, t: performance.now() }; tween = null; });
canvas.addEventListener('pointerup', (e) => {
  if (!downAt || e.button !== 0) return;
  const moved = Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y);
  if (moved < 6 && performance.now() - downAt.t < 600) {
    if (game.active) game.tap(e.clientX, e.clientY);
    else if (tour.active) { /* кино идёт само */ }
    else if (!zoo.active && !(lab && lab.active)) { const h = pick(e.clientX, e.clientY) || (state.layers.skin && state.skinOpacity > 0.5 && !state.lens && !state.isolate ? cast(e.clientX, e.clientY) : null); if (h) select(h.id, h.part, { fly: !state.lens }); }
  }
  downAt = null;
  if (e.pointerType === 'touch' && !state.lens) { pointer = null; setHover(null); } // на телефоне нет «наведения»
});
function setHover(h) {
  const id = h ? h.id : null;
  if (state.hovered && state.hovered !== id && state.hovered !== state.selected) setHighlight(structures.get(state.hovered), 0);
  state.hovered = id;
  const tip = $('#tooltip');
  if (!h || !pointer) { tip.hidden = true; canvas.style.cursor = ''; return; }
  canvas.style.cursor = 'pointer';
  if (tour && tour.active) { tip.hidden = true; canvas.style.cursor = ''; return; }
  if (game && game.active && game.mode === 'play') { tip.hidden = true; return; } // в игре имя узнают нажатием, иначе загадка решается сама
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
  const lg = $('#legend'), top = { l: lg.offsetHeight ? lg.offsetTop + lg.offsetHeight + 16 : 14, r: 62 }; // не поверх пояснения о цвете крови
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
    const show = (state.labelFilter ? state.labelFilter.has(s.id) : (state.labels || s.id === state.selected)) && s.fade > 0.6 && !s.lensOnly && layerFactor(s) > 0.2;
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
// танцпол чуть подкрашивает главный свет; когда музыка кончилась, цвет возвращается
const DAY = new THREE.Color(0xfff0df), toCol = new THREE.Color(); let mood = null, tinted = false;
function moodLight(dt) { if (!mood && !tinted) return; tinted = true; const c = studio.key.color; toCol.copy(DAY); if (mood) toCol.lerp(mood.c, mood.k); c.lerp(toCol, Math.min(1, dt * 3)); if (!mood && Math.abs(c.r - DAY.r) + Math.abs(c.g - DAY.g) + Math.abs(c.b - DAY.b) < 0.004) { c.copy(DAY); tinted = false; } }
let heartPh = 0, breathPh = 0;
let lastPick = 0, tt = 0;
let lastDraw = 0, opened = false;
const camWas = new THREE.Matrix4();
const LIVE = ['heart', 'lungR', 'lungL', 'diaphragm', 'bronchi'];
function busy(now) {
  if (now < awake || perf.pending || tween || state.lens || state.selected || state.hovered || poser.on || (lab && lab.active) || zoo.active || game.active || tour.active || apart.moving() || extras.active) return true;
  if (state.life && LIVE.some((id) => structures.get(id).fade > 0.01)) return true;
  if (state.flow && [...structures.values()].some((s) => s.extras.length && s.fade > 0.01)) return true;
  for (const s of structures.values()) if (s.fade !== s.target) return true;
  return state.clothFade !== clothTarget();
}
function loop(now = performance.now()) {
  requestAnimationFrame(loop);
  if (!limiter.ready(now) || !$('#atlas').classList.contains('active')) return;
  const raw = clock.getDelta(), dt = Math.min(raw, 0.1) * extras.speed;
  tt += dt;
  const t = tt;

  if (tween) {
    const k = Math.min(1, (performance.now() - tween.start) / tween.dur);
    const e = ease(k);
    camera.position.lerpVectors(tween.p0, tween.p1, e);
    controls.target.lerpVectors(tween.t0, tween.t1, e);
    if (k >= 1) tween = null;
  }
  if (tour.active) tour.update(dt, t);
  controls.update();
  camera.updateMatrixWorld();
  const moved = !camWas.equals(camera.matrixWorld);
  camWas.copy(camera.matrixWorld);
  if (!moved && !busy(now) && !(pointer && pointer.fresh)) { lastDraw = 0; limiter.count(false); return; }
  limiter.count(true);
  extras.update(dt, t); if (!extras.disco) moodLight(dt);
  if (zoo.active) {
    zoo.update(dt, t);
    if (!perf.gate(camera)) { lastDraw = 0; return; }
    perf.adapt(raw, lastDraw); lastDraw = 1;
    renderer.render(scene, camera);
    zoo.labels();
    return;
  }

  updateGhost();
  for (const s of structures.values()) {
    const pk = ghost.has(s.id) ? 0.16 : 1;
    if (peekOf(s) !== pk) { s.peek += (pk - s.peek) * Math.min(1, dt * 6); if (Math.abs(s.peek - pk) < 0.01) s.peek = pk; wake(300); }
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
    body.anim.diaphragm.position.y = body.anim.diaphragmY + (body.anim.diaphragm.userData.lift || 0) - 0.008 * br;
  }
  if (state.flow) body.updateFlow(t);

  if (state.selected) setHighlight(structures.get(state.selected), 0.2 + 0.1 * Math.sin(t * 4));
  if (poser.on) { if (state.hovered) setHover(null); } // танцора указателем не поймать
  else if (pointer && !downAt && (pointer.fresh || moved) && now - lastPick > 60) {
    lastPick = now; pointer.fresh = false;
    const h = pick(pointer.x, pointer.y);
    setHover(h);
    if (h && h.id !== state.selected) setHighlight(structures.get(h.id), 0.18);
  }

  if (game.active) game.update(dt, t);
  apart.update(dt);
  if (lab) lab.update(dt, t, Math.min(1, beat));
  moveLens(dt);
  const hy = Math.max(0, Math.min(1.75, camera.position.y));
  perf.pick(Math.hypot(camera.position.x, camera.position.y - hy, camera.position.z) - 0.12, WORN.value ? (WORN.value > 1 ? '' : 'gear') : state.clothFade > 0.999 && body.clothes.visible && !lab.gear.visible && !lab.dressed ? 'cloth' : '');
  if (!perf.gate(camera)) { lastDraw = 0; return; }
  if (perf.L.shadow) shadows(t);
  perf.adapt(raw, lastDraw); lastDraw = 1; // до отрисовки: смена размера стирает кадр
  renderer.render(scene, camera);
  updateLabels();
  if (!opened) {
    opened = true; setTimeout(restOfTextures, 600); $('#loading').classList.add('done');
    if (!(location.hash && openHash()) && introOn()) $('#introStart').focus({ preventScroll: true });
  }
}

// тени пересчитываются только когда что-то сдвинулось: на слабых видеокартах это заметно быстрее
let shadowKey = '', shadowAt = 0;
function shadows(t) {
  let k = `${ager.age}|${ager.fem}|${state.lens}|${state.clothFade > 0.5}|${lab && lab.active ? lab.scenario && lab.scenario.id : ''}`;
  for (const s of structures.values()) if (s.meshes[0].castShadow) k += s.id[0] + s.id.length;
  if (k !== shadowKey || t - shadowAt > (poser.on ? (perf.level === 'high' ? 0.03 : 0.06) : 0.6)) { shadowKey = k; shadowAt = t; renderer.shadowMap.needsUpdate = true; }
}
// ---------------- «рентген‑линза» ----------------
// круг следует за указателем, внутри него кожа и одежда не рисуются, а нужный слой виден
const LENS = [['skeleton', 'Кости'], ['muscles', 'Мышцы'], ['organs', 'Органы'], ['circulatory', 'Сосуды'], ['nervous', 'Нервы']];
const lensAt = { x: 0, y: 0, r: 0 };
function setLens(sys) {
  if (sys && apart && apart.on) apart.close(true);
  if (sys && !state.lens) {
    const h = viewH();
    lensAt.x = stage.clientWidth / 2; lensAt.y = h * 0.36; pointer = null;
    if (!(lab && lab.active) && !SYSTEMS.every((q) => (q.id === 'skin') === !!state.layers[q.id])) applyLayers(['skin']);
    toast('Ведите указателем или пальцем по телу: в круге видно, что внутри. Вращать на телефоне — двумя пальцами.');
  }
  state.lens = sys;
  controls.touches.ONE = sys ? -1 : THREE.TOUCH.ROTATE;
  $('#lensRing').hidden = !sys;
  $('#lensKinds').hidden = !sys;
  $('#lensBtn').classList.toggle('on', !!sys);
  $('#lensBtn').setAttribute('aria-pressed', !!sys);
  document.querySelectorAll('#lensKinds button').forEach((b) => b.classList.toggle('on', b.dataset.sys === sys));
  setHover(null);
  refresh();
}
function moveLens(dt) {
  const W = stage.clientWidth, H = viewH(), tr = state.lens ? Math.min(W, H) * 0.19 : 0;
  lensAt.r += (tr - lensAt.r) * Math.min(1, dt * 9);
  if (state.lens && pointer) {
    const r = canvas.getBoundingClientRect(), k = Math.min(1, dt * 16);
    lensAt.x += (pointer.x - r.left - lensAt.x) * k; lensAt.y += (pointer.y - r.top - lensAt.y) * k;
  }
  look.lens.value.set(lensAt.x * perf.ratio, (H - lensAt.y) * perf.ratio, state.lens ? lensAt.r * perf.ratio : 0);
  const cut = state.lens ? -1 : 0;
  for (const m of body.clothMats) m.userData.lens.value = cut;
  if (state.lens) for (const o of body.clothes.children) o.castShadow = false; else for (const o of body.clothes.children) o.castShadow = state.clothFade > 0.5;
  if (lab.gear.visible) look.outer(lab.gear, cut);
  if (state.lens) {
    const el = $('#lensRing');
    el.style.width = el.style.height = lensAt.r * 2 + 'px';
    el.style.transform = `translate(${lensAt.x - lensAt.r}px, ${lensAt.y - lensAt.r}px)`;
  }
}

// ---------------- снимки ----------------
// портрет одной структуры для карточки: рисуем её отдельно и копируем картинку
const portrait = (s, cv) => body.hold(() => portraitOf(s, cv)); // даже у разобранного тела портрет обычный
const portraitCam = new THREE.PerspectiveCamera(26, 1, 0.005, 20);
function portraitOf(s, cv) {
  ager.flush();
  const others = scene.children.filter((o) => !o.isLight && o !== body.root && o !== studio.key.target).map((o) => [o, o.visible]);
  others.forEach(([o]) => (o.visible = false));
  const worn = s.id === 'skin', fade = body.clothMats.map((m) => [m.opacity, m.depthWrite]);
  body.clothes.visible = worn;
  if (worn) for (const m of body.clothMats) { m.opacity = 1; m.depthWrite = true; m.userData.lens.value = 0; }
  for (const q of structures.values()) { for (const m of q.meshes) { m.visible = q === s && meshOn(m); m.castShadow = m.visible; } for (const e of q.extras) e.visible = false; }
  const keep = [...s.materials].map((m) => [m, m.opacity, m.userData.lens.value, m.depthWrite]);
  // орган ещё проявляется: без записи глубины задние части рисовались бы поверх передних
  for (const [m] of keep) { m.opacity = m.userData.baseOpacity; if (REAL.has(s.id)) m.depthWrite = true; m.userData.lens.value = 0; }
  setHighlight(s, 0);
  const w = Math.min(cv.width, canvas.width), h = Math.min(cv.height, canvas.height), pr = renderer.getPixelRatio();
  const c = s.box.getCenter(new THREE.Vector3()), q = s.box.getSize(new THREE.Vector3()), back = s.data.view === 'back' ? -1 : 1;
  portraitCam.aspect = w / h;
  const tan = Math.tan(THREE.MathUtils.degToRad(13)), wide = Math.hypot(q.x, q.z * 0.5);
  portraitCam.position.copy(c).addScaledVector(new THREE.Vector3(0.42 * back, 0.2, back).normalize(), Math.max(q.y / 2 / tan, wide / 2 / tan / portraitCam.aspect) * 1.12 + q.z / 2);
  portraitCam.lookAt(c); portraitCam.updateProjectionMatrix();
  renderer.shadowMap.needsUpdate = true;
  renderer.setViewport(0, 0, w / pr, h / pr); renderer.setScissor(0, 0, w / pr, h / pr); renderer.setScissorTest(true);
  renderer.render(scene, portraitCam);
  const x = cv.getContext('2d');
  x.clearRect(0, 0, cv.width, cv.height);
  x.drawImage(canvas, 0, canvas.height - h, w, h, (cv.width - w) / 2, (cv.height - h) / 2, w, h);
  renderer.setScissorTest(false);
  renderer.setViewport(0, 0, canvas.width / pr, canvas.height / pr);
  others.forEach(([o, v]) => (o.visible = v));
  body.clothMats.forEach((m, i) => ([m.opacity, m.depthWrite] = fade[i])); body.clothes.visible = state.clothFade > 0.005;
  for (const [m, op, l, dw] of keep) { m.opacity = op; m.userData.lens.value = l; m.depthWrite = dw; }
  for (const q2 of structures.values()) applyMaterials(q2);
  renderer.shadowMap.needsUpdate = true;
  renderer.render(scene, camera);
}
// «Фото»: сцена на красивом фоне с подписью → файл PNG
function photo() {
  const cv = document.createElement('canvas'), k = canvas.width / canvas.clientWidth, W = cv.width = canvas.width, H = cv.height = canvas.height, x = cv.getContext('2d');
  renderer.render(scene, camera);
  const g = x.createRadialGradient(W / 2, H * 0.42, 0, W / 2, H * 0.42, Math.max(W, H) * 0.62);
  g.addColorStop(0, '#46536a'); g.addColorStop(0.5, '#222936'); g.addColorStop(1, '#0d1016');
  x.fillStyle = g; x.fillRect(0, 0, W, H); x.drawImage(canvas, 0, 0);
  if (state.lens) { x.strokeStyle = '#8fdcff'; x.lineWidth = 3 * k; x.beginPath(); x.arc(lensAt.x * k, lensAt.y * k, lensAt.r * k, 0, 7); x.stroke(); }
  const title = zoo.active ? zoo.name : tour.active ? tour.trip.name : game.active ? game.name : lab.active && lab.scenario ? lab.scenario.name : state.selected ? DATA[state.selected].name : `${ager.fem ? (ager.age < 18 ? 'Девочка, ' : 'Женщина, ') : ''}${ager.age} ${yearsWord(ager.age)}`;
  x.fillStyle = '#fff'; x.font = `700 ${20 * k}px Inter, sans-serif`; x.fillText(title, 20 * k, H - 38 * k);
  x.fillStyle = '#9fb3c8'; x.font = `500 ${12 * k}px Inter, sans-serif`; x.fillText('Human Body Lab', 20 * k, H - 19 * k);
  cv.toBlob((b) => {
    const name = `human-body-lab-${title.replace(/[^\p{L}\d]+/gu, '-')}.png`, file = new File([b], name, { type: 'image/png' });
    if (onApple && navigator.canShare && navigator.canShare({ files: [file] })) { navigator.share({ files: [file] }).catch(() => {}); return; } // на iPhone: «Сохранить изображение» или отправить
    const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name;
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    toast('Фото сохранено в «Загрузки».');
  });
  stage.classList.remove('flash'); void stage.offsetWidth; stage.classList.add('flash');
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
  if (w !== sizeWas[0] || h !== sizeWas[1]) { sizeWas = [w, h]; renderer.setSize(w, h, false); } // смена размера холста ждёт видеокарту — без нужды не трогаем
  wake();
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  if (apart && apart.on) apart.refit();
  if (lab && introOn()) introCam(); else if (game && game.active && game.mode !== 'found') game.home(0.01);
}
window.addEventListener('resize', onResize);
{ const ro = new ResizeObserver(onResize); ro.observe(stage); ro.observe($('#ageBar')); }

// ---------------- интерфейс ----------------
function countBySystem(id) { return [...structures.values()].filter((s) => has(s) && s.systems.includes(id)).length; }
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
    if (!state.life) { body.anim.heart.scale.setScalar(1); body.anim.lungs.forEach((g) => g.scale.setScalar(1)); body.anim.diaphragm.position.y = body.anim.diaphragmY + (body.anim.diaphragm.userData.lift || 0); }
  };
  $('#optRotate').onchange = (e) => (controls.autoRotate = e.target.checked);
  document.querySelectorAll('[data-cam]').forEach((b) => (b.onclick = () => camView(b.dataset.cam)));
  $('#resetView').onclick = resetView;
  for (const [sys, name] of LENS) {
    const b = document.createElement('button');
    b.dataset.sys = sys; b.innerHTML = `<span class="dot" style="background:${SYS[sys].color}"></span>${name}`;
    b.onclick = () => setLens(sys);
    $('#lensKinds').appendChild(b);
  }
  $('#lensBtn').onclick = () => setLens(state.lens ? null : 'skeleton');
  $('#photoBtn').onclick = photo;
  $('#showHidden').onclick = () => { state.hidden.clear(); refresh(); };

  // дерево структур
  const tree = $('#tree');
  $('#structCount').textContent = `(${[...structures.values()].filter(has).length})`;
  for (const sys of SYSTEMS) {
    const list = [...structures.values()].filter((s) => s.systems[0] === sys.id);
    if (!list.length) continue;
    const d = document.createElement('details');
    d.innerHTML = `<summary><span class="dot" style="background:${sys.color}"></span>${sys.name}<small data-sys="${sys.id}">${list.filter(has).length}</small></summary><ul></ul>`;
    const ul = d.querySelector('ul');
    for (const s of list) {
      const li = document.createElement('li');
      li.textContent = s.data.name;
      li.dataset.id = s.id; if (s.data.sex) li.classList.add('only-f');
      li.tabIndex = 0; li.setAttribute('role', 'button');
      li.onclick = () => { select(s.id); closeLeftOnMobile(); };
      li.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); li.click(); } };
      ul.appendChild(li);
    }
    tree.appendChild(d);
  }

  buildLabels();
  setupSearch();
  $('#sexBtn').onclick = () => setSex(!ager.fem);
  document.querySelectorAll('[data-try]').forEach((b) => (b.onclick = () => select(b.dataset.try)));
  $('#sexInfo').innerHTML = `<h4>Чем отличается женский организм</h4>${WOMAN_FACTS.map(([k, t]) => `<p><b>${k}.</b> ${t}</p>`).join('')}<button class="btn wide" data-uterus>Показать матку и яичники</button><p class="note">${WOMAN_NOTE}</p>`;
  $('#sexInfo [data-uterus]').onclick = () => { select('uterus', null, { fly: false }); setIsolate('uterus'); };
  refresh();
}
function updateLayerUI() {
  document.querySelectorAll('.layer').forEach((b) => { const on = !!state.layers[b.dataset.id]; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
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
        const any = has(it.s) && it.keys.some((k) => k.includes(q));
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

// форма взята из BodyParts3D (см. THIRD_PARTY.md), остальное построено кодом
const REAL = new Set(['heart', 'brain', 'lungR', 'lungL', 'diaphragm', 'liver', 'gallbladder', 'stomach', 'smallIntestine', 'largeIntestine', 'pancreas', 'spleen', 'kidneyR', 'kidneyL', 'adrenals', 'ureters', 'bladder']);
// ---------------- информационная панель ----------------
function renderInfo() {
  if (ager) renderStats();
  const box = $('#infoBody'), empty = $('#infoEmpty'), panel = $('#info');
  if (!state.selected) { state.portraitOf = null; box.hidden = true; empty.hidden = false; panel.classList.remove('open'); return; }
  const s = structures.get(state.selected), d = s.data;
  const sec = (key, cls = '') => {
    const v = d[key];
    if (!v || (Array.isArray(v) && !v.length)) return '';
    const body = Array.isArray(v) ? `<ul>${v.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : `<p>${esc(v)}</p>`;
    return `<div class="info-sec ${cls}"><h5>${FIELD_LABELS[key]}</h5>${body}</div>`;
  };
  const pic = state.portraitOf !== s.id;
  const related = (d.related || []).filter((r) => structures.has(r) && has(structures.get(r)));
  const old = pic ? null : $('#infoPic');
  box.innerHTML = `
    <div class="info-pic" style="--c:${SYS[s.systems[0]].color}"><canvas id="infoPic" width="640" height="380" role="img" aria-label="${esc(d.name)}: отдельное изображение"></canvas></div>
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
      <button class="btn share" id="actShare">Поделиться ссылкой</button>
    </div>
    ${sec('location')}${sec('anatomy')}${sec('functions')}${sec('how')}${sec('interactions')}
    ${related.length ? `<div class="info-sec"><h5>Связанные структуры</h5><div class="related">${related.map((r) => `<button class="chip" data-rel="${r}">${esc(DATA[r].name)}</button>`).join('')}</div></div>` : ''}
    ${sec('facts', 'fact')}${sec('size')}${sec('failure')}
    ${REAL.has(s.id) ? '<p class="disclaimer">Форма этого органа взята из открытой анатомической модели BodyParts3D, © The Database Center for Life Science, CC BY‑SA 2.1 JP, с изменениями. Цвета условные.</p>' : ''}
    <p class="disclaimer">Образовательная информация. Органы сделаны по открытой анатомической модели, остальное упрощено. Размеры и цвета примерные. Не является медицинской консультацией.</p>`;
  box.hidden = false; empty.hidden = true; panel.classList.add('open');
  if (old) $('#infoPic').replaceWith(old); else { portrait(s, $('#infoPic')); state.portraitOf = s.id; }
  box.scrollTop = 0; panel.scrollTop = 0;
  $('#infoClose').onclick = () => select(null);
  $('#actShare').onclick = () => share(s.id, d.name);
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
  if (tour && tour.active) { tour.exit(); resetView(); }
  if (apart && apart.on) { apart.close(true); resetView(); }
  if (name === 'zoo' && !(zoo && (settings.dev || zoo.kind !== 'cat'))) return; // кошка — только в секретном режиме
  if (name === 'game' && !game) return;
  if (state.lens) setLens(null);
  const viewId = ['lab', 'zoo', 'game'].includes(name) ? 'atlas' : name, tab = name === 'zoo' && !settings.dev ? 'game' : name;
  document.querySelectorAll('.tab').forEach((b) => { const on = b.dataset.view === tab; b.classList.toggle('active', on); b.setAttribute('aria-selected', on); });
  document.querySelectorAll('.view').forEach((v) => v.classList.toggle('active', v.id === viewId));
  if (lab) {
    if (zoo.active && name !== 'zoo') { zoo.exit(); resetView(); }
    if (game.active && name !== 'game') { game.exit(); resetView(); }
    if (name === 'lab') { select(null); state.isolate = null; closeLeftOnMobile(); lab.enter(); }
    else if (lab.active) lab.exit();
    if (name === 'zoo') { select(null); state.isolate = null; closeLeftOnMobile(); zoo.enter(); }
    if (name === 'game') { select(null); state.isolate = null; closeLeftOnMobile(); game.enter(); }
  }
  wake();
  if (viewId === 'atlas') requestAnimationFrame(onResize);
}
// включить набор слоёв (как «быстрые режимы»)
function applyLayers(on, skin = 1, muscle = 1) {
  state.isolate = null;
  SYSTEMS.forEach((s) => (state.layers[s.id] = on.includes(s.id)));
  setSkinOpacity(skin); setMuscleOpacity(muscle);
  refresh();
}
// мужская или женская модель
function setSex(fem) {
  if (!ager || ager.fem === fem) return;
  if (!fem) { for (const k of ['isolate', 'selected']) if (state[k] && !has2(state[k])) { state.isolate = null; select(null); } }
  lab.refit(fem ? 'f' : 'm', () => { body.hold(() => ager.set(ager.age, { now: true, sex: fem ? 'f' : 'm' })); poser.setFem(fem); });
  body.clothMats[0].color.set(fem ? '#a8566f' : '#3f6e8c');
  document.body.classList.toggle('fem', fem);
  const b = $('#sexBtn'); b.querySelector('span').textContent = fem ? 'Женщина' : 'Мужчина'; b.setAttribute('aria-pressed', fem); b.classList.toggle('on', fem);
  $('#sexInfo').hidden = !fem;
  $('#ageRange').setAttribute('aria-label', fem ? 'Возраст женщины' : 'Возраст человека');
  document.querySelectorAll('.layer').forEach((q) => (q.querySelector('.count').textContent = countBySystem(q.dataset.id)));
  document.querySelectorAll('.tree small[data-sys]').forEach((q) => (q.textContent = [...structures.values()].filter((s) => has(s) && s.systems[0] === q.dataset.sys).length));
  $('#structCount').textContent = `(${[...structures.values()].filter(has).length})`;
  state.portraitOf = null;
  setAge(ager.age, { now: true }); refresh(); renderInfo();
  applyVisibilityImmediate(); wake(2000);
}
const has2 = (id) => !structures.get(id).data.sex;
// режим разработчика: новые танцы и болезни в лаборатории, женская модель и вкладка с животными
function onDev(on) {
  $('#zooTab').hidden = !on; $('#sexBtn').hidden = !on;
  if (!on) setSex(false);
  document.body.classList.toggle('dev', on);
  if (!on && zoo.active) switchView('atlas');
  if (!on) { zoo.floor(false); zoo.talk(false); zoo.choose('dog'); }
  lab.setDev(on);
}
document.querySelectorAll('.tab').forEach((b) => (b.onclick = () => switchView(b.dataset.view)));
$('#toggleLeft').onclick = () => $('#left').classList.toggle('open');
function closeLeftOnMobile() { $('#left').classList.remove('open'); }

window.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT' || introOn()) return;
  if (!$('#atlas').classList.contains('active') || (lab && lab.active) || zoo.active || game.active || tour.active || document.querySelector('dialog[open]')) return;
  if (e.key === 'Escape') { if (apart.on && !state.isolate && !state.selected) apart.close(); else if (state.isolate) setIsolate(null); else select(null); }
  else if (e.key === 'r' || e.key === 'к') resetView();
  else if ((e.key === 'f' || e.key === 'а') && state.selected) focusOn(structures.get(state.selected));
});

initQuiz($('#quiz'), {
  onShowOnModel: (id) => { switchView('atlas'); setTimeout(() => select(id), 50); },
  onAnswer: (ok) => (ok ? chime('treat') : tsk(1)),
  best: () => diary.quiz,
  picture: (id, cv) => { if (structures) portrait(structures.get(id), cv); },
  onResult: (pct) => { if (pct > diary.quiz) { diary.quiz = pct; saveDiary(); } if (pct >= 75) chime('done'); },
  onPlay: () => switchView('game'),
});

// для отладки и автоматической проверки
window.HB = { get tour() { return tour; }, get apart() { return apart; }, numbers, start, hello, get game() { return game; }, isolate: setIsolate, perf, limiter, settings, scene, get zoo() { return zoo; }, get extras() { return extras; }, setLens, photo, renderer, state, select, setLayer, switchView, get lab() { return lab; }, setAge, setSex, get ager() { return ager; }, get structures() { return structures; }, camera, controls, pick };
