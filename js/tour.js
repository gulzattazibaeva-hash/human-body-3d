// =============================================================
//  tour.js — «Путешествия»: короткое кино внутри тела.
//  Светящаяся точка летит по настоящему пути (капля крови, вдох,
//  бутерброд, сигнал боли), камера летит за ней, внизу — рассказ.
// =============================================================
import * as THREE from 'three';
import { chime, thump } from './sound.js';

const RED = '#ff5a5a', BLUE = '#7f9dff', AIR = '#9fe3ff', CO2 = '#c3c9d6', FOOD = '#ffb84d', SUGAR = '#fff0a8', PAIN = '#ff7a3c', SPARK = '#ffe45c';

// Шаг: p — точки пути (метры, взрослая модель), t — сколько секунд лететь, ids — что подсветить, on — слои,
// cam — [расстояние, поворот вокруг тела в градусах, наклон], wait — кружить на месте в органе
export const TRIPS = [
  { id: 'blood', name: 'Капля крови', sub: 'От сердца до пальцев ног и обратно', c: '#e0525c', icon: 'M12 3c3.5 4.6 6 7.8 6 11a6 6 0 0 1-12 0c0-3.2 2.5-6.4 6-11z', sound: 'beat',
    end: ['Круг замкнулся', 'Настоящая капля крови делает такой круг примерно за минуту. Пока вы смотрели это кино, ваша кровь успела обежать всё тело.'], steps: [
    { ids: ['heart'], on: ['organs'], c: RED, p: [[0.03, 1.2, 0.06], [0.022, 1.215, 0.045], [0.006, 1.25, 0.028]], t: 5, cam: [0.42, 22, 8], title: 'Старт: сердце', text: 'Левый желудочек сжимается и выталкивает кровь наружу. Так он делает около 100 000 раз в день.' },
    { ids: ['aorta'], on: ['organs', 'circulatory'], c: RED, p: [[0.005, 1.288, 0.028], [0.007, 1.315, 0.016], [0.015, 1.31, -0.015], [0.02, 1.28, -0.045]], t: 5, cam: [0.5, 38, 14], title: 'Аорта', text: 'Это самая толстая артерия, шириной примерно с большой палец. Кровь здесь несётся быстрее всего, до метра в секунду.' },
    { ids: ['legArteries', 'aorta'], on: ['circulatory', 'skeleton'], c: RED, p: [[0.015, 1.2, -0.05], [0.01, 1.1, -0.035], [0.005, 1.0, -0.02], [0, 0.94, -0.02], [0.03, 0.91, -0.01], [0.06, 0.87, 0.01], [0.085, 0.82, 0.03], [0.085, 0.7, 0.025], [0.08, 0.58, 0], [0.085, 0.5, -0.03], [0.09, 0.4, -0.012], [0.09, 0.25, -0.002], [0.085, 0.1, 0.01]], t: 8, cam: [1.05, 30, 4], title: 'Вниз по ноге', text: 'Артерия ветвится, как дерево. Стенки у неё упругие: они растягиваются от каждого толчка сердца. Этот толчок и есть пульс.' },
    { ids: ['legArteries'], on: ['circulatory', 'skeleton'], c: RED, to: BLUE, p: [[0.086, 0.05, 0.05], [0.09, 0.03, 0.09], [0.08, 0.028, 0.1], [0.075, 0.035, 0.08], [0.078, 0.045, 0.058]], t: 7, cam: [0.42, 35, 18], title: 'Капилляры в пальцах ног', text: 'Здесь сосуды в десять раз тоньше волоса. Клетки крови протискиваются по одной, отдают кислород и забирают углекислый газ. Мы рисуем такую кровь синей, но на самом деле она тёмно‑красная.' },
    { ids: ['legVeins', 'ivc'], on: ['circulatory', 'muscles'], c: BLUE, p: [[0.08, 0.1, 0.004], [0.082, 0.25, -0.01], [0.08, 0.4, -0.02], [0.078, 0.5, -0.036], [0.072, 0.58, -0.006], [0.076, 0.7, 0.018], [0.074, 0.82, 0.024], [0.05, 0.87, 0.004], [0.024, 0.91, -0.014], [-0.012, 0.94, -0.012], [-0.018, 1.0, -0.018], [-0.022, 1.1, -0.014], [-0.019, 1.165, 0.014]], t: 9, cam: [1.05, -24, 4], title: 'Наверх по вене', text: 'Теперь надо подняться на метр вверх. Помогают мышцы ног: при ходьбе они сжимают вены, а клапаны внутри не дают крови стечь обратно.' },
    { ids: ['pulmonaryArtery', 'heart'], on: ['organs', 'circulatory'], c: BLUE, p: [[-0.018, 1.2, 0.022], [0.0, 1.215, 0.05], [0.022, 1.262, 0.055], [0.02, 1.29, 0.05], [0.031, 1.29, 0.018], [0.05, 1.272, -0.002], [0.075, 1.255, -0.01]], t: 7, cam: [0.5, 14, 10], title: 'Снова сердце, но справа', text: 'Правая половина сердца отправляет кровь не ко всему телу, а только в лёгкие. Поэтому сердце похоже на два насоса, которые работают рядом.' },
    { ids: ['lungL', 'capillaries'], on: ['organs', 'circulatory'], c: BLUE, to: RED, p: [[0.095, 1.24, -0.01], [0.105, 1.21, 0.01], [0.09, 1.19, 0.015], [0.08, 1.21, 0], [0.075, 1.23, -0.015]], t: 6, cam: [0.5, 30, 6], title: 'Лёгкие', text: 'Меньше чем за секунду кровь отдаёт углекислый газ и набирает свежий кислород. Она снова становится ярко‑красной.' },
    { ids: ['heart', 'pulmonaryVeins'], on: ['organs', 'circulatory'], c: RED, p: [[0.045, 1.237, -0.008], [0.014, 1.248, -0.004], [0.018, 1.23, 0.025], [0.03, 1.2, 0.05]], t: 5, cam: [0.46, 18, 8], title: 'Финиш', text: 'По лёгочным венам кровь возвращается в левую половину сердца. Удар, и всё начинается сначала.' },
  ] },
  { id: 'breath', name: 'Один вдох', sub: 'Куда девается воздух', c: '#5aa9d6', icon: 'M3 9h11a3 3 0 1 0-3-3M3 13h15a3 3 0 1 1-3 3M3 17h8',
    end: ['Выдох', 'За время этого кино вы сами вдохнули больше десяти раз и ни разу об этом не подумали. Дыханием управляет ствол мозга, даже когда вы спите.'], steps: [
    { ids: ['skull'], on: ['skeleton', 'respiratory'], skin: 0.35, c: AIR, p: [[0, 1.6, 0.3], [0, 1.622, 0.17], [0, 1.622, 0.1], [0, 1.6, 0.045]], t: 6, cam: [0.62, 48, 4], title: 'Нос', text: 'Воздух влетает в нос. Здесь он согревается, увлажняется и оставляет пыль на волосках и слизи. Поэтому дышать носом полезнее, чем ртом.' },
    { ids: ['trachea'], on: ['respiratory', 'skeleton'], c: AIR, p: [[0, 1.565, 0.026], [0, 1.535, 0.022]], t: 4, cam: [0.42, 34, 6], title: 'Гортань', text: 'Здесь живёт голос: на выдохе воздух заставляет дрожать голосовые связки. А когда вы глотаете, вход сюда закрывает маленькая крышка, надгортанник.' },
    { ids: ['trachea'], on: ['respiratory', 'organs'], c: AIR, p: [[0, 1.46, 0.02], [0, 1.37, 0.01], [0, 1.295, -0.002]], t: 6, cam: [0.55, 20, 6], title: 'Трахея', text: 'Это трубка с хрящевыми полукольцами, чтобы она не сжималась. Крошечные реснички внутри всё время метут слизь с пылью вверх.' },
    { ids: ['bronchi'], on: ['respiratory'], c: AIR, p: [[0.03, 1.265, -0.008], [0.06, 1.24, -0.012], [0.085, 1.2, -0.005]], t: 5, cam: [0.5, 10, 4], title: 'Бронхи', text: 'Трубка делится на две, потом ещё и ещё, больше двадцати раз подряд. Получается дерево, которое растёт вниз головой.' },
    { ids: ['lungL', 'bronchi'], on: ['organs', 'respiratory'], c: AIR, to: CO2, p: [[0.1, 1.17, 0.01], [0.11, 1.15, 0], [0.095, 1.145, -0.015], [0.085, 1.165, -0.01]], t: 7, cam: [0.46, 26, 0], title: 'Альвеолы', text: 'На концах веточек сидят сотни миллионов пузырьков. Если их расправить, они закроют половину волейбольной площадки. Здесь кислород уходит в кровь, а обратно приходит углекислый газ.' },
    { ids: ['diaphragm'], on: ['respiratory', 'organs'], c: CO2, p: [[0.08, 1.18, -0.005], [0.07, 1.2, -0.01]], t: 5, cam: [0.75, 0, -8], title: 'Кто всё это двигает?', text: 'Диафрагма. Когда эта мышца опускается, лёгкие расширяются и воздух сам втягивается внутрь. Когда она поднимается, получается выдох.' },
    { ids: ['trachea', 'bronchi'], on: ['respiratory', 'skeleton'], skin: 0.35, c: CO2, p: [[0.05, 1.245, -0.01], [0.02, 1.275, -0.006], [0, 1.31, 0], [0, 1.4, 0.013], [0, 1.52, 0.022], [0, 1.59, 0.04], [0, 1.618, 0.1], [0, 1.6, 0.3]], t: 7, cam: [0.8, 40, 2], title: 'Наружу', text: 'Вдыхаем мы воздух, где 21% кислорода, а выдыхаем около 16%. Значит, кислорода в выдохе ещё много. Поэтому искусственное дыхание и помогает.' },
  ] },
  { id: 'food', name: 'Путь бутерброда', sub: 'Как еда становится прыжком', c: '#e6a15a', icon: 'M4 11c0-4 4-6 8-6s8 2 8 6v1H4zM4 15h16M5 18h14a1 1 0 0 0 1-1v-2H4v2a1 1 0 0 0 1 1z',
    end: ['Бутерброд стал прыжком', 'Весь путь занимает от одного до трёх дней. Но сахар из хлеба попадает в кровь уже через полчаса.'], steps: [
    { ids: ['skull'], on: ['skeleton', 'digestive'], skin: 0.35, c: FOOD, p: [[0, 1.582, 0.2], [0, 1.585, 0.09], [0, 1.58, 0.05], [0, 1.555, 0.02]], t: 6, cam: [0.6, 46, 4], title: 'Рот', text: 'Зубы размалывают хлеб, а слюна уже начинает его переваривать. Подержите кусочек хлеба во рту подольше, и он станет сладким.' },
    { ids: ['esophagus'], on: ['digestive', 'skeleton'], c: FOOD, p: [[0, 1.53, 0.008], [0, 1.45, -0.002], [0.003, 1.35, -0.02], [0.008, 1.25, -0.035], [0.008, 1.2, -0.022], [0.004, 1.166, -0.004]], t: 7, cam: [0.72, 36, 4], title: 'Пищевод', text: 'Еда не падает вниз, её проталкивают мышцы. Поэтому глотать можно даже вниз головой. Дорога занимает меньше десяти секунд.' },
    { ids: ['stomach'], on: ['organs', 'digestive'], c: FOOD, p: [[0.023, 1.165, -0.002], [0.06, 1.15, 0.011], [0.075, 1.128, 0.031], [0.055, 1.1, 0.045], [0.03, 1.08, 0.053], [-0.01, 1.07, 0.048]], t: 7, cam: [0.5, 12, 6], title: 'Желудок', text: 'Здесь кислота, которая убивает почти всех микробов. Желудок мнёт еду от двух до четырёх часов, пока не получится кашица. От кислоты его защищает слой слизи.' },
    { ids: ['pancreas', 'gallbladder', 'smallIntestine'], on: ['organs', 'digestive'], c: FOOD, p: 'duo', t: 6, cam: [0.45, -14, 6], title: 'Двенадцатиперстная кишка', text: 'Название честное: её длина примерно двенадцать пальцев, если приложить их рядом. Сюда приходит желчь, чтобы растворить жир, и сок поджелудочной железы.' },
    { ids: ['smallIntestine'], on: ['organs', 'digestive'], c: FOOD, to: SUGAR, p: [[0.047, 1.045, 0.03], [-0.02, 1.02, 0.045], [0.05, 1.0, 0.045], [0.05, 0.975, 0.045], [-0.045, 0.955, 0.04], [0.04, 0.925, 0.035], [-0.05, 0.9, 0.03]], t: 8, cam: [0.5, 8, 0], title: 'Тонкая кишка', text: 'Она в несколько раз длиннее человека. Крошечные ворсинки забирают в кровь почти всё полезное. То, что не пригодилось, уходит в толстую кишку и потом наружу.' },
    { ids: ['liver'], on: ['organs', 'circulatory'], c: SUGAR, p: [[0.0, 0.98, 0.03], [-0.01, 1.05, 0.015], [-0.03, 1.1, 0.015], [-0.06, 1.14, 0.015]], t: 6, cam: [0.55, -20, 6], title: 'Печень', text: 'Из бутерброда получился сахар глюкоза. Кровь несёт его в печень. Она проверяет всё, что вы съели, обезвреживает вредное и делает запас сахара.' },
    { ids: ['quadriceps'], on: ['muscles', 'circulatory'], muscle: 0.55, c: SUGAR, p: [[-0.02, 1.1, -0.01], [-0.005, 1.0, -0.02], [-0.03, 0.91, -0.01], [-0.085, 0.82, 0.03], [-0.095, 0.72, 0.045], [-0.095, 0.66, 0.045]], t: 7, cam: [0.85, -18, 4], title: 'Мышца', text: 'Глюкоза приехала в мышцу бедра и стала топливом. Ещё один прыжок, и бутерброд израсходован.' },
  ] },
  { id: 'signal', name: 'Ой, горячо!', sub: 'Полсекунды внутри нерва', c: '#f0c33c', icon: 'M13 2L5 14h6l-1 8 8-12h-6z',
    end: ['И всё это за полсекунды', 'А если ожог случился по‑настоящему, подержите это место под прохладной водой 20 минут. Лёд и масло не подходят. Если ожог большой или с пузырями, нужен врач.'], steps: [
    { ids: ['handBones'], on: ['skeleton', 'nervous'], c: PAIN, p: [[0.278, 0.745, 0.03], [0.28, 0.765, 0.022], [0.279, 0.785, 0.018]], t: 5, cam: [0.42, 62, 4], title: 'Палец на горячей кружке', text: 'В коже спрятаны датчики температуры. От 43 градусов они поднимают тревогу: ещё немного, и будет ожог.' },
    { ids: ['armNerves'], on: ['skeleton', 'nervous'], c: SPARK, p: [[0.276, 0.86, 0.014], [0.255, 0.98, 0.01], [0.226, 1.11, 0], [0.205, 1.25, 0], [0.18, 1.34, -0.006], [0.12, 1.39, -0.01], [0.06, 1.42, -0.03]], t: 6, cam: [0.75, 24, 6], title: 'Вверх по нерву', text: 'Сигнал бежит по руке. Быстрая боль летит со скоростью до 30 метров в секунду, это быстрее любого бегуна.' },
    { ids: ['spinalCord'], on: ['skeleton', 'nervous'], c: SPARK, p: [[0.02, 1.43, -0.045], [0.004, 1.43, -0.05]], t: 4, cam: [0.42, 140, 10], title: 'Спинной мозг решает сам', text: 'Ждать ответа от головы долго. Поэтому приказ «убери руку!» отдаёт спинной мозг. Это называется рефлекс.' },
    { ids: ['biceps'], on: ['muscles', 'nervous'], muscle: 0.6, c: SPARK, p: [[0.06, 1.42, -0.03], [0.12, 1.39, -0.01], [0.18, 1.34, 0], [0.2, 1.28, 0.01], [0.212, 1.23, 0.018]], t: 5, cam: [0.6, 26, 4], title: 'Бицепс сжимается', text: 'Приказ мышце летит ещё быстрее, со скоростью гоночной машины. Рука сгибается и отдёргивается от кружки.' },
    { ids: ['brain'], on: ['organs', 'nervous'], c: PAIN, p: [[0.1, 1.4, -0.02], [0.02, 1.43, -0.045], [0, 1.5, -0.04], [0, 1.575, -0.042], [0, 1.62, -0.025], [0.02, 1.68, -0.01]], t: 6, cam: [0.6, 34, 6], title: 'И только теперь «Ой!»', text: 'Сигнал добрался до головного мозга, и вы наконец почувствовали боль. Рука к этому времени уже в безопасности.' },
    { ids: ['adrenals', 'heart'], on: ['organs'], c: PAIN, hr: 112, p: [[0, 1.6, -0.03], [0.004, 1.43, -0.05], [0.01, 1.2, -0.05], [0.035, 1.105, -0.032]], t: 6, cam: [0.7, 160, 6], title: 'Сердце стучит чаще', text: 'Над почками сидят надпочечники. Они выпускают адреналин, и сердце ускоряется. Тело готово бежать, даже если испугала его просто кружка.' },
  ] },
];
const DUO = [[-0.01, 1.07, 0.048], [-0.028, 1.084, 0.03], [-0.035, 1.087, 0.019], [-0.049, 1.064, 0.018], [-0.045, 1.027, 0.022], [-0.024, 1.02, 0.033], [0.009, 1.032, 0.034], [0.03, 1.05, 0.025]];
const TAIL = 46;

function dot() { // мягкое светящееся пятно; обычное смешивание, потому что холст прозрачный
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.28, 'rgba(255,255,255,.85)'); g.addColorStop(0.5, 'rgba(255,255,255,.28)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

export function initTour(K) {
  const { scene, camera, controls, stage, atlas, esc, structures, state, wake, applyLayers, setHighlight, setAge, setSex, getSex, openAtlas, share, switchView } = K;
  const tour = { active: false, trip: null, step: 0, paused: false, done: false };
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const el = document.createElement('section');
  el.className = 'tour'; el.hidden = true; el.setAttribute('aria-label', 'Путешествие по телу');
  stage.append(el);

  let glow = null, core = null, curve = null, clock = 0, need = 0, snap = null, lit = [], free = 0, beat = 0;
  const at = new THREE.Vector3(), look = new THREE.Vector3(), want = new THREE.Vector3(), pos = new THREE.Vector3(), col = new THREE.Color(), c2 = new THREE.Color(), WHITE = new THREE.Color('#fff');
  const trail = Array.from({ length: TAIL }, () => new THREE.Vector3());

  function build() {
    const map = dot(), mk = (n, order) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
      g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 4), 4));
      const m = new THREE.Points(g, new THREE.PointsMaterial({ map, size: 0.03, vertexColors: true, transparent: true, depthWrite: false, depthTest: false, toneMapped: false }));
      m.frustumCulled = false; m.renderOrder = order; scene.add(m); return m;
    };
    glow = mk(TAIL, 30); core = mk(2, 31);
  }
  const cur = () => tour.trip.steps[tour.step];
  const pts = (s) => (s.p === 'duo' ? DUO : s.p).map((a) => new THREE.Vector3(...a));
  // путь шага начинается там, где закончился прошлый: точка не прыгает
  function path(i) {
    const s = tour.trip.steps[i], list = pts(s);
    if (i) list.unshift(pts(tour.trip.steps[i - 1]).pop());
    return new THREE.CatmullRomCurve3(list, false, 'centripetal');
  }

  function go(i, { snapCam = false } = {}) {
    tour.step = i; tour.done = false; clock = 0; free = 0;
    const s = cur();
    curve = path(i); curve.getLength();
    need = Math.max(s.t + 1.4, 2 + s.text.length * 0.052 + s.title.length * 0.05);
    lit.forEach((id) => setHighlight(structures.get(id), 0));
    lit = s.ids; state.peekOn = s.ids[0]; state.labelFilter = new Set(); // название уже есть в подписи
    applyLayers(['skin', ...s.on], s.skin || 0.1, s.muscle || 0.16);
    state.hr = s.hr || 72;
    curve.getPointAt(0, at); if (snapCam || !i) trail.forEach((v) => v.copy(at));
    if (snapCam) place(1);
    if (i) chime('treat');
    render(); wake(1500);
  }
  function finish() {
    tour.done = true; tour.paused = true; chime('done'); render();
    const b = el.querySelector('[data-again]'); if (b) b.focus({ preventScroll: true });
  }
  const next = () => { if (tour.done) return; if (tour.step + 1 < tour.trip.steps.length) go(tour.step + 1); else finish(); };
  const prev = () => { if (tour.done) { tour.paused = false; go(tour.trip.steps.length - 1); } else go(clock > 3 || !tour.step ? tour.step : tour.step - 1); };
  const pause = (v = !tour.paused) => { if (tour.done) return; tour.paused = v; const b = el.querySelector('[data-pause]'); b.innerHTML = v ? PLAY : STOP; b.setAttribute('aria-label', v ? 'Продолжить' : 'Пауза'); wake(); };

  const I = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
  const STOP = I('M8 5v14M16 5v14'), PLAY = I('M7 5l12 7-12 7z');
  function render() {
    const T = tour.trip, s = cur(), other = TRIPS[(TRIPS.indexOf(T) + 1) % TRIPS.length];
    el.style.setProperty('--c', T.c);
    el.innerHTML = `<div class="tour-bars" aria-hidden="true">${T.steps.map((q, i) => `<i><b style="transform:scaleX(${i < tour.step || tour.done ? 1 : 0})"></b></i>`).join('')}</div>
      <div class="tour-head"><span>${esc(T.name)}</span><button class="tool" data-exit aria-label="Закончить путешествие">✕</button></div>
      <div class="tour-card" aria-live="polite">${tour.done ? `<h2>${esc(T.end[0])}</h2><p>${esc(T.end[1])}</p>
        <div class="tour-end"><button class="btn accent" data-again="${other.id}">Дальше: ${esc(other.name)}</button><button class="btn" data-share>Поделиться</button><button class="btn" data-re>Посмотреть ещё раз</button><button class="btn" data-quiz>Проверить себя</button></div>`
    : `<h2>${esc(s.title)}</h2><p>${esc(s.text)}</p>
        <div class="tour-ctl"><button class="tool" data-prev aria-label="Назад">${I('M15 5l-7 7 7 7')}</button><button class="tool" data-pause aria-label="${tour.paused ? 'Продолжить' : 'Пауза'}">${tour.paused ? PLAY : STOP}</button><button class="tool" data-next aria-label="Вперёд">${I('M9 5l7 7-7 7')}</button><button class="tour-more" data-more>Подробнее</button></div>`}</div>`;
    const on = (q, fn) => { const b = el.querySelector(q); if (b) b.onclick = fn; };
    on('[data-exit]', () => switchView('atlas')); on('[data-prev]', prev); on('[data-next]', next); on('[data-pause]', () => pause());
    on('[data-again]', () => start(other.id)); on('[data-re]', () => start(T.id)); on('[data-share]', () => share(`tour-${T.id}`, T.name)); on('[data-quiz]', () => switchView('quiz'));
    on('[data-more]', () => openAtlas(s.ids[0]));
  }

  // k — насколько быстро догонять (1 — сразу)
  function place(k) {
    const s = cur(), [d0, az, tilt] = s.cam, H = stage.clientHeight, W = stage.clientWidth;
    const card = el.querySelector('.tour-card'), low = card ? Math.min(0.5, (H - (card.offsetTop || H)) / H) : 0;
    const d = d0 * (W < H ? 1.3 : 1.12), drift = calm.matches ? 0 : Math.sin(clock * 0.22) * 9;
    const a = THREE.MathUtils.degToRad(az + drift), e = THREE.MathUtils.degToRad(tilt);
    // смотрим и на точку, и на сам орган, а кадр держим выше подписи
    structures.get(s.ids[0]).box.getCenter(want); want.lerp(at, 0.72);
    want.y -= low / 2 * 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * d;
    look.lerp(want, k);
    pos.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)).multiplyScalar(d).add(want);
    if (k >= 1) { look.copy(want); camera.position.copy(pos); } else {
      // облёт по дуге: камера не проходит сквозь тело
      const from = camera.position.clone().sub(controls.target), to = pos.sub(want), r = THREE.MathUtils.lerp(from.length(), to.length(), k);
      const a0 = Math.atan2(from.x, from.z), a1 = Math.atan2(to.x, to.z), da = Math.atan2(Math.sin(a1 - a0), Math.cos(a1 - a0)), e0 = Math.asin(from.y / from.length()), e1 = Math.asin(to.y / to.length());
      const A = a0 + da * k, E = e0 + (e1 - e0) * k;
      camera.position.set(Math.sin(A) * Math.cos(E), Math.sin(E), Math.cos(A) * Math.cos(E)).multiplyScalar(r).add(look);
    }
    controls.target.copy(look);
  }

  tour.update = (dt, t) => {
    const s = cur();
    if (!tour.paused) clock += dt;
    if (free) free = Math.max(0, free - dt);
    const u = Math.min(1, clock / s.t), e = u < 0.5 ? 2 * u * u : 1 - (2 - 2 * u) ** 2 / 2;
    curve.getPointAt(e, at);
    const rest = u >= 1 ? 0.0035 : 0.001; // на месте точка чуть покачивается, как живая
    at.x += Math.sin(t * 2.3) * rest; at.y += Math.sin(t * 3.1) * rest;
    if (!free) place(1 - Math.exp(-dt * 2.6)); // после поворота рукой камера ждёт, потом догоняет
    // хвост
    for (let i = TAIL - 1; i > 0; i--) trail[i].lerp(trail[i - 1], Math.min(1, dt * 34));
    trail[0].copy(at);
    col.set(s.c); if (s.to) col.lerp(c2.set(s.to), Math.min(1, Math.max(0, (u - 0.35) / 0.4)));
    const d = camera.position.distanceTo(at), P = glow.geometry.attributes.position, C = glow.geometry.attributes.color;
    trail.forEach((v, i) => { P.setXYZ(i, v.x, v.y, v.z); C.setXYZW(i, col.r, col.g, col.b, 0.6 * (1 - i / TAIL) ** 1.4); });
    P.needsUpdate = C.needsUpdate = true; glow.material.size = d * 0.07;
    const p = core.geometry.attributes.position, q = core.geometry.attributes.color, pulse = 1 + 0.12 * Math.sin(t * 7);
    p.setXYZ(0, at.x, at.y, at.z); p.setXYZ(1, at.x, at.y, at.z); q.setXYZW(0, col.r, col.g, col.b, 0.95); c2.copy(col).lerp(WHITE, 0.75); q.setXYZW(1, c2.r, c2.g, c2.b, 0.9);
    p.needsUpdate = q.needsUpdate = true; core.material.size = d * 0.13 * pulse;
    for (const id of lit) setHighlight(structures.get(id), 0.07 + 0.05 * Math.sin(t * 3));
    if (tour.trip.sound === 'beat' && !tour.paused && s.ids.includes('heart')) { beat -= dt; if (beat <= 0) { beat = 60 / state.hr; thump(); } } else beat = 0;
    if (!tour.done) {
      const b = el.querySelectorAll('.tour-bars b')[tour.step]; if (b) b.style.transform = `scaleX(${Math.min(1, clock / need)})`;
      if (!tour.paused && clock >= need) next();
    }
  };

  function start(id) {
    tour.trip = TRIPS.find((q) => q.id === id) || TRIPS[0]; tour.paused = false;
    if (!glow) build();
    glow.visible = core.visible = true;
    requestAnimationFrame(() => { if (tour.active) place(1); }); // к этому кадру сцена уже во весь экран
    go(0, { snapCam: true });
  }
  tour.enter = (id) => {
    if (tour.active) { start(id); return; }
    tour.active = true;
    snap = { layers: { ...state.layers }, skin: state.skinOpacity, muscle: state.muscleOpacity, hidden: new Set(state.hidden), age: setAge(null), fem: getSex() };
    setSex(false); setAge(30, { now: true }); state.hidden.clear();
    atlas.classList.add('tour-mode'); el.hidden = false;
    start(id);
  };
  tour.exit = () => {
    if (!tour.active) return;
    tour.active = false; el.hidden = true; el.innerHTML = ''; atlas.classList.remove('tour-mode');
    lit.forEach((id) => setHighlight(structures.get(id), 0)); lit = [];
    state.peekOn = null; state.labelFilter = null; glow.visible = core.visible = false;
    setSex(snap.fem); setAge(snap.age, { now: true }); state.hidden = snap.hidden;
    applyLayers(Object.keys(snap.layers).filter((k) => snap.layers[k]), snap.skin, snap.muscle);
  };
  stage.addEventListener('pointerdown', (e) => { if (tour.active && e.target.id === 'canvas') free = 3.5; });
  stage.addEventListener('wheel', () => { if (tour.active) free = 3.5; }, { passive: true });
  window.addEventListener('keydown', (e) => {
    if (!tour.active || e.target.tagName === 'INPUT' || document.querySelector('dialog[open]')) return;
    if (e.key === 'ArrowRight') next(); else if (e.key === 'ArrowLeft') prev();
    else if (e.key === ' ' && e.target.tagName !== 'BUTTON') { e.preventDefault(); pause(); } else if (e.key === 'Escape') switchView('atlas');
  });
  tour.go = go; tour.next = next; tour.pause = pause;
  return tour;
}

export const tripIcon = (T) => `<i class="trip-ic" style="--c:${T.c}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${T.icon}"/></svg></i>`;
export const tripCards = () => TRIPS.map((T) => `<button class="trip" data-trip="${T.id}">${tripIcon(T)}<span><b>${T.name}</b><small>${T.sub}</small></span></button>`).join('');
// окно выбора путешествия
export function chooseTrip(open) {
  if (document.querySelector('.trips')) return;
  const d = document.createElement('dialog');
  d.className = 'dlg trips'; d.setAttribute('aria-labelledby', 'tripsTitle');
  d.innerHTML = `<header><h2 id="tripsTitle">Путешествия внутри тела</h2><button class="x" data-close aria-label="Закрыть">✕</button></header><p class="note">Короткое кино: камера сама летит по телу, а вы смотрите.</p><div class="trip-list">${tripCards()}</div>`;
  document.body.append(d);
  d.addEventListener('close', () => d.remove());
  d.addEventListener('click', (e) => { const b = e.target.closest('[data-trip]'); if (b) { d.close(); open(b.dataset.trip); } else if (e.target === d || e.target.closest('[data-close]')) d.close(); });
  d.showModal();
}
