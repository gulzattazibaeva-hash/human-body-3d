// =============================================================
//  lab.js — «Лаборатория»: учебные сценарии травм, болезней, тренировок, работы и танцы.
//  Показывает схематичную зону воздействия на модели и общие
//  реакции организма (пульс, дыхание, работа систем).
//  Только учебная схема: без натуралистичных изображений,
//  без диагнозов и прогнозов. Значения — примерные, для взрослого.
// =============================================================
import * as THREE from 'three';
import { DISEASES } from './diseases.js';
import { DEV_DANCES, DEV_DISEASES } from './extra.js';
import { TRAININGS, STAGES, STAGE_K, STOP_SIGNS } from './training.js';
import { JOBS } from './jobs.js';
import { initGear } from './gear.js';
import { EFFECTS } from './effects.js';
import { initAir } from './air.js';
import { DANCES, DANCE_TIME, DANCE_K, DANCE_STAGES, TEMPO } from './dances.js';
import { movePose } from './moves.js';
import { initMusic } from './music.js';
import { HEROES, SURE } from './heroes.js';
import { FOOTBALLERS } from './footballers.js';
import { footPose, makeBall } from './football.js';
import { shareLink } from './share.js';
import { heroPose } from './regalia.js';
import { restPose } from './pose.js';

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
  const SC = Object.fromEntries([...SCENARIOS, ...DISEASES, ...TRAININGS, ...JOBS, ...DANCES, ...DEV_DISEASES, ...DEV_DANCES, ...HEROES, ...FOOTBALLERS].map((s) => [s.id, s]));
  const LISTS = { injury: SCENARIOS, disease: DISEASES, training: TRAININGS, job: JOBS, dance: DANCES, foot: FOOTBALLERS, hero: [] };
  const air = initAir({ scene, structures });
  const gear = initGear({ scene, structures, body: ctx.body, state, hatY: ctx.hatY });
  const music = initMusic(), poser = ctx.poser;
  const dance = { beat: 0, tempo: 1, paused: false, view: 0, mix: false, until: 0 };
  const kindOf = (sc) => sc.kind || 'injury';
  const texZone = zoneTexture(), texWave = waveTexture();
  const group = new THREE.Group(); group.name = 'labZones';
  scene.add(group);
  const zoneTag = $('#zoneTag');
  const sos = $('#sosBar');

  const lab = { active: false, scenario: null, mode: 'stable', spots: [], tinted: new Set(), focused: new Set(), snap: null, collapsed: false, stage: 0, effort: false, part: null, inside: false, chat: [], guard: true };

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
    ctx.perf.full(); // точку на коже ищем по полной сетке
    for (const sp of sc.spots || []) {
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

  const mid = (r) => (r[0] + r[1]) / 2;
  const isTraining = () => lab.scenario.kind === 'training';
  const isJob = () => lab.scenario.kind === 'job';
  const isFoot = () => lab.scenario.kind === 'foot';
  const isHero = () => lab.scenario.kind === 'hero' || isFoot(); // футболисты устроены так же: костюм, поза и органы
  const isDance = () => lab.scenario.kind === 'dance';
  // доля годового результата на выбранном этапе тренировок
  const gain = () => (isTraining() ? STAGE_K[lab.stage] : 0);
  function vitals() {
    const sc = lab.scenario;
    if (isHero()) return lab.effort ? sc.ill : sc.calm;
    if (isJob()) return !lab.effort ? sc.calm : lab.guard ? sc.hot : EFFECTS[sc.id].bare;
    if (isDance()) {
      const k = DANCE_K[lab.stage] * (0.7 + 0.3 * TEMPO[dance.tempo][1]), up = (r, b) => r.map((x, i) => Math.round(b[i] + (x - b[i]) * k));
      return { hr: up(sc.hr, [70, 80]), rr: up(sc.rr, [13, 17]) };
    }
    if (!isTraining()) return sc.modes[lab.mode];
    const src = lab.effort ? sc.work : sc.rest, k = gain();
    const mix = ([a, b]) => a.map((x, i) => Math.round(x + (b[i] - x) * k));
    return { hr: mix(src.hr), rr: mix(src.rr) };
  }
  function applyVitals() {
    const v = vitals();
    state.hr = mid(v.hr); state.rr = mid(v.rr);
    state.heartK = 1 + (lab.scenario.heart || 0) * gain();
    // вдох глубже от тренированности и во время занятия
    state.breathK = isTraining() ? 1 + lab.scenario.breath * gain() + (lab.effort ? 0.8 : 0) : (isJob() && lab.effort) || isDance() ? 1.7 : 1;
  }

  // рост мышц: точки сдвигаются вдоль нормали, исходная форма хранится рядом
  const rest = new Map(); // меш → исходные координаты
  const grown = new Map(); // структура → текущее утолщение, м
  function setGrowth(id, amt) {
    for (const mesh of structures.get(id).meshes) {
      const g = mesh.geometry, pa = g.attributes.position, n = g.attributes.normal.array;
      if (!rest.has(mesh)) rest.set(mesh, Float32Array.from(pa.array));
      const b = rest.get(mesh);
      for (let i = 0; i < b.length; i++) pa.array[i] = b[i] + n[i] * amt;
      pa.needsUpdate = true;
    }
    if (amt) grown.set(id, amt); else grown.delete(id);
  }
  const isMuscle = (id) => structures.get(id).systems[0] === 'muscles';
  function updateGrowth(dt) {
    const sc = lab.scenario, goal = (sc.grow || 0) * gain();
    const ids = new Set(grown.keys());
    if (goal) for (const id of lab.focused) if (isMuscle(id)) ids.add(id);
    for (const id of ids) {
      const to = goal && lab.focused.has(id) ? goal : 0, cur = grown.get(id) || 0;
      if (cur === to) continue;
      const next = cur + (to - cur) * Math.min(1, dt * 5);
      setGrowth(id, Math.abs(next - to) < 5e-5 ? to : next);
    }
  }

  function applyScenario(sc, { fly = true } = {}) {
    const person = sc.kind === 'hero' || sc.kind === 'foot';
    if (person && ctx.ager.fem) { lab.scenario = sc; ctx.setSex(false); return; } // костюмы сняты с мужской модели
    restoreEmissive(lab.focused); restoreEmissive(lab.tinted);
    lab.scenario = sc;
    lab.part = null;
    if (sc.kind === 'job') { lab.effort = false; lab.guard = true; }
    scanOff();
    if (person) { lab.effort = false; lab.inside = false; }
    lab.view = 0; foot.t = 0; ball.mesh.visible = sc.kind === 'foot';
    lab.focused = new Set((sc.kind === 'job' ? jobOrgans(sc) : person ? heroOrgans(sc) : sc.focus).filter((id) => structures.has(id)));
    lab.tinted = new Set(sc.tint ? ['skin'] : []);
    lab.chat = [];
    dressUp();
    if (sc.kind === 'dance') startDance(sc); else stopDance();
    face(person ? sc : null);
    applyLook(sc);
    state.labelFilter = lab.focused;
    if (sc.kind === 'dance' || person) clearSpots(); else buildSpots(sc);
    applyVitals();
    if (fly) flyToScenario(sc);
    render();
    panel.scrollTop = 0;
  }
  // ---- танцы ----
  const VIEWS = [['В костюме', ['skin'], 1, 1], ['Мышцы', ['skin', 'muscles'], 0.1, 1], ['Скелет', ['skin', 'skeleton'], 0.14, 1], ['Органы', ['skin', 'organs', 'circulatory', 'respiratory', 'skeleton'], 0.12, 1]];
  const rate = () => music.song ? music.songRate(lab.scenario.bpm) : lab.scenario.bpm / 60 * TEMPO[dance.tempo][1];
  function startDance(sc) {
    music.setSpeed(TEMPO[dance.tempo][1]);
    if (!dance.paused && !lab.quiet) music.play(sc.id, 0);
    dance.beat = music.song ? music.songBeat(sc.bpm) : 0; dance.until = dance.beat + 32;
    if (poser.on) poser.unwind(movePose(sc.id, dance.beat).stage[2]); else { poser.start(); lab.stage = 1; }
  }
  function stopDance() { if (poser.on) { poser.stop(); music.stop(); dance.mix = dance.paused = false; } }
  function updateDance(dt) {
    if (!isDance()) return;
    const sc = lab.scenario;
    if (!dance.paused) dance.beat = music.song ? music.songBeat(sc.bpm) : dance.beat + dt * rate();
    poser.to(movePose(sc.id, dance.beat), 1 - Math.exp(-dt * 17));
    if (dance.paused) return;
    if (!lab.quiet) music.update(dance.beat, rate());
    if (dance.mix && dance.beat > dance.until) nextDance();
  }
  function nextDance() { // «нон-стоп» и «случайный»: любой другой танец
    const rest = LISTS.dance.filter((d) => d !== lab.scenario), top = panel.scrollTop;
    applyScenario(rest[Math.floor(Math.random() * rest.length)], { fly: false });
    panel.scrollTop = top;
  }
  function setDance(o) {
    Object.assign(dance, o);
    if ('view' in o) { restoreEmissive(lab.focused); lab.part = null; lab.focused = new Set(); state.labelFilter = lab.focused; applyLook(lab.scenario); }
    if ('tempo' in o) music.setSpeed(TEMPO[dance.tempo][1]);
    if ('paused' in o) { if (o.paused) music.stop(); else music.play(lab.scenario.id, dance.beat); }
    applyVitals(); render();
  }
  function pickBody(o) { // показать, что работает в этом танце
    restoreEmissive(lab.focused);
    lab.part = lab.part === o ? null : o;
    lab.focused = new Set(lab.part ? o[0] : []);
    state.labelFilter = lab.focused;
    if (lab.part) { const sy = structures.get(o[0][0]).systems; dance.view = sy.includes('muscles') ? 1 : sy.includes('skeleton') ? 2 : 3; }
    applyLook(lab.scenario); render();
  }
  // ---- полководцы ----
  const heroOrgans = (sc) => sc.organs.flatMap((o) => o[0]);
  const heroP = restPose();
  const foot = { t: 0 }, ball = makeBall(), ballAt = {}, calmOnly = matchMedia('(prefers-reduced-motion: reduce)');
  group.add(ball.mesh);
  function face(h) { // лицо и поза: седина, причёска, стойка
    ctx.ager.paint(h);
    const long = !!(h && h.long), bald = !!(h && h.bald);
    if (long !== !!state.longHair || bald !== !!state.bald) { state.longHair = long; state.bald = bald; ctx.refresh(); }
    if (h) { poser.start(); poser.unwind(0); poser.patch(gear.group); }
  }
  // «сканирование»: светящееся кольцо идёт сверху вниз и открывает органы
  const scan = { t: -1, ring: null };
  function scanOff() { scan.t = -1; if (scan.ring) scan.ring.visible = false; }
  function startScan() {
    if (lab.inside) { lab.inside = false; lab.view = 0; restoreEmissive(lab.focused); lab.part = null; lab.focused = new Set(heroOrgans(lab.scenario)); state.labelFilter = lab.focused; applyLook(lab.scenario); }
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { setInside(true); return; }
    if (!scan.ring) {
      scan.ring = new THREE.Group();
      const m = (o) => new THREE.MeshBasicMaterial({ color: '#4fd1ff', transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, opacity: o });
      const a = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.006, 10, 90), m(0.95)), b = new THREE.Mesh(new THREE.CircleGeometry(0.42, 64), m(0.16));
      for (const q of [a, b]) { q.rotation.x = Math.PI / 2; q.renderOrder = 30; scan.ring.add(q); }
      group.add(scan.ring);
    }
    flyToScenario(lab.scenario); scan.t = 0; scan.ring.visible = true; render();
  }
  function setInside(on, view = 3) { lab.inside = on; lab.view = on ? view : 0; if (!on || isFoot()) { restoreEmissive(lab.focused); lab.part = null; } lab.focused = new Set(heroOrgans(lab.scenario)); state.labelFilter = lab.focused; applyLook(lab.scenario); flyToScenario(lab.scenario); render(); }
  function updateHero(dt, t, beatPhase) {
    if (!isHero()) return;
    if (isFoot()) { // у выбранного органа игрок стоит спокойно, чтобы его можно было рассмотреть
      foot.t += dt;
      footPose(lab.part || calmOnly.matches || scan.t >= 0 ? 'stand' : lab.scenario.move, foot.t, heroP, ballAt);
      poser.unwind(heroP.stage[2]); poser.to(heroP, 1 - Math.exp(-dt * 22)); ball.place(ballAt);
    } else poser.to(heroPose(lab.scenario.pose, t, heroP), 1 - Math.exp(-dt * 7));
    for (const o of lab.scenario.organs) { const lv = o[lab.effort ? 3 : 2][0], amt = [0.08, 0.2, 0.32][lv] + [0.05, 0.12, 0.22][lv] * beatPhase; for (const id of o[0]) if (lab.focused.has(id)) paint(id, (isFoot() ? FOOT_LEVEL : LEVEL)[lv], id === 'skin' ? amt * 0.4 : amt); }
    if (scan.t < 0) return;
    const was = scan.t; scan.t += dt / 2.6;
    const k = scan.t * scan.t * (3 - 2 * scan.t);
    scan.ring.position.set(0, 1.86 - 1.84 * Math.min(1, k), 0);
    if (was < 0.45 && scan.t >= 0.45) { lab.inside = true; lab.view = 3; applyLook(lab.scenario); }
    if (scan.t >= 1) { scanOff(); flyToScenario(lab.scenario); render(); }
  }
  // ---- последствия для органов ----
  const jobOrgans = (sc) => EFFECTS[sc.id].organs.flatMap((o) => o[0]);
  const FOOT_LEVEL = ['#4ade80', '#fbbf24', '#fb923c'], LEVEL = ['#4ade80', '#fb923c', '#ef4444'], LEVEL_NAME = ['В порядке', 'Работает с трудом', 'Страдает'];
  const levelOf = (o) => (!lab.effort ? 0 : lab.guard ? o[2] : o[4]);
  const soot = new Map(); // структура → насколько осел налёт, 0…1
  const sootC = new THREE.Color();
  function setSoot(id, k, color) {
    for (const m of structures.get(id).materials) if (m.userData.baseColor) m.color.copy(m.userData.baseColor).lerp(sootC.set(color), k);
    if (k > 0) soot.set(id, { k, color }); else soot.delete(id);
  }
  function updateEffects(dt, t, beatPhase) {
    const sc = lab.scenario, bare = isJob() && lab.effort && !lab.guard, want = new Map();
    if (isJob()) for (const o of EFFECTS[sc.id].organs) {
      const lv = levelOf(o);
      if (bare && o[6]) for (const id of o[0]) want.set(id, o[6]);
      const amt = [0.1, 0.22, 0.34][lv] + [0.05, 0.14, 0.24][lv] * beatPhase;
      for (const id of o[0]) if (lab.focused.has(id)) paint(id, LEVEL[lv], bare && o[6] ? amt * 0.25 : id === 'skin' ? amt * 0.5 : amt);
    }
    // налёт копится постепенно, а в чистом воздухе на схеме сходит
    for (const [id, color] of want) { const k = soot.get(id)?.k || 0; if (k < 0.92) setSoot(id, Math.min(0.92, k + dt * 0.3), color); }
    for (const [id, s] of [...soot]) if (!want.has(id)) setSoot(id, Math.max(0, s.k - dt * 1.5), s.color);
    const e = isJob() ? EFFECTS[sc.id] : null;
    air.set(e && lab.effort && e.air ? e.air[lab.guard ? 0 : 1] : null, e && lab.effort && e.air ? e.air[1] : null);
    air.update(dt, t, state.rr, lab.inside);
  }
  function dressUp() {
    const sc = lab.scenario;
    if (isHero()) { ctx.perf.full(); gear.wear(sc.look, { hero: sc }); ctx.perf.add(gear.group); return; }
    if (isDance()) { gear.wear(sc.look); poser.patch(gear.group); ctx.perf.add(gear.group); return; }
    if (!isJob()) { gear.wear(null); return; }
    const e = EFFECTS[sc.id], bare = lab.effort && !lab.guard;
    gear.wear(sc.look, { mask: lab.effort && lab.guard ? e.mask : null, noHat: bare && e.bare.noHat });
    ctx.perf.add(gear.group);
  }
  function setMoment(effort, guard) {
    Object.assign(lab, { effort, guard });
    dressUp(); applyVitals(); render();
  }
  function pickOrgan(o) {
    const sc = lab.scenario;
    restoreEmissive(lab.focused);
    lab.part = lab.part === o ? null : o;
    lab.focused = new Set(lab.part ? o[0] : isHero() ? heroOrgans(sc) : jobOrgans(sc));
    state.labelFilter = lab.focused;
    if (!lab.inside || isHero()) { scanOff(); lab.inside = true; lab.view = lab.view || 3; applyLook(sc); }
    if (lab.part && !o[0].includes('skin')) {
      flyToOrgans(o[0], 2.3, ['spine', 'kidneyR', 'trapezius'].includes(o[0][0]));
    } else flyToScenario(sc);
    render();
  }
  // «Работа»: снаружи — человек в форме, внутри — органы, которым труднее всего
  function applyLook(sc) {
    state.labHide.clear();
    if (isDance()) {
      const [, on, skin, mus] = VIEWS[dance.view], need = new Set(on);
      for (const id of lab.focused) { const sy = structures.get(id).systems; if (!sy.some((q) => need.has(q))) need.add(sy[0]); }
      if (dance.view === 3) { state.labHide.add('skull'); state.labHide.add('ribs'); }
      ctx.applyLayers([...need], skin, mus);
    } else if ((isJob() || isHero()) && !lab.inside) ctx.applyLayers(['skin'], 1, 1);
    else if (isFoot()) {
      const ids = lab.part ? lab.part[0] : [], [, on, skin, mus] = VIEWS[lab.view || 3], mu = ids.length && isMuscle(ids[0]);
      const need = new Set(!lab.part ? on : mu ? ['skin', 'skeleton', 'muscles'] : sc.layers);
      for (const id of ids) { const sy = structures.get(id).systems; if (!sy.some((q) => need.has(q))) need.add(sy[0]); }
      if (lab.part ? ids.includes('brain') : lab.view === 3) state.labHide.add('skull');
      if (lab.part ? !mu : lab.view === 3) { state.labHide.add('ribs'); state.labHide.add('sternum'); }
      ctx.applyLayers([...need], skin, mus);
    }
    else if (isHero()) {
      const ids = lab.part ? lab.part[0] : heroOrgans(sc), on = new Set(sc.layers);
      for (const id of heroOrgans(sc)) { const sy = structures.get(id).systems; if (!sy.some((q) => on.has(q))) on.add(sy[0]); }
      if (ids.includes('brain') && !ids.includes('skull')) state.labHide.add('skull');
      if (!ids.includes('ribs')) { state.labHide.add('ribs'); state.labHide.add('sternum'); }
      ctx.applyLayers([...on], 0.12, 0.35);
    }
    else if (isJob()) {
      // слои подбираются так, чтобы были видны все органы из списка последствий
      const ids = jobOrgans(sc), on = new Set(['skin', ...sc.layers]);
      if (EFFECTS[sc.id].air) on.add('respiratory');
      for (const id of ids) { const sy = structures.get(id).systems; if (!sy.some((q) => on.has(q))) on.add(sy[0]); }
      if (ids.includes('brain') && !ids.includes('skull')) state.labHide.add('skull');
      ctx.applyLayers([...on], 0.14, ids.some((id) => !isMuscle(id)) ? 0.35 : 1);
    }
    else ctx.applyLayers(sc.layers, sc.skin ?? 1, sc.muscle ?? 1);
  }
  // кость из списка: подсветить только её и подлететь
  function pickPart(p) {
    const sc = lab.scenario;
    restoreEmissive(lab.focused);
    lab.part = lab.part === p ? null : p;
    lab.focused = new Set(lab.part ? p.focus || [p.id] : sc.focus);
    state.labelFilter = lab.focused;
    if (lab.part) {
      const box = new THREE.Box3();
      for (const id of lab.focused) box.union(structures.get(id).box);
      const c = box.getCenter(new THREE.Vector3()), z = box.getSize(new THREE.Vector3());
      // парные кости — обе сразу
      const dist = Math.max(0.75, Math.max(z.x * 1.3, z.y) * 2.1);
      flyToView({ target: c.toArray(), dir: p.id === 'spine' ? [0.5, 0.08, -1] : [0.35, 0.08, 1], dist });
    } else flyToScenario(sc);
    render();
  }
  const sheet = () => matchMedia('(max-width: 900px)').matches; // панель лежит снизу, как на телефоне
  function flyToView({ target, dir, dist }) {
    const t = new THREE.Vector3(...target), narrow = stage.clientWidth < 700;
    const d = dist * (narrow ? 1.5 : 1);
    if (sheet()) t.y -= d * 0.17;
    ctx.flyTo(t.clone().addScaledVector(new THREE.Vector3(...dir).normalize(), d), t);
  }
  // камера так, чтобы в кадр вошли все перечисленные органы
  function flyToOrgans(ids, k, back) {
    const box = new THREE.Box3();
    for (const id of ids) box.union(structures.get(id).box);
    const c = box.getCenter(new THREE.Vector3()), z = box.getSize(new THREE.Vector3());
    flyToView({ target: c.toArray(), dir: back ? [0.5, 0.1, -1] : [0.4, 0.08, 1], dist: Math.min(3.45, Math.max(0.85, Math.max(z.x * 1.2, z.y) * k + (k < 2 ? (sheet() ? 1.1 : 0.5) : 0))) });
  }
  function flyToScenario(sc) {
    if (isFoot() && sheet()) { flyToView({ target: [0, 1.0, 0], dir: lab.inside ? [0.3, 0.06, 1] : [0.36, 0.05, 1], dist: 5.3 }); return; }
    if (isHero()) { flyToView({ target: [0, sheet() ? 1.13 : 0.99, 0], dir: lab.inside ? [0.3, 0.06, 1] : [0.36, 0.05, 1], dist: sheet() ? 4.3 : 3.5 }); return; }
    if (isJob() && lab.inside) { flyToOrgans(jobOrgans(sc).filter((id) => !['skin', 'aorta', 'legVeins', 'armVeins', 'armNerves', 'sciatic'].includes(id)), 1.55); return; }
    if (isJob()) { flyToView({ target: [0, 0.97, 0], dir: [0.42, 0.06, 1], dist: 3.45 }); return; }
    if (isDance()) { flyToView({ target: [0, 0.98, 0], dir: [0.22, 0.1, 1], dist: sheet() ? 4.6 : 4 }); return; }
    if (sc.view) { flyToView(sc.view); return; }
    if (!sc.cam || !lab.spots.length) { ctx.resetView(); return; }
    const p = lab.spots[0].p.clone();
    const dir = new THREE.Vector3(...sc.cam.dir).normalize();
    // на телефоне нижнюю половину экрана занимает панель: отодвигаем камеру
    // и смотрим чуть ниже зоны, чтобы она оказалась в верхней части экрана
    const narrow = stage.clientWidth < 700;
    const dist = sc.cam.dist * (narrow ? 1.7 : 1);
    const target = p.clone();
    if (sheet()) target.y -= dist * 0.2;
    ctx.flyTo(p.clone().addScaledVector(dir, dist).setY(p.y + dir.y * dist), target);
  }
  function setMode(mode) {
    lab.mode = mode;
    applyVitals();
    render();
  }
  function setTraining(o) {
    Object.assign(lab, o);
    applyVitals();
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
  function vitalsHtml(v, accent) {
    const card = (head, r, unit, norm, max, note) => `<div class="vital">
        <div class="v-head">${head}</div>
        <div class="v-val">${r[0]}–${r[1]} <small>${unit}</small></div>
        ${bar(r, norm, max, accent)}
        <div class="v-note">${note ? esc(note) + ' · ' : ''}норма${note ? '' : ' в покое'} ${norm[0]}–${norm[1]}</div>
      </div>`;
    return `<div class="vitals">
      ${card(`<span class="beat" style="animation-duration:${(60 / state.hr).toFixed(2)}s;color:${accent}">♥</span>Пульс`, v.hr, 'уд/мин', LAB_NORM.hr, isTraining() || isJob() || isDance() ? 190 : 160, v.hrNote)}
      ${card(`<span class="breath" style="animation-duration:${(60 / state.rr).toFixed(2)}s;background:${accent}"></span>Дыхание`, v.rr, 'вд/мин', LAB_NORM.rr, isTraining() || isJob() || isDance() ? 50 : 40, v.rrNote)}
    </div>`;
  }
  // панель раздела «Работа»: форма/внутри, обычный день/тяжёлый момент, вопросы
  function jobBody(sc, v) {
    const asked = lab.chat, e = EFFECTS[sc.id], bare = lab.effort && !lab.guard;
    return `
        <div class="seg" role="radiogroup" aria-label="Что показать">
          <button role="radio" aria-checked="${!lab.inside}" class="${lab.inside ? '' : 'on view'}" data-inside="0"><i></i>В форме</button>
          <button role="radio" aria-checked="${lab.inside}" class="${lab.inside ? 'on view' : ''}" data-inside="1"><i></i>Внутри тела</button>
        </div>
        <p class="lab-lead">${esc(sc.lead)}</p>
        <div class="seg moments" role="radiogroup" aria-label="Момент работы">
          ${[[0, 1, sc.calm.name, 'ok'], [1, 1, e.safe, 'work'], [1, 0, e.bare.name, 'bad']].map(([f, g, n, c]) => { const on = lab.effort === !!f && (!f || lab.guard === !!g); return `<button role="radio" aria-checked="${on}" class="${on ? 'on ' + c : ''}" data-moment="${f}${g}"><i></i>${esc(n)}</button>`; }).join('')}
        </div>
        ${bare && e.bare.urgent ? '<div class="call-box"><b>☎ Нужна срочная помощь: 112</b><span>Пожарные — 101, скорая — 103. Даже если потом стало легче, человека должен осмотреть врач.</span></div>' : ''}
        <div class="stage-note" style="--c:${bare ? '#ef4444' : sc.color}">${esc(v.text)}</div>
        <div style="height:10px"></div>
        ${vitalsHtml(v, bare ? '#ef4444' : lab.effort ? '#fb923c' : '#4ade80')}
        <div class="info-sec"><h5>Что сейчас с органами</h5>
          <div class="organs">${e.organs.map((o, i) => { const l = levelOf(o); return `<button class="${lab.part === o ? 'on' : ''}" aria-pressed="${lab.part === o}" data-organ="${i}" style="--c:${LEVEL[l]}"><span><b>${esc(o[1])}</b><em>${LEVEL_NAME[l]}</em></span>${lab.effort ? `<small>${esc(lab.guard ? o[3] : o[5])}</small>` : ''}</button>`; }).join('')}</div>
          <p class="skill-key">${lab.effort ? 'Нажмите на орган, чтобы увидеть его на модели.' : 'Сейчас всё спокойно. Выберите выше тяжёлый момент и сравните: с защитой и без неё.'}</p>
        </div>
        ${bare ? `<div class="info-sec"><h5>Что будет дальше</h5><dl class="course">${e.steps.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl></div>` : ''}
        <div class="info-sec"><h5>Задайте вопрос ${esc(sc.who)}</h5>
          <div class="chat" aria-live="polite">
            <p class="msg him"><b>${esc(sc.name)}</b>Здравствуйте! Спрашивайте, что интересно.</p>
            ${asked.map((i) => `<p class="msg me">${esc(sc.ask[i][0])}</p><p class="msg him"><b>${esc(sc.name)}</b>${esc(sc.ask[i][1])}</p>`).join('')}
          </div>
          <div class="asks">${sc.ask.map((q, i) => (asked.includes(i) ? '' : `<button data-ask="${i}">${esc(q[0])}</button>`)).join('')}</div>
        </div>
        <div class="info-sec"><h5>Что будет, если…</h5>
          ${sc.whatif.map(([q, a]) => `<details class="whatif"><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}
        </div>
        <div class="info-sec"><h5>Что происходит в организме</h5>
          <ol class="chain">${sc.chain.map(([s, c, t]) => `<li><span class="sys" style="--c:${c}">${esc(s)}</span>${esc(t)}</li>`).join('')}</ol>
        </div>
        <div class="info-sec"><h5>Если работать долго</h5><dl class="course">${sc.course.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl></div>
        <div class="info-sec signs-ok"><h5>Как себя берегут</h5><ul>${sc.protect.map((s) => `<li>${esc(s)}</li>`).join('')}</ul></div>`;
  }
  // панель раздела «Полководцы»
  function heroBody(sc, v) {
    const ill = lab.effort, asked = lab.chat, short = sc.name.replace(/ \(.*/, ''), [sure, sc2] = SURE[sc.sure];
    return `
        <button class="scan-btn" data-scan ${scan.t >= 0 ? 'disabled' : ''}>${scan.t >= 0 ? 'Сканирую…' : lab.inside ? 'Просканировать ещё раз' : 'Просканировать'}</button>
        <div class="seg" role="radiogroup" aria-label="Что показать">
          <button role="radio" aria-checked="${!lab.inside}" class="${lab.inside ? '' : 'on view'}" data-hin="0"><i></i>В костюме</button>
          <button role="radio" aria-checked="${lab.inside}" class="${lab.inside ? 'on view' : ''}" data-hin="1"><i></i>Органы</button>
        </div>
        <p class="lab-lead">${esc(sc.lead)}</p>
        <dl class="hero-facts">${sc.facts.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl>
        <div class="info-sec"><h5>Его слова</h5>${sc.words.map(([q, from, ok]) => `<figure class="quote"><blockquote>${esc(q)}</blockquote><figcaption><span class="${ok ? 'ok' : ''}">${ok ? 'Есть в источнике' : 'Приписывают'}</span>${esc(from)}</figcaption></figure>`).join('')}</div>
        <div class="info-sec"><h5>Здоровье и органы</h5>
          <div class="seg" role="radiogroup" aria-label="Время жизни">
            <button role="radio" aria-checked="${!ill}" class="${ill ? '' : 'on ok'}" data-hill="0"><i></i>В расцвете сил</button>
            <button role="radio" aria-checked="${ill}" class="${ill ? 'on bad' : ''}" data-hill="1"><i></i>${esc(sc.ill.name)}</button>
          </div>
          <div class="stage-note" style="--c:${ill ? '#ef4444' : sc.color}">${esc(v.text)}</div>
          <div style="height:10px"></div>
          ${vitalsHtml(v, ill ? '#ef4444' : '#4ade80')}
          <div class="organs" style="margin-top:10px">${sc.organs.map((o, i) => { const [l, t] = o[ill ? 3 : 2]; return `<button class="${lab.part === o ? 'on' : ''}" aria-pressed="${lab.part === o}" data-horgan="${i}" style="--c:${LEVEL[l]}"><span><b>${esc(o[1])}</b><em>${['В порядке', 'Беспокоит', 'Сильно болеет'][l]}</em></span><small>${esc(t)}</small></button>`; }).join('')}</div>
          <p class="skill-key">Нажмите на орган, чтобы увидеть его на модели. Пульс и дыхание примерные: тогда их не записывали.</p>
        </div>
        <div class="info-sec"><h5>Как он умер</h5><div class="stage-note" style="--c:${sc2}"><b style="color:${sc2}">${sure}.</b> ${esc(sc.end)}</div></div>
        <div class="info-sec signs-ok"><h5>А что сделали бы сегодня</h5><p class="lab-lead" style="margin:0">${esc(sc.today)}</p></div>
        <div class="info-sec"><h5>Жизнь по годам</h5><dl class="course">${sc.life.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl></div>
        <div class="info-sec"><h5>Правда или миф</h5><details class="whatif"><summary>${esc(sc.myth[0])}</summary><p><b>Миф.</b> ${esc(sc.myth[1])}</p></details></div>
        <div class="info-sec"><h5>Задайте вопрос</h5>
          <div class="chat" aria-live="polite">
            <p class="msg him"><b>${esc(short)}</b>Приветствую! О чём хотите узнать?</p>
            ${asked.map((i) => `<p class="msg me">${esc(sc.ask[i][0])}</p><p class="msg him"><b>${esc(short)}</b>${esc(sc.ask[i][1])}</p>`).join('')}
          </div>
          <div class="asks">${sc.ask.map((q, i) => (asked.includes(i) ? '' : `<button data-ask="${i}">${esc(q[0])}</button>`)).join('')}</div>
        </div>`;
  }
  // панель раздела «Футболисты»
  function footBody(sc, v) {
    const on = lab.effort;
    return `
        <button class="scan-btn" data-scan ${scan.t >= 0 ? 'disabled' : ''}>${scan.t >= 0 ? 'Сканирую…' : lab.inside ? 'Просканировать ещё раз' : 'Просканировать: что внутри?'}</button>
        <div class="parts foot-views" role="group" aria-label="Что показать">${VIEWS.map((q, i) => `<button class="${i === lab.view ? 'on' : ''}" aria-pressed="${i === lab.view}" data-fview="${i}">${i ? q[0] : 'В форме'}</button>`).join('')}</div>
        <p class="lab-lead">${esc(sc.lead)}</p>
        <dl class="hero-facts">${sc.facts.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl>
        <div class="info-sec"><h5>Коронный приём</h5><div class="stage-note" style="--c:${sc.color}"><b>${esc(sc.skill[0])}.</b> ${esc(sc.skill[1])}</div></div>
        <div class="info-sec"><h5>Что работает в теле футболиста</h5>
          <div class="seg" role="radiogroup" aria-label="Когда">
            <button role="radio" aria-checked="${!on}" class="${on ? '' : 'on ok'}" data-hill="0"><i></i>Перед игрой</button>
            <button role="radio" aria-checked="${on}" class="${on ? 'on work' : ''}" data-hill="1"><i></i>Во время матча</button>
          </div>
          <div class="stage-note" style="--c:${on ? '#fb923c' : '#4ade80'}">${esc(v.text)}</div>
          <div style="height:10px"></div>
          ${vitalsHtml(v, on ? '#fb923c' : '#4ade80')}
          <div class="organs" style="margin-top:10px">${sc.organs.map((o, i) => { const [l, t] = o[on ? 3 : 2]; return `<button class="${lab.part === o ? 'on' : ''}" aria-pressed="${lab.part === o}" data-horgan="${i}" style="--c:${FOOT_LEVEL[l]}"><span><b>${esc(o[1])}</b><em>${['Отдыхает', 'Работает', 'Работает изо всех сил'][l]}</em></span><small>${esc(t)}</small></button>`; }).join('')}</div>
          <p class="skill-key">Нажмите на орган, чтобы увидеть его на модели. Числа примерные, для тренированного взрослого.</p>
        </div>
        <div class="info-sec signs-ok"><h5>Попробуйте сами</h5><p class="lab-lead" style="margin:0">${esc(sc.train)}</p></div>
        <div class="info-sec"><h5>Карьера по годам</h5><dl class="course">${sc.life.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl></div>
        <div class="info-sec"><h5>Правда или миф</h5><details class="whatif"><summary>${esc(sc.myth[0])}</summary><p><b>Миф.</b> ${esc(sc.myth[1])}</p></details></div>
        <button class="btn wide" data-fshare>Поделиться ссылкой</button>`;
  }
  // панель раздела «Танцы»
  function danceBody(sc, v) {
    const st = lab.stage, asked = lab.chat;
    return `
        <div class="deck">
          <button data-dance="pause" class="${dance.paused ? 'on' : ''}">${dance.paused ? '▶ Танцевать' : '❚❚ Пауза'}</button>
          <button data-dance="music" aria-pressed="${music.on}" class="${music.on ? 'on' : ''}">${music.on ? '♫ Музыка включена' : '♫ Музыка выключена'}</button>
          <button data-dance="song" class="${music.song ? 'on' : ''}" title="Открыть песню с компьютера или телефона">${music.song ? `♫ ${esc(music.song.name.slice(0, 28))} · ${music.song.bpm} уд/мин` : '🎵 Своя песня'}</button>
          ${music.song ? '<button data-dance="nosong">✕ Музыка сайта</button>' : ''}
          <input type="file" accept="audio/*,.mp3,.m4a,.wav,.ogg" hidden data-songfile>
          <button data-dance="random">⚄ Случайный танец</button>
          <button data-dance="mix" aria-pressed="${dance.mix}" class="${dance.mix ? 'on' : ''}">∞ Дискотека нон‑стоп</button>
        </div>
        <p class="skill-key song-note">${music.song ? 'Танцор слушает вашу песню и двигается в её ритм. Песня остаётся у вас: файл никуда не отправляется.' : 'Хотите под настоящую песню? Нажмите «Своя песня» и выберите музыку с компьютера или телефона: танцор сам найдёт ритм.'}</p>
        <p class="lab-lead">${esc(sc.lead)}</p>
        <div class="info-sec"><h5>Кого показать</h5><div class="parts">${VIEWS.map((q, i) => `<button class="${i === dance.view ? 'on' : ''}" aria-pressed="${i === dance.view}" data-dview="${i}">${q[0]}</button>`).join('')}</div></div>
        <div class="info-sec"><h5>Темп</h5><div class="parts">${TEMPO.map((q, i) => `<button class="${i === dance.tempo ? 'on' : ''}" aria-pressed="${i === dance.tempo}" data-tempo="${i}">${q[0]}</button>`).join('')}</div></div>
        <div class="info-sec"><h5>Что будет, если танцевать…</h5>
          <div class="stages" role="radiogroup" aria-label="Сколько танцевать">${DANCE_TIME.map((t, i) => `<button role="radio" aria-checked="${i === st}" class="${i === st ? 'on' : i < st ? 'past' : ''}" data-stage="${i}"><i></i>${t}</button>`).join('')}</div>
          <div class="stage-note" style="--c:${sc.color}">${esc(DANCE_STAGES[st])}</div>
        </div>
        ${vitalsHtml(v, '#fb923c')}
        <p class="skill-key" style="margin:8px 0 0">Энергия: ${esc(sc.kcal)}, примерно для взрослого весом 70 кг.</p>
        <div class="info-sec"><h5>Что работает в теле</h5>
          <div class="organs">${sc.body.map((o, i) => `<button class="${lab.part === o ? 'on' : ''}" aria-pressed="${lab.part === o}" data-dbody="${i}" style="--c:${sc.color}"><span><b>${esc(o[1])}</b></span><small>${esc(o[2])}</small></button>`).join('')}</div>
          <p class="skill-key">Нажмите, и эта часть засветится прямо в танце.</p>
        </div>
        <div class="info-sec"><h5>Задайте вопрос танцору</h5>
          <div class="chat" aria-live="polite">
            <p class="msg him"><b>Танцор</b>Привет! Спрашивай, я отвечу прямо на ходу.</p>
            ${asked.map((i) => `<p class="msg me">${esc(sc.ask[i][0])}</p><p class="msg him"><b>Танцор</b>${esc(sc.ask[i][1])}</p>`).join('')}
          </div>
          <div class="asks">${sc.ask.map((q, i) => (asked.includes(i) ? '' : `<button data-ask="${i}">${esc(q[0])}</button>`)).join('')}</div>
        </div>
        <div class="info-sec"><h5>Что будет, если…</h5>${sc.whatif.map(([q, a]) => `<details class="whatif"><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</div>
        <div class="info-sec signs-ok"><h5>Как танцевать безопасно</h5><ul><li>Разминка 5 минут до и спокойные шаги после</li><li>Свободное место вокруг и нескользкая обувь</li><li>Вода и отдых, когда устали</li></ul></div>
        <div class="info-sec signs-bad"><h5>Остановитесь и звоните 112</h5><ul><li>Боль или сильное сжатие в груди</li><li>Человек теряет сознание</li><li>Не хватает воздуха, и в покое не проходит</li></ul></div>`;
  }
  // панель раздела «Тренировки»: этап времени, отдых/занятие, шкалы
  function trainingBody(sc, v) {
    const st = lab.stage, p = lab.part;
    return `
        <div class="stages" role="radiogroup" aria-label="Сколько времени заниматься">
          ${STAGES.map((t, i) => `<button role="radio" aria-checked="${i === st}" class="${i === st ? 'on' : i < st ? 'past' : ''}" data-stage="${i}"><i></i>${t}</button>`).join('')}
        </div>
        <div class="stage-note" style="--c:${sc.color}"><b>${STAGES[st]}.</b> ${esc(sc.stages[st])}</div>
        <div class="seg" role="radiogroup" aria-label="Отдых или занятие">
          <button role="radio" aria-checked="${!lab.effort}" class="${lab.effort ? '' : 'on ok'}" data-effort="0"><i></i>В покое</button>
          <button role="radio" aria-checked="${lab.effort}" class="${lab.effort ? 'on work' : ''}" data-effort="1"><i></i>Во время занятия</button>
        </div>
        ${vitalsHtml(v, lab.effort ? '#fb923c' : '#4ade80')}
        <div class="info-sec"><h5>Что меняется</h5>
          ${sc.skills.map(([n, a]) => `<div class="skill"><span>${esc(n)}</span><div class="sbar" role="img" aria-label="${esc(n)}: было ${a[0]}, стало ${a[st]} из 100, условная шкала"><i style="width:${a[st]}%;background:${sc.color}"></i><em style="left:${a[0]}%"></em></div></div>`).join('')}
          <p class="skill-key">Чёрточка — уровень в первый день. Шкала условная.</p>
        </div>
        ${sc.parts ? `<div class="info-sec"><h5>${esc(sc.partsTitle)}</h5><div class="parts">${sc.parts.map((q) => `<button class="${q === p ? 'on' : ''}" aria-pressed="${q === p}" data-part="${q.id}">${esc(q.name)}</button>`).join('')}</div>${p ? `<div class="stage-note" style="--c:${sc.color}"><b>${esc(p.name)}.</b> ${esc(p.t)}</div>` : ''}</div>` : ''}
        <p class="lab-lead">${esc(sc.lead)}</p>
        <div class="info-sec"><h5>Что происходит в организме</h5>
          <ol class="chain">${sc.chain.map((c) => `<li><span class="sys" style="--c:${c.c}">${esc(c.sys)}</span>${esc(c.t)}</li>`).join('')}</ol>
        </div>
        <div class="info-sec"><h5>Если бросить</h5><p class="lab-lead">${esc(sc.stop)}</p></div>
        <div class="info-sec signs-ok"><h5>Как заниматься безопасно</h5><ul>${sc.help.map((s) => `<li>${esc(s)}</li>`).join('')}</ul></div>
        <div class="info-sec signs-bad"><h5>Остановитесь и звоните 112</h5><ul>${STOP_SIGNS.map((s) => `<li>${esc(s)}</li>`).join('')}</ul></div>`;
  }
  function render() {
    const sc = lab.scenario, v = vitals(), urgent = lab.mode === 'urgent';
    atlas.classList.toggle('lab-urgent', urgent);
    sos.classList.toggle('urgent', urgent);
    atlas.classList.toggle('hero-on', isHero());
    sos.hidden = isFoot() || (isDance() || isHero()) && sheet(); // на телефоне плашка закрыла бы голову танцора, совет про 112 есть в панели
    const accent = urgent ? '#f87171' : '#4ade80';
    const kind = kindOf(sc), ill = kind === 'disease', train = kind === 'training', job = kind === 'job', dan = kind === 'dance', fb = kind === 'foot', hero = kind === 'hero' || fb, list = LISTS[kind];
    const scroll = panel.querySelector('.scen-list')?.scrollLeft || 0;
    panel.innerHTML = `
      <div class="lab-top">
        <div class="lab-grab"><button id="labCollapse" class="lab-collapse" aria-label="${lab.collapsed ? 'Развернуть панель' : 'Свернуть панель'}">${lab.collapsed ? '▲' : '▼'}</button></div>
        <div class="kind six ${LISTS.hero.length ? 'seven' : ''}" role="tablist" aria-label="Раздел">
          ${[['injury', 'Травмы'], ['disease', 'Болезни'], ['training', 'Тренировки'], ['job', 'Работа'], ['dance', 'Танцы'], ['foot', 'Футболисты'], ...(LISTS.hero.length ? [['hero', 'Полководцы']] : [])].map(([k, t]) => `<button role="tab" aria-selected="${k === kind}" class="${k === kind ? 'on' : ''}" data-kind="${k}">${t} <small>${LISTS[k].length}</small></button>`).join('')}
        </div>
        <div class="scen-list" role="tablist">
          ${list.map((s) => `<button class="scen ${s === sc ? 'on' : ''}" data-sc="${s.id}" role="tab" aria-selected="${s === sc}" style="--c:${s.color}"><i>${s.icon}</i>${esc(s.name)}</button>`).join('')}
        </div>
      </div>
      <div class="lab-body ${lab.shown === sc ? 'still' : ''}">
        <div class="lab-title" style="--c:${sc.color}">
          <span class="lab-ico">${sc.icon}</span>
          <div><h2>${esc(sc.name)}</h2><div class="zone-name">${hero ? esc(sc.years) + ', ' : (dan ? 'Что развивает' : job ? 'Труднее всего' : train ? 'Что тренируется' : ill ? 'Где болезнь' : 'Зона воздействия') + ': '}<b>${esc(sc.zoneName)}</b></div></div>
        </div>
        ${fb ? footBody(sc, v) : hero ? heroBody(sc, v) : dan ? danceBody(sc, v) : job ? jobBody(sc, v) : train ? trainingBody(sc, v) : `<div class="seg" role="radiogroup" aria-label="Состояние">
          <button role="radio" aria-checked="${!urgent}" class="${!urgent ? 'on ok' : ''}" data-mode="stable"><i></i>Стабильное состояние</button>
          <button role="radio" aria-checked="${urgent}" class="${urgent ? 'on bad' : ''}" data-mode="urgent"><i></i>Требуется срочная помощь</button>
        </div>
        ${urgent ? `<div class="call-box"><b>☎ Звоните 112 (скорая — 103)</b><span>Если вы видите такие признаки у настоящего человека — не ждите и не лечите сами: вызовите помощь и следуйте указаниям диспетчера.</span></div>` : ''}
        <p class="lab-lead">${esc(sc.lead)}</p>
        ${vitalsHtml(v, accent)}
        <div class="info-sec"><h5>${ill ? 'Что происходит в организме' : 'Как реагирует организм'}</h5>
          <ol class="chain">${sc.chain.map((c) => `<li><span class="sys" style="--c:${c.c}">${esc(c.sys)}</span>${esc(c.t)}</li>`).join('')}</ol>
        </div>
        ${sc.course ? `<div class="info-sec"><h5>Что будет дальше</h5><dl class="course">${sc.course.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl></div>` : ''}
        <div class="info-sec ${urgent ? 'signs-bad' : 'signs-ok'}"><h5>${urgent ? 'Признаки, при которых нужна срочная помощь' : esc(sc.stableTitle || 'Признаки стабильного состояния')}</h5>
          <ul>${v.signs.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>
        </div>
        <div class="info-sec"><h5>${ill ? 'Что делать' : 'Общие правила первой помощи'}</h5>
          <ul>${urgent ? '<li><b>Сначала вызовите скорую: 112 или 103</b></li>' : ''}${sc.help.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>
        </div>`}
        <p class="disclaimer">${fb ? 'Фигура условная, это не точный портрет. Органы обычные, как в атласе: о здоровье самого футболиста здесь ничего нет. Сайт не связан с игроками, сборными и клубами.' : hero ? 'Внешность и костюм условные, по портретам и описаниям. Диагнозы людей прошлого — это версии историков и врачей. Ответы написаны заранее, это не настоящие слова героя.' : dan ? 'Учебная схема для здорового взрослого: числа примерные, движения упрощены. Ответы написаны заранее. При болезни сначала спросите врача.' : job ? 'Учебная схема для здорового взрослого: числа примерные, у каждого человека всё немного иначе. Ответы написаны заранее, это не настоящий специалист.' : train ? 'Учебная схема для здорового взрослого: шкалы условные, рост мышц показан с запасом, у каждого свой темп. При болезни или после перерыва сначала спросите врача.' : 'Учебная схема: значения пульса и дыхания примерные (для взрослого в покое), у детей нормы выше.'} Симулятор не ставит диагноз и не заменяет врача. Если человеку по‑настоящему плохо, звоните 112.</p>
      </div>`;
    const fresh = lab.shown !== sc; lab.shown = sc;
    panel.classList.toggle('min', lab.collapsed);
    panel.querySelectorAll('[data-sc]').forEach((b) => (b.onclick = () => { if (SC[b.dataset.sc] !== lab.scenario) { lab.mode = 'stable'; applyScenario(SC[b.dataset.sc]); } }));
    const row = panel.querySelector('.scen-list'), cur = row.querySelector('.scen.on'); row.scrollLeft = scroll;
    if (fb && fresh && cur && (cur.offsetLeft < row.scrollLeft || cur.offsetLeft + cur.offsetWidth > row.scrollLeft + row.clientWidth)) row.scrollLeft = cur.offsetLeft - 40; // выбранный игрок виден в ряду
    panel.querySelectorAll('[data-kind]').forEach((b) => (b.onclick = () => {
      if (b.dataset.kind === kind) return;
      lab.mode = 'stable';
      applyScenario(LISTS[b.dataset.kind][0]);
      panel.querySelector('.scen-list').scrollLeft = 0;
    }));
    panel.querySelectorAll('[data-mode]').forEach((b) => (b.onclick = () => setMode(b.dataset.mode)));
    panel.querySelectorAll('[data-stage]').forEach((b) => (b.onclick = () => setTraining({ stage: +b.dataset.stage })));
    panel.querySelectorAll('[data-dview]').forEach((b) => (b.onclick = () => setDance({ view: +b.dataset.dview })));
    panel.querySelectorAll('[data-tempo]').forEach((b) => (b.onclick = () => setDance({ tempo: +b.dataset.tempo })));
    panel.querySelectorAll('[data-dbody]').forEach((b) => (b.onclick = () => pickBody(sc.body[+b.dataset.dbody])));
    panel.querySelectorAll('[data-dance]').forEach((b) => (b.onclick = () => {
      const a = b.dataset.dance;
      if (a === 'pause') setDance({ paused: !dance.paused });
      else if (a === 'music') { music.toggle(); render(); }
      else if (a === 'song') panel.querySelector('[data-songfile]').click();
      else if (a === 'nosong') { music.clearSong(); if (!dance.paused) music.play(sc.id, dance.beat); render(); }
      else if (a === 'random') { dance.paused = false; nextDance(); }
      else { dance.mix = !dance.mix; dance.until = dance.beat + 16; if (dance.mix && dance.paused) setDance({ paused: false }); else render(); }
    }));
    const sf = panel.querySelector('[data-songfile]');
    if (sf) sf.onchange = async () => {
      const f = sf.files[0], btn = panel.querySelector('[data-dance="song"]');
      if (!f) return;
      if (btn) { btn.textContent = '⏳ Слушаю ритм…'; btn.disabled = true; }
      try {
        await music.loadSong(f);
        if (dance.paused) dance.paused = false;
        if (isDance()) startDance(lab.scenario);
        render();
      } catch (e) {
        if (btn) { btn.disabled = false; btn.textContent = '✕ Этот файл не открылся'; }
        setTimeout(render, 2500);
      }
    };
    const sb = panel.querySelector('[data-scan]'); if (sb) sb.onclick = startScan;
    panel.querySelectorAll('[data-fview]').forEach((b) => (b.onclick = () => { scanOff(); const i = +b.dataset.fview; setInside(i > 0, i); }));
    const fs = panel.querySelector('[data-fshare]'); if (fs) fs.onclick = () => shareLink(sc.id, sc.name, ctx.toast);
    panel.querySelectorAll('[data-hin]').forEach((b) => (b.onclick = () => { scanOff(); setInside(b.dataset.hin === '1'); }));
    panel.querySelectorAll('[data-hill]').forEach((b) => (b.onclick = () => { lab.effort = b.dataset.hill === '1'; applyVitals(); render(); }));
    panel.querySelectorAll('[data-horgan]').forEach((b) => (b.onclick = () => pickOrgan(sc.organs[+b.dataset.horgan])));
    panel.querySelectorAll('[data-effort]').forEach((b) => (b.onclick = () => setTraining({ effort: b.dataset.effort === '1' })));
    panel.querySelectorAll('[data-moment]').forEach((b) => (b.onclick = () => setMoment(b.dataset.moment[0] === '1', b.dataset.moment[1] === '1')));
    panel.querySelectorAll('[data-organ]').forEach((b) => (b.onclick = () => pickOrgan(EFFECTS[sc.id].organs[+b.dataset.organ])));
    panel.querySelectorAll('[data-inside]').forEach((b) => (b.onclick = () => { lab.inside = b.dataset.inside === '1'; applyLook(sc); flyToScenario(sc); render(); }));
    panel.querySelectorAll('[data-ask]').forEach((b) => (b.onclick = () => {
      const top = panel.scrollTop;
      lab.chat.push(+b.dataset.ask);
      render();
      panel.scrollTop = top;
      panel.querySelector('.chat').lastElementChild.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }));
    panel.querySelectorAll('[data-part]').forEach((b) => (b.onclick = () => pickPart(sc.parts.find((p) => p.id === b.dataset.part))));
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
  lab.setDev = (on) => {
    LISTS.dance = on ? [...DANCES, ...DEV_DANCES] : DANCES;
    LISTS.disease = on ? [...DISEASES, ...DEV_DISEASES] : DISEASES;
    LISTS.hero = on ? HEROES : [];
    if (!lab.scenario) return;
    if (!on && !LISTS[kindOf(lab.scenario)].includes(lab.scenario)) { if (lab.active) applyScenario(SCENARIOS[0]); else lab.scenario = null; } else if (lab.active) render();
  };
  // смена модели: мышцы и костюм возвращаются к исходным, потом сценарий начинается заново
  lab.refit = (sex, fn) => {
    for (const id of [...grown.keys()]) setGrowth(id, 0);
    rest.clear(); gear.wear(null); fn(); gear.refit(sex);
    if (lab.active) applyScenario(lab.scenario);
  };
  // танцор на заставке: без звука, лаборатория потом открывается как обычно
  lab.intro = (on) => {
    if (on) { lab.quiet = true; lab.scenario = SC.disco; lab.enter(); } else { lab.exit(); lab.quiet = false; lab.scenario = null; }
  };
  lab.open = (id) => { lab.mode = 'stable'; applyScenario(SC[id]); };
  lab.exit = () => {
    if (!lab.active) return;
    lab.active = false;
    restoreEmissive(lab.focused); restoreEmissive(lab.tinted);
    for (const id of [...grown.keys()]) setGrowth(id, 0);
    rest.clear();
    gear.wear(null); air.set(null, null); stopDance(); scanOff(); face(null); ball.mesh.visible = false; atlas.classList.remove('hero-on');
    for (const [id, q] of [...soot]) setSoot(id, 0, q.color);
    state.heartK = state.breathK = 1;
    state.labHide.clear();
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
    updateGrowth(dt);
    updateDance(dt);
    updateHero(dt, t, beatPhase);
    gear.update((isDance() ? dance.view > 0 : lab.inside) && state.clothFade < 0.07); // костюм уходит только вместе с кожей: тело без одежды не показываем // внутри тела снаряжение не заслоняет органы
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
    const hot = urgent || isDance() || lab.effort && (isTraining() || isJob());
    const amt = (hot ? 0.32 : 0.2) + (hot ? 0.22 : 0.14) * beatPhase;
    if (!isJob() && !isHero()) for (const id of lab.focused) paint(id, sc.glow || sc.color, amt);
    updateEffects(dt, t, beatPhase);
    if (sc.tint) paint('skin', sc.tint, (urgent ? 0.22 : 0.12) + 0.06 * Math.sin(t * 2 * speed));

    // подпись зоны
    let anchor = best ? best.s.p : null;
    if (!anchor && !isTraining() && !isJob() && !isDance() && !isHero() && !sc.spots.length) anchor = new THREE.Vector3(0.2, 1.25, 0.1);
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
  lab.dance = dance;
  lab.gear = gear.group;
  Object.defineProperty(lab, 'dressed', { get: () => !!gear.look });
  return lab;
}
