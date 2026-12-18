// =============================================================
//  lab.js — «Лаборатория»: учебные сценарии травм и состояний.
//  Показывает схематичную зону воздействия на модели и общие
//  реакции организма (пульс, дыхание, работа систем).
//  Только учебная схема: без натуралистичных изображений,
//  без диагнозов и прогнозов. Значения — примерные, для взрослого.
// =============================================================
import * as THREE from 'three';
import { DISEASES } from './diseases.js';

export const LAB_NORM = { hr: [60, 90], rr: [12, 20] }; // взрослый в покое

// spot: at — точка внутри тела, n — направление «наружу» (луч к коже)
export const SCENARIOS = [
  {
    id: 'bruise', name: 'Ушиб', icon: '◉', color: '#a78bfa', zoneName: 'Голень (передняя поверхность)',
    spots: [{ at: [0.087, 0.33, -0.01], n: [0.12, 0, 1], r: 0.045 }],
    layers: ['skin', 'muscles', 'skeleton', 'nervous'], skin: 0.35, muscle: 0.55,
    focus: ['tibialisAnterior', 'tibia', 'sciatic'],
    cam: { dir: [0.35, 0.15, 1], dist: 1.05 },
    lead: 'Ушиб — закрытое повреждение мягких тканей от удара: кожа остаётся целой, но мелкие сосуды и ткани под ней страдают. Организм сразу запускает защитную реакцию — воспаление, которое помогает восстановлению.',
    chain: [
      { sys: 'Нервная', c: '#f2cf4a', t: 'Болевые рецепторы передают сигнал по нервам в спинной и головной мозг — появляется боль, человек бережёт ногу.' },
      { sys: 'Гормоны', c: '#fb923c', t: 'Выделяется адреналин: пульс и дыхание на время учащаются, затем успокаиваются.' },
      { sys: 'Сосуды', c: '#e53950', t: 'Сосуды в зоне удара расширяются, жидкость выходит в ткани — появляется припухлость и тепло.' },
      { sys: 'Иммунная', c: '#60a5fa', t: 'Клетки иммунитета «убирают» повреждённые ткани; синяк меняет цвет и за 1–2 недели проходит.' },
    ],
    modes: {
      stable: {
        hr: [75, 95], rr: [14, 20],
        hrNote: 'немного чаще — из‑за боли и волнения', rrNote: 'почти обычное',
        signs: ['Боль уменьшается в покое', 'Небольшая припухлость', 'Ногой можно двигать и на неё можно опереться'],
      },
      urgent: {
        hr: [100, 120], rr: [20, 24],
        hrNote: 'заметно чаще нормы', rrNote: 'учащено',
        signs: ['Невозможно опереться на ногу или пошевелить ею', 'Нога изменила форму', 'Сильная боль и отёк быстро нарастают', 'Стопа немеет, бледнеет или становится холодной'],
      },
    },
    help: ['Обеспечить покой повреждённой части тела', 'Приложить холод через ткань на 10–15 минут', 'Придать ноге возвышенное положение', 'Не растирать и не греть место ушиба в первые сутки'],
  },
  {
    id: 'sprain', name: 'Растяжение', icon: '⟲', color: '#fbbf24', zoneName: 'Голеностопный сустав',
    spots: [{ at: [0.082, 0.1, -0.03], n: [1, 0.1, 0.25], r: 0.04 }],
    layers: ['skin', 'skeleton', 'nervous'], skin: 0.3,
    focus: ['tibia', 'fibula', 'footBones'],
    cam: { dir: [1, 0.2, 0.6], dist: 0.85 },
    lead: 'Растяжение — повреждение связок, которые скрепляют кости в суставе. Чаще всего случается при подворачивании стопы. Сустав становится болезненным, и организм «ограничивает» движения, чтобы связка восстановилась.',
    chain: [
      { sys: 'Нервная', c: '#f2cf4a', t: 'Резкий сигнал боли заставляет остановиться и не нагружать сустав — это защитный рефлекс.' },
      { sys: 'Мышцы', c: '#c0392b', t: 'Мышцы вокруг сустава напрягаются, «фиксируя» его.' },
      { sys: 'Сосуды', c: '#e53950', t: 'Вокруг связки развивается отёк — так ткани получают больше питательных веществ для ремонта.' },
      { sys: 'Восстановление', c: '#4ade80', t: 'Связка восстанавливается от нескольких дней до нескольких недель.' },
    ],
    modes: {
      stable: {
        hr: [75, 95], rr: [14, 20],
        hrNote: 'немного чаще — из‑за боли', rrNote: 'почти обычное',
        signs: ['На ногу можно осторожно наступить', 'Умеренный отёк вокруг лодыжки', 'Боль усиливается при движении и стихает в покое'],
      },
      urgent: {
        hr: [100, 120], rr: [20, 24],
        hrNote: 'заметно чаще нормы', rrNote: 'учащено',
        signs: ['Невозможно сделать ни шага', 'Был слышен хруст в момент травмы', 'Сустав изменил форму', 'Пальцы немеют или холодеют'],
      },
    },
    help: ['Не нагружать ногу, обеспечить покой', 'Холод через ткань на 10–15 минут', 'Приподнять ногу выше уровня сердца', 'Обратиться к врачу, чтобы исключить перелом'],
  },
  {
    id: 'burn', name: 'Ожог', icon: '☀', color: '#fb923c', zoneName: 'Предплечье',
    spots: [{ at: [0.255, 0.97, -0.004], n: [0.25, 0, 1], r: 0.04 }],
    layers: ['skin', 'circulatory'], skin: 0.6,
    focus: ['armArteries', 'armVeins', 'heart'],
    cam: { dir: [0.45, 0.1, 1], dist: 0.95 },
    lead: 'Небольшой бытовой ожог (горячая вода, пар, плита) повреждает верхние слои кожи. Кожа — защитный барьер и «регулятор» влаги, поэтому при больших ожогах организм теряет жидкость и тепло.',
    chain: [
      { sys: 'Нервная', c: '#f2cf4a', t: 'Рецепторы тепла и боли посылают сигнал — срабатывает рефлекс отдёргивания руки.' },
      { sys: 'Сосуды', c: '#e53950', t: 'Сосуды кожи расширяются: появляется покраснение и жжение.' },
      { sys: 'Жидкость', c: '#22d3ee', t: 'Жидкость выходит в ткани — возможен отёк и пузыри. Чем больше площадь, тем больше потеря жидкости.' },
      { sys: 'Кожа', c: '#d9a07e', t: 'Кожа восстанавливается из глубоких слоёв: при лёгком ожоге — за 1–2 недели.' },
    ],
    modes: {
      stable: {
        hr: [80, 100], rr: [14, 20],
        hrNote: 'чаще — из‑за боли', rrNote: 'почти обычное',
        signs: ['Площадь меньше ладони пострадавшего', 'Покраснение и жжение без обширных пузырей', 'Боль стихает после охлаждения'],
      },
      urgent: {
        hr: [100, 130], rr: [20, 28],
        hrNote: 'заметно чаще нормы', rrNote: 'учащено',
        signs: ['Площадь больше ладони пострадавшего', 'Ожог лица, шеи, кистей, стоп или суставов', 'Химический или электрический ожог', 'Пострадал ребёнок или пожилой человек', 'Затруднено дыхание (например, после дыма)'],
      },
    },
    help: ['Охлаждать прохладной проточной водой около 20 минут', 'Снять кольца, часы, браслеты, пока нет отёка', 'Накрыть чистой неприлипающей повязкой', 'Не мазать маслом и кремами, не прокалывать пузыри, не прикладывать лёд'],
  },
  {
    id: 'fluid', name: 'Потеря жидкости', icon: '◌', color: '#22d3ee', zoneName: 'Весь организм',
    spots: [], tint: null,
    layers: ['skin', 'organs', 'circulatory'], skin: 0.12,
    focus: ['heart', 'kidneyR', 'kidneyL', 'brain', 'bladder'],
    cam: null,
    lead: 'Обезвоживание возникает, когда организм теряет больше воды, чем получает: при жаре, сильном потоотделении, рвоте или диарее. Объём крови уменьшается, и системы организма начинают экономить воду.',
    chain: [
      { sys: 'Сердце', c: '#e53950', t: 'Крови становится меньше — сердце бьётся чаще, чтобы поддержать кровоток к органам.' },
      { sys: 'Почки', c: '#d4766b', t: 'Почки удерживают воду: мочи становится мало, она темнеет.' },
      { sys: 'Мозг', c: '#f2cf4a', t: 'Мозг включает чувство жажды; появляются усталость, головная боль, головокружение.' },
      { sys: 'Кожа', c: '#d9a07e', t: 'Кожа и губы становятся сухими, пот выделяется меньше.' },
    ],
    modes: {
      stable: {
        hr: [90, 105], rr: [16, 20],
        hrNote: 'чаще нормы', rrNote: 'почти обычное',
        signs: ['Жажда и сухость во рту', 'Тёмная моча, её меньше обычного', 'Лёгкая усталость, головная боль', 'Человек может пить и чувствует себя лучше после питья'],
      },
      urgent: {
        hr: [115, 140], rr: [22, 28],
        hrNote: 'намного чаще нормы', rrNote: 'учащено',
        signs: ['Сильная слабость, сонливость или спутанность', 'Нет мочи 8 часов и дольше', 'Человек не может пить — рвота повторяется', 'Головокружение при попытке встать, обморок', 'У малыша: нет слёз, вялость'],
      },
    },
    help: ['Пить воду или раствор для восполнения жидкости небольшими глотками', 'Перейти в прохладное место, отдохнуть', 'Следить, чтобы человек мог пить и мочеиспускание восстановилось'],
  },
  {
    id: 'heat', name: 'Перегрев', icon: '♨', color: '#f97316', zoneName: 'Всё тело и голова',
    spots: [{ at: [0, 1.72, 0], n: [0, 0.3, 1], r: 0.05 }], tint: '#ff6a00',
    layers: ['skin', 'organs', 'circulatory'], skin: 0.55,
    focus: ['brain', 'heart'],
    cam: null,
    lead: 'Перегрев (тепловой удар) развивается при долгом пребывании на жаре или интенсивной нагрузке. Центр терморегуляции в мозге (гипоталамус) старается сбросить тепло: сосуды кожи расширяются, выделяется пот.',
    chain: [
      { sys: 'Мозг', c: '#f2cf4a', t: 'Гипоталамус «замечает» перегрев и запускает охлаждение.' },
      { sys: 'Кожа', c: '#d9a07e', t: 'Сосуды кожи расширяются, кожа краснеет, усиливается потоотделение.' },
      { sys: 'Сердце', c: '#e53950', t: 'Сердце бьётся чаще, перегоняя кровь к коже для отдачи тепла.' },
      { sys: 'Жидкость', c: '#22d3ee', t: 'С потом теряются вода и соли — легко присоединяется обезвоживание.' },
    ],
    modes: {
      stable: {
        hr: [95, 110], rr: [18, 22],
        hrNote: 'чаще нормы', rrNote: 'немного учащено',
        signs: ['Обильный пот, кожа влажная', 'Слабость, жажда, головная боль', 'Человек в ясном сознании и ему лучше в прохладе'],
      },
      urgent: {
        hr: [120, 140], rr: [24, 30],
        hrNote: 'намного чаще нормы', rrNote: 'учащено',
        signs: ['Кожа горячая, пот может прекратиться', 'Спутанность, странное поведение', 'Рвота, судороги или потеря сознания', 'Очень высокая температура тела'],
      },
    },
    help: ['Перевести в тень или прохладное помещение', 'Расстегнуть или снять лишнюю одежду', 'Охлаждать: влажная ткань, вентилятор, прохладная вода', 'Дать пить, если человек в сознании и может глотать'],
  },
  {
    id: 'cold', name: 'Переохлаждение', icon: '❄', color: '#60a5fa', zoneName: 'Кисти, лицо, всё тело',
    spots: [
      { at: [0.285, 0.8, 0.0], n: [0.3, 0, 1], r: 0.035 },
      { at: [-0.285, 0.8, 0.0], n: [-0.3, 0, 1], r: 0.035 },
      { at: [0, 1.635, 0], n: [0, 0, 1], r: 0.03 },
    ], tint: '#3b82f6',
    layers: ['skin', 'circulatory'], skin: 0.55,
    focus: ['heart', 'armArteries', 'legArteries'],
    cam: null,
    lead: 'При переохлаждении организм теряет тепла больше, чем вырабатывает. Он «сохраняет» тепло для важных органов: сужает сосуды рук, ног и лица и включает дрожь — мышечную выработку тепла.',
    chain: [
      { sys: 'Мозг', c: '#f2cf4a', t: 'Гипоталамус фиксирует холод и включает защиту.' },
      { sys: 'Сосуды', c: '#e53950', t: 'Сосуды кистей, стоп, носа и ушей сужаются — эти части бледнеют и мёрзнут первыми.' },
      { sys: 'Мышцы', c: '#c0392b', t: 'Начинается дрожь: сокращения мышц вырабатывают тепло.' },
      { sys: 'Сердце', c: '#e53950', t: 'Сначала пульс учащается; при сильном охлаждении все процессы замедляются.' },
    ],
    modes: {
      stable: {
        hr: [80, 100], rr: [16, 22],
        hrNote: 'чаще — организм греется', rrNote: 'немного учащено',
        signs: ['Дрожь, «гусиная кожа»', 'Холодные бледные кисти', 'Человек ясно отвечает и может двигаться'],
      },
      urgent: {
        hr: [45, 60], rr: [8, 12],
        hrNote: 'замедлен', rrNote: 'замедлено',
        signs: ['Дрожь прекратилась, хотя человеку по‑прежнему холодно', 'Сонливость, спутанная речь, неуклюжесть', 'Кожа пальцев стала белой и нечувствительной', 'Дыхание и пульс стали редкими'],
      },
    },
    help: ['Перевести в тёплое помещение', 'Снять мокрую одежду, укутать в сухое и тёплое', 'Дать тёплое (не горячее) питьё, если человек в сознании', 'Не растирать кожу снегом и не греть кипятком'],
  },
  {
    id: 'head', name: 'Удар головой', icon: '◎', color: '#facc15', zoneName: 'Лобная область',
    spots: [{ at: [0.02, 1.715, 0], n: [0.15, 0.3, 1], r: 0.04 }],
    layers: ['skin', 'skeleton', 'organs', 'nervous'], skin: 0.3,
    focus: ['skull', 'brain', 'spinalCord'],
    cam: { dir: [0.4, 0.15, 1], dist: 0.75 },
    lead: 'Мозг защищён костями черепа, оболочками и жидкостью, которая работает как «подушка». При лёгком ударе обычно появляется только шишка. Но даже без внешних следов важно следить за самочувствием в первые сутки.',
    chain: [
      { sys: 'Череп', c: '#e9dfc7', t: 'Кости черепа принимают на себя удар и защищают мозг.' },
      { sys: 'Жидкость', c: '#22d3ee', t: 'Спинномозговая жидкость смягчает толчок, как амортизатор.' },
      { sys: 'Кожа', c: '#d9a07e', t: 'Мягкие ткани в месте удара отекают — появляется шишка.' },
      { sys: 'Мозг', c: '#f2cf4a', t: 'При сотрясении мозг временно работает хуже: возможны головная боль, тошнота, головокружение.' },
    ],
    modes: {
      stable: {
        hr: [70, 90], rr: [14, 20],
        hrNote: 'в пределах нормы', rrNote: 'обычное',
        signs: ['Сознание не терялось', 'Небольшая шишка, лёгкая боль', 'Человек хорошо ориентируется и нормально говорит'],
      },
      urgent: {
        hr: [55, 110], rr: [10, 24],
        hrNote: 'может стать неустойчивым', rrNote: 'может стать неровным',
        signs: ['Была потеря сознания, даже кратковременная', 'Повторная рвота, сильная или нарастающая головная боль', 'Сонливость, спутанность, человек не помнит событий', 'Слабость в руке или ноге, нарушение речи или зрения, судороги'],
      },
    },
    help: ['Приложить холод через ткань к месту удара', 'Обеспечить покой и наблюдать за человеком в течение суток', 'Не оставлять ребёнка без присмотра после удара', 'При любом тревожном признаке — сразу вызвать скорую'],
  },
];

// ---------------- текстура «зоны воздействия» ----------------
function zoneTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, 'rgba(255,255,255,0.75)'); g.addColorStop(0.45, 'rgba(255,255,255,0.35)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  x.strokeStyle = 'rgba(255,255,255,0.95)'; x.lineWidth = 6;
  x.setLineDash([14, 10]);
  x.beginPath(); x.arc(128, 128, 96, 0, Math.PI * 2); x.stroke();
  x.setLineDash([]); x.lineWidth = 4;
  x.beginPath(); x.arc(128, 128, 22, 0, Math.PI * 2); x.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function waveTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d');
  x.strokeStyle = '#fff'; x.lineWidth = 5;
  x.beginPath(); x.arc(64, 64, 58, 0, Math.PI * 2); x.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// =============================================================
//  initLab — подключение режима к сцене и интерфейсу
// =============================================================
export function initLab(ctx) {
  const { scene, camera, structures, state, panel, stage, esc } = ctx;
  const $ = (s) => document.querySelector(s);
  const atlas = $('#atlas');
  const SC = Object.fromEntries([...SCENARIOS, ...DISEASES].map((s) => [s.id, s]));
  const texZone = zoneTexture(), texWave = waveTexture();
  const group = new THREE.Group(); group.name = 'labZones';
  scene.add(group);
  const zoneTag = $('#zoneTag');
  const sos = $('#sosBar');

  const lab = { active: false, scenario: null, mode: 'stable', spots: [], tinted: new Set(), focused: new Set(), snap: null, collapsed: false };

  // поверхность кожи: луч снаружи к точке внутри тела
  const ray = new THREE.Raycaster();
  const skinMeshes = structures.get('skin').meshes;
  function surfacePoint(sp) {
    const inner = new THREE.Vector3(...sp.at);
    const n = new THREE.Vector3(...sp.n).normalize();
    ray.set(inner.clone().addScaledVector(n, 0.6), n.clone().negate());
    ray.far = 0.7;
    const hit = ray.intersectObjects(skinMeshes, false)[0];
    if (!hit) return { p: inner, n };
    const fn = hit.face ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld) : n;
    if (fn.dot(n) < 0) fn.negate();
    return { p: hit.point, n: fn.lerp(n, 0.5).normalize() };
  }

  function clearSpots() {
    for (const s of lab.spots) { group.remove(s.disc, s.wave); s.disc.material.dispose(); s.wave.material.dispose(); }
    lab.spots = [];
  }
  function buildSpots(sc) {
    clearSpots();
    for (const sp of sc.spots) {
      const { p, n } = surfacePoint(sp);
      const mk = (tex) => new THREE.MeshBasicMaterial({ map: tex, color: sc.color, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, side: THREE.DoubleSide });
      const disc = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mk(texZone));
      const wave = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mk(texWave));
      for (const m of [disc, wave]) {
        m.position.copy(p).addScaledVector(n, 0.004);
        m.lookAt(p.clone().add(n));
        m.renderOrder = 12;
        group.add(m);
      }
      lab.spots.push({ disc, wave, p, n, r: sp.r });
    }
  }

  // подсветка органов и оттенок кожи
  function restoreEmissive(ids) {
    for (const id of ids) {
      const s = structures.get(id);
      if (!s) continue;
      for (const m of s.materials) {
        if (m.isLineBasicMaterial) { m.color.copy(m.userData.baseColor); continue; }
        if (m.emissive) m.emissive.copy(m.userData.baseEmissive || new THREE.Color(0));
      }
    }
  }
  const tmp = new THREE.Color();
  function paint(id, color, amt) {
    const s = structures.get(id);
    if (!s) return;
    for (const m of s.materials) {
      if (m.isLineBasicMaterial) { m.color.copy(m.userData.baseColor).lerp(tmp.set(color), Math.min(1, amt * 1.5)); continue; }
      if (m.emissive) m.emissive.copy(m.userData.baseEmissive || tmp.set(0)).lerp(tmp.set(color), amt);
    }
  }

  function vitals() { return lab.scenario.modes[lab.mode]; }
  const mid = (r) => (r[0] + r[1]) / 2;

  function applyScenario(sc, { fly = true } = {}) {
    restoreEmissive(lab.focused); restoreEmissive(lab.tinted);
    lab.scenario = sc;
    lab.focused = new Set(sc.focus.filter((id) => structures.has(id)));
    lab.tinted = new Set(sc.tint ? ['skin'] : []);
    ctx.applyLayers(sc.layers, sc.skin ?? 1, sc.muscle ?? 1);
    state.labelFilter = lab.focused;
    buildSpots(sc);
    const v = vitals();
    state.hr = mid(v.hr); state.rr = mid(v.rr);
    if (fly) flyToScenario(sc);
    render();
    panel.scrollTop = 0;
  }
  function flyToScenario(sc) {
    if (!sc.cam || !lab.spots.length) { ctx.resetView(); return; }
    const p = lab.spots[0].p.clone();
    const dir = new THREE.Vector3(...sc.cam.dir).normalize();
    // на телефоне нижнюю половину экрана занимает панель: отодвигаем камеру
    // и смотрим чуть ниже зоны, чтобы она оказалась в верхней части экрана
    const narrow = stage.clientWidth < 700;
    const dist = sc.cam.dist * (narrow ? 1.7 : 1);
    const target = p.clone();
    if (narrow) target.y -= dist * 0.2;
    ctx.flyTo(p.clone().addScaledVector(dir, dist).setY(p.y + dir.y * dist), target);
  }
  function setMode(mode) {
    lab.mode = mode;
    const v = vitals();
    state.hr = mid(v.hr); state.rr = mid(v.rr);
    render();
  }

  // ---------------- интерфейс панели ----------------
  function bar(range, norm, max, color) {
    const pct = (x) => Math.max(0, Math.min(100, (x / max) * 100));
    return `<div class="vbar" aria-hidden="true">
      <span class="vnorm" style="left:${pct(norm[0])}%;width:${pct(norm[1]) - pct(norm[0])}%"></span>
      <span class="vcur" style="left:${pct(range[0])}%;width:${Math.max(2, pct(range[1]) - pct(range[0]))}%;background:${color}"></span>
    </div>`;
  }
  function render() {
    const sc = lab.scenario, v = vitals(), urgent = lab.mode === 'urgent';
    atlas.classList.toggle('lab-urgent', urgent);
    sos.classList.toggle('urgent', urgent);
    const accent = urgent ? '#f87171' : '#4ade80';
    const ill = sc.kind === 'disease', list = ill ? DISEASES : SCENARIOS;
    const scroll = panel.querySelector('.scen-list')?.scrollLeft || 0;
    panel.innerHTML = `
      <div class="lab-top">
        <div class="lab-grab"><button id="labCollapse" class="lab-collapse" aria-label="${lab.collapsed ? 'Развернуть панель' : 'Свернуть панель'}">${lab.collapsed ? '▲' : '▼'}</button></div>
        <div class="kind" role="tablist" aria-label="Раздел">
          <button role="tab" aria-selected="${!ill}" class="${ill ? '' : 'on'}" data-kind="injury">Травмы <small>${SCENARIOS.length}</small></button>
          <button role="tab" aria-selected="${ill}" class="${ill ? 'on' : ''}" data-kind="disease">Болезни <small>${DISEASES.length}</small></button>
        </div>
        <div class="scen-list" role="tablist">
          ${list.map((s) => `<button class="scen ${s === sc ? 'on' : ''}" data-sc="${s.id}" role="tab" aria-selected="${s === sc}" style="--c:${s.color}"><i>${s.icon}</i>${esc(s.name)}</button>`).join('')}
        </div>
      </div>
      <div class="lab-body">
        <div class="lab-title" style="--c:${sc.color}">
          <span class="lab-ico">${sc.icon}</span>
          <div><h2>${esc(sc.name)}</h2><div class="zone-name">${ill ? 'Где болезнь' : 'Зона воздействия'}: <b>${esc(sc.zoneName)}</b></div></div>
        </div>
        <div class="seg" role="radiogroup" aria-label="Состояние">
          <button role="radio" aria-checked="${!urgent}" class="${!urgent ? 'on ok' : ''}" data-mode="stable"><i></i>Стабильное состояние</button>
          <button role="radio" aria-checked="${urgent}" class="${urgent ? 'on bad' : ''}" data-mode="urgent"><i></i>Требуется срочная помощь</button>
        </div>
        ${urgent ? `<div class="call-box"><b>☎ Звоните 112 (скорая — 103)</b><span>Если вы видите такие признаки у настоящего человека — не ждите и не лечите сами: вызовите помощь и следуйте указаниям диспетчера.</span></div>` : ''}
        <p class="lab-lead">${esc(sc.lead)}</p>
        <div class="vitals">
          <div class="vital">
            <div class="v-head"><span class="beat" style="animation-duration:${(60 / state.hr).toFixed(2)}s;color:${accent}">♥</span>Пульс</div>
            <div class="v-val">${v.hr[0]}–${v.hr[1]} <small>уд/мин</small></div>
            ${bar(v.hr, LAB_NORM.hr, 160, accent)}
            <div class="v-note">${esc(v.hrNote)} · норма ${LAB_NORM.hr[0]}–${LAB_NORM.hr[1]}</div>
          </div>
          <div class="vital">
            <div class="v-head"><span class="breath" style="animation-duration:${(60 / state.rr).toFixed(2)}s;background:${accent}"></span>Дыхание</div>
            <div class="v-val">${v.rr[0]}–${v.rr[1]} <small>вд/мин</small></div>
            ${bar(v.rr, LAB_NORM.rr, 40, accent)}
            <div class="v-note">${esc(v.rrNote)} · норма ${LAB_NORM.rr[0]}–${LAB_NORM.rr[1]}</div>
          </div>
        </div>
        <div class="info-sec"><h5>${ill ? 'Что происходит в организме' : 'Как реагирует организм'}</h5>
          <ol class="chain">${sc.chain.map((c) => `<li><span class="sys" style="--c:${c.c}">${esc(c.sys)}</span>${esc(c.t)}</li>`).join('')}</ol>
        </div>
        ${sc.course ? `<div class="info-sec"><h5>Что будет дальше</h5><dl class="course">${sc.course.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl></div>` : ''}
        <div class="info-sec ${urgent ? 'signs-bad' : 'signs-ok'}"><h5>${urgent ? 'Признаки, при которых нужна срочная помощь' : esc(sc.stableTitle || 'Признаки стабильного состояния')}</h5>
          <ul>${v.signs.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>
        </div>
        <div class="info-sec"><h5>${ill ? 'Что делать' : 'Общие правила первой помощи'}</h5>
          <ul>${urgent ? '<li><b>Сначала вызовите скорую: 112 или 103</b></li>' : ''}${sc.help.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>
        </div>
        <p class="disclaimer">Учебная схема: значения пульса и дыхания примерные (для взрослого в покое), у детей нормы выше. Симулятор не ставит диагноз и не заменяет врача. Если человеку по‑настоящему плохо, звоните 112.</p>
      </div>`;
    panel.classList.toggle('min', lab.collapsed);
    panel.querySelectorAll('[data-sc]').forEach((b) => (b.onclick = () => { if (SC[b.dataset.sc] !== lab.scenario) { lab.mode = 'stable'; applyScenario(SC[b.dataset.sc]); } }));
    panel.querySelector('.scen-list').scrollLeft = scroll;
    panel.querySelectorAll('[data-kind]').forEach((b) => (b.onclick = () => {
      if ((b.dataset.kind === 'disease') === ill) return;
      lab.mode = 'stable';
      applyScenario((b.dataset.kind === 'disease' ? DISEASES : SCENARIOS)[0]);
      panel.querySelector('.scen-list').scrollLeft = 0;
    }));
    panel.querySelectorAll('[data-mode]').forEach((b) => (b.onclick = () => setMode(b.dataset.mode)));
    $('#labCollapse').onclick = () => { lab.collapsed = !lab.collapsed; render(); };
  }

  // ---------------- вход / выход ----------------
  lab.enter = () => {
    if (lab.active) return;
    lab.active = true;
    lab.snap = { layers: { ...state.layers }, skin: state.skinOpacity, muscle: state.muscleOpacity, hidden: new Set(state.hidden), age: ctx.getAge() };
    ctx.setAge(30, { now: true }); // нормы в сценариях даны для взрослого
    state.hidden.clear();
    atlas.classList.add('lab-mode');
    sos.hidden = false;
    group.visible = true;
    applyScenario(lab.scenario || SCENARIOS[0]);
  };
  lab.exit = () => {
    if (!lab.active) return;
    lab.active = false;
    restoreEmissive(lab.focused); restoreEmissive(lab.tinted);
    clearSpots();
    group.visible = false;
    state.labelFilter = null;
    atlas.classList.remove('lab-mode', 'lab-urgent');
    sos.hidden = true; zoneTag.hidden = true;
    const s = lab.snap;
    if (s) { ctx.setAge(s.age, { now: true }); state.hidden = s.hidden; ctx.applyLayers(Object.keys(s.layers).filter((k) => s.layers[k]), s.skin, s.muscle); }
    ctx.resetView();
  };

  // ---------------- анимация каждый кадр ----------------
  const camDir = new THREE.Vector3(), proj = new THREE.Vector3();
  lab.update = (dt, t, beatPhase) => {
    if (!lab.active || !lab.scenario) return;
    const sc = lab.scenario, urgent = lab.mode === 'urgent';
    const speed = urgent ? 1.9 : 1;
    const scale = urgent ? 1.35 : 1;
    let best = null;
    for (const s of lab.spots) {
      camDir.copy(camera.position).sub(s.p).normalize();
      const facing = THREE.MathUtils.smoothstep(camDir.dot(s.n), -0.15, 0.35);
      const breathe = 1 + 0.08 * Math.sin(t * 3 * speed);
      s.disc.scale.setScalar(s.r * scale * breathe);
      s.disc.material.opacity = (urgent ? 0.95 : 0.8) * facing;
      const w = (t * 0.7 * speed) % 1;
      s.wave.scale.setScalar(s.r * scale * (1 + w * 1.4));
      s.wave.material.opacity = (1 - w) * 0.8 * facing;
      if (facing > 0.5 && (!best || facing > best.f)) best = { s, f: facing };
    }
    // органы в фокусе пульсируют в такт сердцу модели
    const amt = (urgent ? 0.32 : 0.2) + (urgent ? 0.22 : 0.14) * beatPhase;
    for (const id of lab.focused) paint(id, sc.color, amt);
    if (sc.tint) paint('skin', sc.tint, (urgent ? 0.22 : 0.12) + 0.06 * Math.sin(t * 2 * speed));

    // подпись зоны
    let anchor = best ? best.s.p : null;
    if (!anchor && !sc.spots.length) anchor = new THREE.Vector3(0.2, 1.25, 0.1);
    if (anchor) {
      proj.copy(anchor).project(camera);
      const W = stage.clientWidth, H = stage.clientHeight;
      const x = (proj.x * 0.5 + 0.5) * W, y = (-proj.y * 0.5 + 0.5) * H;
      zoneTag.hidden = proj.z > 1 || x < 0 || x > W || y < 0 || y > H;
      const tw = zoneTag.offsetWidth || 160;
      const tx = x + 18 + tw > W - 6 ? x - 18 - tw : x + 18; // не вылезать за край
      zoneTag.style.transform = `translate(${Math.round(Math.max(4, tx))}px, ${Math.round(y - 14)}px)`;
      zoneTag.style.setProperty('--c', sc.color);
      zoneTag.textContent = (urgent ? '⚠ ' : '') + sc.zoneName;
    } else zoneTag.hidden = true;
  };

  group.visible = false;
  return lab;
}
