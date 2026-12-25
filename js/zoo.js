// =============================================================
//  zoo.js — животные. Пёс Пульс и кот Томми доступны всем, кошка
//  Снежинка прячется в секретном режиме. Слои, подписи, карточки
//  органов, сравнение с человеком, походка, сценки и танцпол.
// =============================================================
import * as THREE from 'three';
import { buildPet, CAT, TOMMY } from './cat.js';
import { DOG, DOG_INFO, DOG_TABLE, DOG_ASK } from './dog.js';
import { bark, pant, purr, meow, tsk, chime } from './sound.js';
import { makeSpecs, DEFAULT } from './specs.js';
import { initPetStage } from './petstage.js';
import { initPetTalk } from './pettalk.js';
import { DANCES } from './petmoves.js';
import { stem, words } from './petmind.js';
import { settings } from './perf.js';

const LAYERS = [['fur', 'Шерсть', '#c99a62'], ['muscles', 'Мышцы', '#c0392b'], ['skeleton', 'Скелет', '#e8dcc2'], ['organs', 'Органы', '#e6805a'], ['vessels', 'Сосуды', '#e53950'], ['nerves', 'Нервы', '#f2cf4a']];
const PRESET = [['Снаружи', ['fur']], ['Мышцы', ['muscles']], ['Скелет', ['skeleton']], ['Органы', ['fur', 'organs']], ['Сосуды', ['fur', 'vessels', 'organs']], ['Нервы', ['fur', 'nerves', 'skeleton']], ['Всё внутри', ['fur', 'skeleton', 'organs', 'vessels', 'nerves']]];
// id: [название, что делает у кошки, сравнение с человеком]
const INFO = {
  fur: ['Шерсть и кожа', 'Греет, защищает от солнца и царапин. Есть мягкий подшёрсток и длинные остевые волосы. Испугавшись, кошка поднимает шерсть и кажется больше.', 'У человека волосы на теле почти незаметны, зато он потеет всей кожей. Кошка потеет в основном подушечками лап.'],
  eyes: ['Глаза', 'Зрачок сужается в щёлку на свету и широко раскрывается в темноте. За сетчаткой есть блестящий слой, поэтому глаза ночью светятся.', 'Кошке хватает примерно в шесть раз меньше света, чем нам. Зато красный цвет она почти не различает.'],
  nose: ['Нос', 'Обоняние для кошки важнее вкуса: по запаху она узнаёт еду, людей и свою территорию.', 'Кошка чувствует запахи во много раз лучше человека.'],
  whiskers: ['Усы (вибриссы)', 'Это органы осязания. Они чувствуют движение воздуха и помогают понять, пролезет ли кошка в щель.', 'У человека таких чувствительных волос нет. Стричь кошке усы нельзя.'],
  mJaw: ['Жевательные мышцы', 'Сжимают челюсти. Они сильные, потому что кошка рвёт пищу, а не перетирает её.', 'Человек умеет двигать челюстью вбок и жевать, а кошка — почти нет.'],
  mNeck: ['Мышцы шеи', 'Держат голову и быстро поворачивают её за добычей.', 'У человека голова стоит на позвоночнике сверху, а кошка держит её на весу.'],
  mShoulder: ['Мышцы плеча', 'Держат лопатку, которая у кошки свободно скользит. Поэтому шаг длинный и бесшумный.', 'У человека плечо соединено с грудиной ключицей, а у кошки лопатка висит только на мышцах.'],
  mArm: ['Плечо: бицепс и трицепс', 'Сгибают и разгибают локоть, смягчают приземление.', 'Мышцы те же, что в нашей руке.'],
  mFore: ['Мышцы предплечья', 'Двигают лапой и выпускают когти.', 'Когда мы сжимаем кулак, работают похожие мышцы.'],
  mChest: ['Грудные мышцы', 'Сводят передние лапы и помогают ставить их в одну линию.', 'Есть и у нас, на том же месте.'],
  mBack: ['Мышцы спины', 'Сгибают и разгибают гибкую спину. На бегу она работает как пружина.', 'У человека эти мышцы держат тело вертикально.'],
  mLat: ['Широчайшая мышца', 'Тянет переднюю лапу назад: кошка отталкивается и лезет вверх.', 'Нам она нужна, чтобы подтягиваться.'],
  mAbs: ['Мышцы живота', 'Поддерживают органы снизу, помогают изогнуть спину дугой.', 'У нас это пресс.'],
  mGlute: ['Ягодичные мышцы', 'Разгибают бедро в прыжке.', 'У человека они крупнее: держат тело прямо при ходьбе.'],
  mThigh: ['Четырёхглавая мышца бедра', 'Выпрямляет колено. Главный «мотор» прыжка.', 'Кошка прыгает в высоту в пять и больше раз выше своего роста в холке.'],
  mHam: ['Задние мышцы бедра', 'Сгибают колено и толкают тело вперёд.', 'Такие же есть у нас.'],
  mCalf: ['Икроножная мышца', 'Разгибает скакательный сустав, толкает с пальцев.', 'Кошка всё время ходит «на цыпочках», а человек опирается на всю стопу.'],
  mTail: ['Мышцы хвоста', 'Двигают хвостом для равновесия и настроения.', 'У человека хвоста нет, остался маленький копчик.'],
  cSkull: ['Череп', 'Короткая морда и огромные глазницы: глаза направлены вперёд, как у охотника.', 'У человека большую часть черепа занимает мозг, а у кошки заметнее глаза и челюсти.'],
  cJaw: ['Нижняя челюсть', 'Двигается вверх и вниз, как ножницы.', 'Наша челюсть умеет ещё и ходить в стороны.'],
  cTeeth: ['Зубы', 'У взрослой кошки 30 зубов. Клыки хватают, а острые боковые зубы режут.', 'У взрослого человека до 32 зубов, и у нас есть плоские, чтобы перетирать.'],
  cNeck: ['Шейные позвонки', 'Их семь, и шея очень подвижная.', 'У человека тоже семь. И у жирафа!'],
  cThor: ['Грудные позвонки', 'Тринадцать позвонков, к ним крепятся рёбра.', 'У человека их двенадцать.'],
  cLumb: ['Поясничные позвонки', 'Семь длинных позвонков. За счёт них спина так сильно гнётся.', 'У человека пять.'],
  cSacr: ['Крестец', 'Три сросшихся позвонка соединяют спину с тазом.', 'У человека срослись пять.'],
  cTailB: ['Хвостовые позвонки', 'Обычно около двадцати маленьких позвонков. Хвост помогает держать равновесие.', 'У человека вместо хвоста копчик из 3–5 косточек.'],
  cRibs: ['Рёбра', 'Тринадцать пар защищают сердце и лёгкие.', 'У человека двенадцать пар.'],
  cStern: ['Грудина', 'Цепочка из восьми косточек снизу груди.', 'У взрослого человека это почти единая плоская кость.'],
  cScap: ['Лопатка', 'Лежит сбоку груди и скользит при шаге. Заметна, когда кошка крадётся.', 'У нас лопатки на спине.'],
  cClav: ['Ключица', 'Крошечная и не соединена с другими костями. Поэтому кошка пролезает там, где прошла голова.', 'У человека ключица длинная и крепко держит плечо.'],
  cHum: ['Плечевая кость', 'Верхняя кость передней лапы. Почти спрятана в теле.', 'То, что выглядит как «колено» спереди, на самом деле запястье.'],
  cRad: ['Лучевая и локтевая кости', 'Позволяют немного поворачивать лапу, чтобы ловить и умываться.', 'Такие же две кости есть в нашем предплечье.'],
  cPawF: ['Кости передней лапы', 'Пять пальцев, один из них высоко и не касается земли.', 'Тот самый пятый палец похож на наш большой.'],
  cPelv: ['Таз', 'Узкий и вытянутый, соединяет задние лапы с позвоночником.', 'Наш таз широкий, как чаша: он держит органы, потому что мы ходим прямо.'],
  cFem: ['Бедренная кость', 'Самая длинная кость кошки. Передаёт силу прыжка.', 'И у человека она самая длинная.'],
  cPat: ['Коленная чашечка', 'Защищает колено. У кошки оно высоко, почти под животом.', 'Устроена как у нас.'],
  cTib: ['Кости голени', 'Большая и тонкая малая берцовые кости.', 'Те же две кости, что у человека.'],
  cPawH: ['Кости задней лапы', 'Четыре пальца и длинная стопа. Пятка поднята высоко.', 'То, что гнётся сзади, как «колено назад», — это пятка.'],
  cClaws: ['Когти', 'Спрятаны в мягких чехлах, поэтому не тупятся и не стучат. Мышцы выпускают их за мгновение.', 'У нас ногти плоские и не прячутся.'],
  cBrain: ['Мозг', 'Весит около 30 граммов. Особенно развиты движение, равновесие, слух и зрение.', 'Мозг человека весит около 1300–1400 граммов.'],
  cHeart: ['Сердце', 'Четыре камеры, как у нас. В покое бьётся 120–180 раз в минуту.', 'У человека 60–90 ударов. Чем меньше животное, тем чаще бьётся сердце.'],
  cLungs: ['Лёгкие', 'Кошка делает 16–30 вдохов в минуту, во сне меньше.', 'Взрослый человек дышит 12–20 раз в минуту.'],
  cDia: ['Диафрагма', 'Главная дыхательная мышца. Помогает и мурлыкать: кошка мурчит и на вдохе, и на выдохе.', 'У нас она стоит горизонтально, а у кошки почти вертикально.'],
  cLiver: ['Печень', 'Обезвреживает вредное и запасает энергию. Многие наши лекарства и продукты она переработать не может.', 'Поэтому человеческие таблетки, шоколад и лук кошкам опасны.'],
  cGall: ['Жёлчный пузырь', 'Копит жёлчь, которая помогает переваривать жир.', 'Работает так же, как у нас.'],
  cStom: ['Желудок', 'Маленький и очень кислый: рассчитан на частую мясную еду.', 'Кошка ест часто и понемногу, а человек — 3–5 раз в день.'],
  cSpl: ['Селезёнка', 'Очищает кровь от старых клеток и хранит запас.', 'Лежит слева, как у человека.'],
  cPan: ['Поджелудочная железа', 'Делает сок для пищеварения и инсулин.', 'У кошек тоже бывает диабет.'],
  cKid: ['Почки', 'Очень сильно сгущают мочу, поэтому кошка может пить мало. Они же — слабое место пожилых кошек.', 'Предки кошек жили в пустыне, а наши почки тратят больше воды.'],
  cInt: ['Тонкий кишечник', 'Всасывает питательные вещества. Он короткий, ведь мясо переваривается быстро.', 'У кошки кишечник примерно в 4 раза длиннее тела, у человека заметно длиннее.'],
  cColon: ['Толстый кишечник', 'Забирает воду и формирует стул.', 'У кошки он короче и проще, чем у нас.'],
  cBlad: ['Мочевой пузырь', 'Накапливает мочу. Если кошка часто садится в лоток, а мочи нет, нужно сразу к ветеринару.', 'Устроен похоже на наш.'],
  cTrach: ['Трахея и бронхи', 'Ведут воздух в лёгкие. Хрящевые кольца не дают трубке сжаться.', 'Такая же трубка есть у нас.'],
  cEso: ['Пищевод', 'Проталкивает пищу в желудок. По нему же возвращаются комочки шерсти.', 'Мы не вылизываемся, поэтому таких комочков у нас нет.'],
  cThyr: ['Щитовидная железа', 'Две дольки управляют скоростью обмена веществ.', 'У пожилых кошек она часто работает слишком быстро, а у людей чаще слишком медленно.'],
  cAdr: ['Надпочечники', 'Выделяют адреналин. Из‑за него шерсть встаёт дыбом.', 'От испуга и у нас бегут мурашки: это тот же рефлекс.'],
  cUret: ['Мочеточники', 'Тонкие трубочки от почек к мочевому пузырю.', 'Есть и у человека.'],
  cAorta: ['Аорта', 'Главная артерия: несёт кровь от сердца вдоль спины.', 'Идёт так же, только у нас позвоночник стоит вертикально.'],
  cCarot: ['Сонные артерии', 'Несут кровь к голове и мозгу.', 'У человека их тоже две.'],
  cArtF: ['Артерии передних лап', 'Питают мышцы и подушечки лап.', 'Как артерии наших рук.'],
  cArtH: ['Артерии задних лап', 'На бедренной артерии ветеринар считает пульс.', 'У человека пульс обычно считают на запястье.'],
  cArtB: ['Артерии живота и хвоста', 'Снабжают почки, желудок, кишечник и хвост.', 'К хвосту у нас крови не нужно.'],
  cCava: ['Полые вены', 'Возвращают кровь к сердцу спереди и сзади.', 'У нас они называются верхняя и нижняя.'],
  cJug: ['Яремные вены', 'Отводят кровь от головы.', 'Есть и у человека.'],
  cVeins: ['Вены лап', 'Из вены на передней лапе берут кровь на анализ.', 'У нас кровь берут из локтевого сгиба.'],
  cCord: ['Спинной мозг', 'Передаёт приказы мозга лапам и хвосту.', 'У кошки он длиннее относительно тела.'],
  cNervF: ['Нервы передних лап', 'Точные движения: ловить, умываться, трогать лапой.', 'Похожи на нервы наших рук.'],
  cSciat: ['Седалищный нерв', 'Самый толстый нерв, управляет задней лапой.', 'И у нас он самый толстый.'],
  cVagus: ['Блуждающий нерв', 'Успокаивает сердце, управляет пищеварением.', 'Когда вы гладите кошку, спокойнее бьётся и ваше сердце.'],
  cRibN: ['Межрёберные нервы', 'Управляют дыхательными мышцами между рёбрами.', 'Как у человека.'],
  cOptic: ['Зрительные нервы', 'Передают картинку от глаз в мозг.', 'Устроены так же.'],
};
const TABLE = [['Пульс в покое', '120–180', '60–90'], ['Вдохов в минуту', '16–30', '12–20'], ['Температура', '38–39,2 °C', '36,1–37,2 °C'], ['Костей', '≈ 240', '206'], ['Пар рёбер', '13', '12'], ['Зубов', '30', '32'], ['Сон', '12–16 ч', '7–9 ч'], ['Слышит звуки до', '≈ 64 кГц', '20 кГц']];
const ASK = [['Почему кошка падает на лапы?', 'Внутреннее ухо чувствует, где верх. Кошка за доли секунды поворачивает сначала голову и передние лапы, потом задние. Но с большой высоты она всё равно может пораниться.'], ['Почему кошка мурлычет?', 'Мозг посылает быстрые сигналы мышцам гортани, и они дрожат около 25 раз в секунду. Кошка мурчит от удовольствия, а иногда чтобы успокоиться.'], ['Что значит медленно моргать?', 'Так кошка показывает, что доверяет вам. Моргните медленно в ответ.'], ['Чем нельзя кормить кошку?', 'Кошкам нельзя шоколад, лук, чеснок, виноград и человеческие лекарства. Если кошка это съела, позвоните ветеринару.'], ['Когда нужен ветеринар?', 'Если кошка не ест больше суток, тяжело дышит, не может сходить в туалет или прячется и не встаёт.']];

// всё, чем звери отличаются в интерфейсе. hr и rr — для модели, wag — размах хвоста
const PETS = {
  // порядок здесь — порядок кнопок; who — имя на кнопке, secret — виден только в режиме разработчика
  cat: { S: CAT, INFO, TABLE, ASK, name: 'Кошка', nick: 'Кошка Снежинка', who: 'Снежинка', secret: true, coat: 'white', whole: 'Вся кошка', ask: 'Спросите про кошку', of: 'кошки', big: 'примерно в два раза', z: 0.17, hr: 150, rr: 24, wag: [0.13, 1.3, 0.05], y: 0.42, d: 1, up: [[0, 0.8, 0.57], [0, 0.6, -0.7], [0, 0.6, 0]], dn: [[0.06, 0, 0.39], [0.06, 0, -0.16]] },
  dog: { S: DOG, INFO: DOG_INFO, TABLE: DOG_TABLE, ASK: DOG_ASK, name: 'Собака', nick: 'Пёс Пульс', who: 'Пульс', whole: 'Вся собака', ask: 'Спросите про собаку', of: 'собаки', z: 0, hr: 95, rr: 22, wag: [0.1, 5.2, 0.02], y: 0.47, d: 1.13, up: [[0, 0.93, 0.53], [0, 0.93, -0.74], [0, 0.7, 0]], dn: [[0.07, 0, 0.27], [0.07, 0, -0.32]] },
};
PETS.tommy = { ...PETS.cat, S: TOMMY, name: 'Кот', nick: 'Кот Томми', who: 'Томми', secret: false, coat: 'tommy', whole: 'Весь кот', ask: 'Спросите про котов и кошек', of: 'кота', about: 'Томми — настоящий домашний кот. Полосы, пятна на боках и чёрный кончик хвоста у модели такие же, как на его фотографиях.', wag: [0.14, 1.6, 0.05], hr: 145 };

export function initZoo({ scene, camera, renderer, stage, panel, atlas, esc, flyTo, body, perf, wake, toast, isDev, backToGame, openDev, openAtlas, openIll, setSnow, light, catOpen }) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const zoo = { active: false, kind: 'cat', pets: PETS, get cat() { return P.full ? P.pet : null; }, get name() { return talking ? `Разговор: ${P.nick}` : floor ? `Танцпол: ${dance.name}` : P.nick; } };
  let P = PETS.cat, floor = false, talking = false, on = new Set(['fur']), sel = null, level = null, min = false, ask = -1;
  const canvas = renderer.domElement, tip = document.querySelector('#tooltip');
  const box = document.createElement('div'); box.className = 'zoo-labels'; box.hidden = true;
  box.innerHTML = '<svg aria-hidden="true"><path/></svg>'; stage.append(box);
  const path = box.querySelector('path');
  for (const q of Object.values(PETS)) { q.els = new Map(); q.pet = null; q.full = false; q.coat ||= q.S.coats[0].id; }
  const load = document.createElement('div'); load.className = 'zoo-load'; load.hidden = true; stage.append(load);

  const home = (dur = 900) => {
    const k = stage.clientWidth / Math.max(1, stage.clientHeight), phone = innerWidth <= 900, d = Math.max(2.15, (phone ? 2.42 : 2.7) / Math.max(0.42, k)) * P.d;
    const y = P.y - (phone ? 0.41 * P.d : 0); // на телефоне снизу панель: зверь стоит выше неё
    flyTo(new THREE.Vector3(0.86, 0.22, 0.42).normalize().multiplyScalar(d).add(new THREE.Vector3(0, y, 0)), new THREE.Vector3(0, y, 0), dur);
  };
  // собрать зверя: снаружи (для игры) или вместе со всеми органами (full). Каждая часть собирается один раз
  const step = (t) => { load.textContent = t; load.hidden = !zoo.active; return new Promise((r) => setTimeout(r, 30)); };
  zoo.need = (kind, full = false) => {
    const q = PETS[kind];
    q.job ||= buildPet(q.S, { structures: body.structures, step }).then((pet) => {
      pet.group.position.z = q.z; pet.group.visible = false; scene.add(pet.group);
      if (q.coat !== q.S.coats[0].id) pet.setCoat(q.coat);
      q.specs = makeSpecs(pet, q.S); q.specs.set({ ...DEFAULT[kind], ...((settings.specs || {})[kind] || {}) });
      q.pet = pet; perf.add(pet.group, { cell: 0.0095 }); if (level) pet.setFur(level.fur);
      return pet;
    });
    if (full) q.whole2 ||= q.job.then(async (pet) => {
      await pet.inside(step); perf.add(pet.group, { cell: 0.0095 });
      for (const s of pet.parts.values()) if (q.INFO[s.id]) { const b = document.createElement('button'); b.className = 'zl'; b.textContent = q.INFO[s.id][0]; b.onclick = () => select(s.id); b.style.opacity = 0; b.style.pointerEvents = 'none'; box.append(b); q.els.set(s.id, b); }
      q.full = true; show(q); return pet;
    });
    return full ? q.whole2 : q.job;
  };
  function build() {
    const q = P;
    zoo.need(zoo.kind, true).then(() => { if (P === q) { load.hidden = true; if (zoo.active && !floor) place(); } }, (e) => { console.error(e); load.hidden = false; load.textContent = 'Не получилось собрать модель. Обновите страницу.'; });
  }
  // поставить выбранного зверя на подиум
  function place() {
    for (const q of Object.values(PETS)) {
      if (q.pet) { q.pet.group.visible = q === P && q.full; q.pet.group.position.set(0, 0, q.z); q.pet.group.rotation.y = 0; q.pet.group.scale.setScalar(1); q.pet.U.uWalk.value.set(0, 0); }
      if (q !== P) for (const el of q.els.values()) { el.style.opacity = 0; el.style.pointerEvents = 'none'; }
    }
    act = null; path.setAttribute('d', ''); if (talking) { on = new Set(['fur']); sel = null; talk.open(zoo.kind); } show(); render(); if (meet && P === PETS.cat) enterScene(); renderer.shadowMap.needsUpdate = true; wake();
  }
  function choose(kind) {
    if (P === PETS[kind]) return;
    if (talking) talk.close(); if (sel) { sel = null; glow(); }
    P = PETS[kind]; zoo.kind = kind; ask = -1; petUntil = 0; tip.hidden = true;
    for (const s of [...on]) if (!LAYERS.some((l) => l[0] === s)) on.delete(s);
    if (zoo.active && !floor) { place(); if (!P.full) build(); home(); }
  }
  const cat = () => zoo.cat;
  const inner = () => [...on].some((l) => l !== 'fur');
  function show(q = P, on_ = on) {
    const c = q.pet, on = on_; if (!c) return;
    const deep = ['skeleton', 'organs', 'vessels', 'nerves'].some((l) => on.has(l)), ghost = on.has('fur') && inner(), one = sel && q === P && c.parts.get(sel).layer === 'organs'; // выбранный орган видно сквозь соседние
    for (const s of c.parts.values()) for (const m of s.meshes) {
      const face = s.layer === 'face';
      m.visible = face ? on.has('fur') && !ghost || (s.id === 'eyes' && !on.has('skeleton')) || (s.id === 'eyes' && ghost) : on.has(s.layer);
      const M = m.material, op = s.layer === 'fur' && ghost ? 0.2 : s.layer === 'muscles' && deep ? 0.3 : s.layer === 'organs' && one && s.id !== sel ? 0.22 : 1, tr = op < 1;
      if (M.transparent !== tr) { M.transparent = tr; M.needsUpdate = true; }
      if (s.layer === 'fur') { M.emissive.set('#7f93ad'); M.emissiveIntensity = ghost ? 0.45 : 0; }
      M.opacity = op; M.depthWrite = !tr; m.renderOrder = tr ? (s.layer === 'fur' ? 12 : 8) : 2; m.castShadow = !tr;
      m.userData.solid = !tr;
    }
    c.fuzz.visible = on.has('fur') && !ghost && !c.fuzz.userData.off; q.specs.show(on.has('fur') && !ghost);
    if (q === P) glow(); wake();
  }
  zoo.outside = (kind) => { if (PETS[kind].pet) show(PETS[kind], new Set(['fur'])); };
  function glow() { // выбранное подсвечено
    const c = cat(); if (!c) return;
    for (const s of c.parts.values()) for (const m of s.meshes) {
      if (s.id === sel && s.id !== 'fur') { if (!m.userData.keep) { m.userData.keep = m.material; const k = m.material.clone(); k.onBeforeCompile = m.material.onBeforeCompile; k.customProgramCacheKey = m.material.customProgramCacheKey; k.userData = m.material.userData; k.emissive.set('#1f8fc4'); k.emissiveIntensity = 0.75; m.material = k; } } else if (m.userData.keep) { m.material.dispose(); m.material = m.userData.keep; m.userData.keep = null; }
    }
  }
  function select(id) {
    if (id && !cat()) return; // модель ещё собирается
    if (sel && cat()) { sel = null; glow(); }
    sel = id;
    if (id) { const s = cat().parts.get(id), l = s.layer; if (l !== 'face' && !on.has(l)) on.add(l); min = false; }
    show(); render(); if (id) panel.querySelector('.lab-body').scrollTop = 0; if (id) panel.scrollTop = 0;
  }

  // ---------------- панель ----------------
  function render() {
    if (!zoo.active) return;
    const c = cat(), INFO = P.INFO, COATS = P.S.coats, info = sel && INFO[sel];
    panel.classList.toggle('min', min);
    const list = c ? LAYERS.filter(([id]) => on.has(id) && id !== 'fur').map(([id, name, col]) => `<h4>${name}</h4><div class="chips">${[...c.parts.values()].filter((s) => s.layer === id && INFO[s.id]).map((s) => `<button class="chip${s.id === sel ? ' on' : ''}" data-part="${s.id}" style="--c:${col}">${esc(INFO[s.id][0])}</button>`).join('')}</div>`).join('') : '';
    panel.innerHTML = `<div class="lab-top"><div class="lab-grab"><button class="lab-collapse" data-min aria-label="${min ? 'Развернуть панель' : 'Свернуть панель'}">${min ? '▲' : '▼'}</button></div>
        <div class="zoo-nav">${isDev() ? (floor ? '' : '<h3>Животные</h3>') : '<button class="btn back" data-game aria-label="Вернуться к игре">← <span class="lng">Вернуться к игре</span><span class="shr">Игра</span></button>'}${floor ? '' : `<div class="seg zoo-who" role="group" aria-label="Кто на сцене">${['dog', 'tommy', 'cat'].filter((k) => isDev() || !PETS[k].secret).map((k) => `<button data-kind="${k}" aria-pressed="${PETS[k] === P}" class="${PETS[k] === P ? 'on' : ''}">${PETS[k].who}</button>`).join('')}</div>`}<div class="seg zoo-tabs" role="group" aria-label="Раздел">${[['body', 'Как устроен', 'Тело'], ['talk', 'Поговорить', 'Чат'], ['floor', 'Танцпол', 'Танцы']].map(([k, t, s]) => { const me = k === (talking ? 'talk' : floor ? 'floor' : 'body'); return `<button data-tab="${k}" aria-pressed="${me}" aria-label="${t}" class="${me ? 'on' : ''}"><span class="lng">${t}</span><span class="shr">${s}</span></button>`; }).join('')}</div></div>${floor || talking ? '' : `<div class="chips zoo-pre">${PRESET.map(([t, l], i) => `<button class="chip${l.length === on.size && l.every((x) => on.has(x)) ? ' on' : ''}" data-pre="${i}">${t}</button>`).join('')}</div>`}</div>
      <div class="lab-body still">${talking ? talk.html() : floor ? dance.html() : `
        ${info ? `<article class="zoo-card"><button class="x" data-unsel aria-label="Закрыть карточку">✕</button><h2>${esc(info[0])}</h2><p>${esc(info[1])}</p><p class="cmp"><b>А у человека?</b> ${esc(info[2])}</p></article>` : `${found && P === PETS.cat ? '<div class="secret-found"><b>Вы раскрыли секрет!</b><span>Это Снежинка. Следы её лапок вы видели на льдинках. Она ходит, где хочет, но теперь будет ждать вас здесь.</span></div>' : ''}<h2>${P.nick}</h2>${P.about ? `<p>${P.about}</p>` : ''}<p>Нажмите на любую часть ${P.of} или выберите её в списке. ${P.big ? `Модель крупнее настоящей кошки ${P.big}, чтобы было видно мелкие органы.` : 'Размер модели — как у крупной собаки.'}</p>`}
        <div class="btn-row"><button class="btn accent" data-pet>Погладить</button>${P.S.id === 'dog' ? '<button class="btn" data-bark>Голос!</button><button class="btn" data-tsk>Понюхай!</button>' : '<button class="btn" data-meow>Позвать</button><button class="btn" data-hunt>Поиграть</button>'}<button class="btn" data-home>${P.whole}</button></div>${found ? '<button class="btn wide" data-more>Что ещё открылось?</button>' : ''}
        <h4>Слои</h4><div class="zoo-lay">${LAYERS.map(([id, t, col]) => `<label class="switch"><input type="checkbox" data-layer="${id}" ${on.has(id) ? 'checked' : ''}><i></i><span style="--c:${col}"><u></u>${t}</span></label>`).join('')}</div>
        ${list}
        ${COATS.length > 1 ? `<h4>Окрас</h4><div class="chips">${COATS.map((k) => `<button class="chip${k.id === P.coat ? ' on' : ''}" data-coat="${k.id}"><u style="background:${k.dot}"></u>${k.name}</button>`).join('')}</div>` : ''}
        <h4>${P.name} и человек</h4><table class="zoo-tab"><thead><tr><th></th><th>${P.name}</th><th>Человек</th></tr></thead><tbody>${P.TABLE.map((r) => `<tr><th>${r[0]}</th><td>${r[1]}</td><td>${r[2]}</td></tr>`).join('')}</tbody></table>
        <h4>${P.ask}</h4><div class="zoo-ask">${P.ASK.map(([q, a], i) => `<button data-ask="${i}" aria-expanded="${ask === i}">${q}</button>${ask === i ? `<p>${a}</p>` : ''}`).join('')}</div>`}
      </div>`;
    const all = (s, f) => panel.querySelectorAll(s).forEach(f), keep = (f) => { const a = panel.scrollTop; f(); panel.scrollTop = a; };
    all('[data-part]', (b) => (b.onclick = () => select(b.dataset.part)));
    all('[data-pre]', (b) => (b.onclick = () => { on = new Set(PRESET[b.dataset.pre][1]); sel = null; show(); render(); }));
    all('[data-layer]', (b) => (b.onchange = () => { b.checked ? on.add(b.dataset.layer) : on.delete(b.dataset.layer); if (sel && !on.has((cat()?.parts.get(sel) || {}).layer)) sel = null; show(); keep(render); }));
    all('[data-coat]', (b) => (b.onclick = () => { P.coat = b.dataset.coat; if (cat()) cat().setCoat(P.coat); wake(); keep(render); }));
    all('[data-ask]', (b) => (b.onclick = () => { ask = ask === +b.dataset.ask ? -1 : +b.dataset.ask; keep(render); }));
    all('[data-min]', (b) => (b.onclick = () => { min = !min; render(); if (floor) dance.view(500); }));
    all('[data-unsel]', (b) => (b.onclick = () => select(null)));
    all('[data-home]', (b) => (b.onclick = () => home()));
    all('[data-pet]', (b) => (b.onclick = pet));
    all('[data-bark]', (b) => (b.onclick = () => { petUntil = performance.now() + 1500; bark(); }));
    all('[data-tsk]', (b) => (b.onclick = () => { sniffUntil = performance.now() + 1100; tsk(4, 0.15); wake(); }));
    all('[data-meow]', (b) => (b.onclick = call)); all('[data-hunt]', (b) => (b.onclick = hunt));
    all('[data-game]', (b) => (b.onclick = backToGame)); all('[data-more]', (b) => (b.onclick = openDev));
    all('[data-kind]', (b) => (b.onclick = () => choose(b.dataset.kind))); all('[data-tab]', (b) => (b.onclick = () => zoo.tab(b.dataset.tab)));
    if (floor) dance.bind(() => keep(render)); if (talking && cat()) talk.bind();
  }

  // ---------------- что умеют звери ----------------
  let petUntil = 0, sniffUntil = 0, callUntil = 0, act = null, meet = false, found = false, unfold = false;
  function pet() { petUntil = performance.now() + 4200; if (P.S.id === 'dog') pant(); else purr(); wake(); }
  function call() { if (act) return; callUntil = performance.now() + 2600; meow(0.96 + Math.random() * 0.12); wake(); }
  // снежинка: одна светящаяся картинка, кошка следит за ней и прыгает
  let flake = null;
  function flakeOn(on) {
    if (!flake) {
      const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.translate(64, 64); x.lineCap = 'round';
      const g = x.createRadialGradient(0, 0, 0, 0, 0, 62); g.addColorStop(0, 'rgba(190,232,255,.75)'); g.addColorStop(1, 'rgba(120,200,255,0)'); x.fillStyle = g; x.fillRect(-64, -64, 128, 128);
      x.strokeStyle = '#fff'; x.lineWidth = 5; for (let i = 0; i < 6; i++) { x.rotate(Math.PI / 3); x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -44); x.moveTo(-11, -38); x.lineTo(0, -26); x.lineTo(11, -38); x.stroke(); }
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
      flake = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false })); flake.scale.setScalar(0.13); flake.renderOrder = 31; flake.raycast = () => {}; scene.add(flake);
    }
    flake.visible = on;
  }
  const outsideView = () => { if (on.size !== 1 || !on.has('fur') || sel) { on = new Set(['fur']); if (sel) { sel = null; glow(); } show(); render(); } };
  function hunt() { if (act || !cat()) return; outsideView(); act = { kind: 'hunt', t: 0 }; flakeOn(true); if (innerWidth <= 900 && !min) { min = unfold = true; render(); } home(); wake(); }
  // первая встреча: кошка выходит из снегопада на подиум
  function enterScene() { meet = false; found = true; outsideView(); if (innerWidth <= 900 && !calm) { min = true; setTimeout(() => zoo.active && home(500), 80); } render(); setSnow(true); if (calm) { greet(); return; } act = { kind: 'enter', t: 0 }; cat().group.position.z = P.z - 2.3; }
  function greet() { if (min) { min = false; render(); home(700); } petUntil = performance.now() + 4200; purr(); toast('Снежинка медленно моргает. Так кошка говорит: «Я тебе доверяю».'); }
  const ease = (k) => (k < 0.5 ? 2 * k * k : 1 - 2 * (1 - k) ** 2);
  function play(dt) { // сценки двигают всего зверя; вернёт точку, куда он смотрит
    const g = cat().group, W = cat().U.uWalk.value; act.t += dt; const t = act.t;
    if (act.kind === 'enter') {
      const T = 3.6, k = Math.min(1, t / T), z = P.z - 2.3 * (1 - (k < 0.8 ? k : 0.8 + 0.2 * (1 - (1 - (k - 0.8) / 0.2) ** 2)));
      W.x += dt * 9 * (k < 0.85 ? 1 : 0.6); W.y = Math.min(1, t * 4) * Math.min(1, (T - t) * 2.5 + 0.001); g.position.set(0, Math.abs(Math.sin(W.x)) * 0.008 * W.y, z);
      if (t >= T) { W.set(0, 0); g.position.set(0, 0, P.z); act = null; greet(); }
      return null;
    }
    const J = 3.3, a = Math.min(1, t / J), hy = 0.78, B = 0.34, bk = Math.min(1, t / 1.2); // сначала пятится на B, чтобы прыгнуть и остаться в кадре
    if (t < J) { flake.position.set(0.16 * Math.sin(t * 2.3) + 0.05, hy + 0.1 + 0.16 * Math.sin(t * 3.1), P.z + 0.43 + 0.08 * Math.cos(t * 1.9) - 0.1 * a); if (bk < 1) { W.x -= dt * 8; W.y = Math.sin(bk * Math.PI) * 0.8; } else W.set(0, t > J - 0.7 ? 0.35 : 0); g.position.z = P.z - B * ease(bk); if (t > J - 0.7) g.position.x = Math.sin(t * 34) * 0.004; } // перед прыжком кошка переминается
    else if (t < J + 0.6) { const k = (t - J) / 0.6; g.position.set(0, Math.sin(k * Math.PI) * 0.2, P.z - B * (1 - k)); W.set(1.6, Math.sin(k * Math.PI) * 1.3); if (k > 0.45 && flake.visible) { flake.visible = false; chime('ice'); toast(P.secret ? 'Поймала! Снежинка растаяла на лапе.' : 'Поймал! Снежинка растаяла на лапе.'); } }
    else if (t < J + 1.2) { W.y = 0; g.position.set(0, 0, P.z); }
    else { W.set(0, 0); g.position.set(0, 0, P.z); act = null; petUntil = performance.now() + 1500; if (unfold) { unfold = min = false; render(); home(700); } } // панель свернули сами — сами и вернём
    return flake.visible ? flake.position : null;
  }

  // ---------------- танцпол ----------------
  const dance = zoo.dance = initPetStage({ scene, camera, renderer, el: stage, panel, PETS, need: (k) => zoo.need(k), live: (...a) => zoo.live(...a), gaze: (...a) => zoo.gaze(...a), perf, wake, toast, calm, flyTo, light, catOpen, busy: (t) => { load.textContent = t; load.hidden = !t; }, redraw: () => { if (!floor || !zoo.active) return; if (innerWidth <= 900) min = dance.playing; const a = panel.scrollTop; render(); panel.scrollTop = min ? 0 : a; dance.dock(); } });
  zoo.floor = (v) => { // переключить раздел: «Как устроен» или «Танцпол»
    if (v && talking) zoo.talk(false); if (floor === v) return; floor = v; min = false; atlas.classList.toggle('floor', v); if (v && (zoo.kind === 'tommy' || dance.who === 'tommy')) dance.who = zoo.kind; if (!zoo.active) return;
    if (v) { outsideOnly(); path.setAttribute('d', ''); render(); dance.open(); } else { dance.close(); if (cat()) place(); else { render(); build(); } home(700); }
  };
  // разговор: зверь стоит на подиуме целиком, рядом окно с сообщениями
  const talk = zoo.chat = initPetTalk({ camera, el: stage, panel, PETS, live: (...a) => zoo.live(...a), gaze: (...a) => zoo.gaze(...a), wake, calm, catOpen, openAtlas, openIll,
    showPart: (id) => { const s = cat().parts.get(id); on = new Set(['fur']); if (s && !['fur', 'face'].includes(s.layer)) on.add(s.layer); sel = s ? id : null; show(); }, showLayer: (id) => { on = new Set(['fur', id]); sel = null; show(); }, outside: () => { on = new Set(['fur']); if (sel) { sel = null; glow(); } show(); }, inside: () => on.size > 1 || !!sel,
    hunt: () => hunt(), dance: async (kind, T) => { const S = T.map(stem), d = DANCES.find((q) => words(q.name).some((w) => S.includes(stem(w)))) || DANCES[Math.floor(Math.random() * DANCES.length)]; zoo.floor(true); await dance.setWho(kind); for (let i = 0; i < 40 && floor && !dance.run; i++) { dance.play(d.id); if (!dance.run) await new Promise((r) => setTimeout(r, 150)); } } });
  zoo.talk = (v) => {
    if (talking === v) return; if (v && floor) zoo.floor(false); talking = v; min = false; atlas.classList.toggle('talk', v); if (!zoo.active) return;
    if (!v) { talk.close(); on = new Set(['fur']); if (sel) { sel = null; glow(); } } if (cat()) place(); else { render(); build(); } home(700);
  };
  zoo.tab = (k) => { if (k === 'talk') zoo.talk(true); else if (k === 'floor') zoo.floor(true); else { zoo.floor(false); zoo.talk(false); } };
  function outsideOnly() { act = null; petUntil = sniffUntil = callUntil = 0; if (flake) flake.visible = false; tip.hidden = true; canvas.style.cursor = ''; if (sel) { sel = null; glow(); } for (const q of Object.values(PETS)) { if (q.pet) show(q, new Set(['fur'])); for (const el of q.els.values()) { el.style.opacity = 0; el.style.pointerEvents = 'none'; } } }

  // ---------------- указатель ----------------
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(); let down = null, ptr = null, hoverAt = 0;
  function pick(e) {
    const r = canvas.getBoundingClientRect(); ndc.set((e.x - r.left) / r.width * 2 - 1, 1 - (e.y - r.top) / r.height * 2); ray.setFromCamera(ndc, camera);
    const L = []; for (const s of cat().parts.values()) if (P.INFO[s.id]) for (const m of s.meshes) if (m.visible && m.userData.solid) L.push(m);
    const h = ray.intersectObjects(L, false)[0]; return h ? h.object.userData.cid : null;
  }
  canvas.addEventListener('pointerdown', (e) => { if (zoo.active) down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
  canvas.addEventListener('pointerup', (e) => {
    if (zoo.active && floor && down) { if (Math.hypot(e.clientX - down.x, e.clientY - down.y) < 6 && performance.now() - down.t < 600) dance.tap(e.clientX, e.clientY); down = null; return; }
    if (!zoo.active || !cat() || !down || act) { down = null; return; }
    if (Math.hypot(e.clientX - down.x, e.clientY - down.y) < 6 && performance.now() - down.t < 600) { const id = pick({ x: e.clientX, y: e.clientY }); if (id && talking && on.size === 1) talk.stroke(); else if (id) select(id); }
    down = null;
  });
  canvas.addEventListener('pointermove', (e) => { if (zoo.active && cat() && !floor) ptr = e.pointerType === 'mouse' && !e.buttons ? { x: e.clientX, y: e.clientY } : null; });
  canvas.addEventListener('pointerleave', () => { ptr = null; if (zoo.active) tip.hidden = true; });

  // ---------------- каждый кадр ----------------
  let shAt = 0;
  const head = new THREE.Vector3(), aim = new THREE.Vector3();
  // куда повернуть голову, чтобы смотреть в точку сцены
  zoo.gaze = (q, p) => {
    const g = q.pet.group; head.set(...q.S.move.o); head.y += 0.05; g.updateMatrixWorld(); aim.copy(p); g.worldToLocal(aim).sub(head);
    const c = (v, m) => Math.max(-m, Math.min(m, v)); return [c(Math.atan2(aim.x, aim.z), 0.62), c(-Math.atan2(aim.y, Math.hypot(aim.x, aim.z)), 0.4)];
  };
  // жизнь зверя в одном кадре: сердце, дыхание, хвост, голова, моргание. o: happy, gaze [поворот, наклон], fast — хвост чаще
  zoo.live = (q, dt, t, o = {}) => {
    const U = q.pet.U, dog = q.S.id === 'dog', m = (q.now ||= { beat: 0, tail: 0, blink: 3 }), happy = !!o.happy;
    m.beat = (m.beat + dt * q.hr / 60) % 1;
    U.uBeat.value = Math.exp(-(((m.beat - 0.12) / 0.07) ** 2)) + 0.6 * Math.exp(-(((m.beat - 0.34) / 0.08) ** 2));
    U.uBr.value = 0.5 + 0.5 * Math.sin(t * 2 * Math.PI * (happy && dog ? 130 : q.rr) / 60);
    m.tail += dt * q.wag[1] * (o.fast || (happy && dog ? 3 : 1));
    U.uTail.value.set(q.wag[0] * (happy && dog ? 1.5 : 1) * Math.sin(m.tail) + q.wag[2] * Math.sin(t * 2.7 + 1), 0.03 * Math.sin(t * 0.9) + (happy ? 0.05 : 0));
    const look = Math.sin(t * 0.37) * 0.22 + Math.sin(t * 0.83 + 2) * 0.1, H = U.uHead.value, k = Math.min(1, dt * (o.gaze ? 6 : 3));
    H.x += ((o.gaze ? o.gaze[0] : happy ? 0.15 : look) - H.x) * k; H.y += ((o.gaze ? o.gaze[1] : happy ? -0.1 + 0.03 * Math.sin(t * 5) : 0.05 * Math.sin(t * 0.5)) + (o.nod || 0) - H.y) * k;
    if (t > m.blink || m.blink - t > 9) m.blink = t + 3 + Math.random() * 4;
    const b = m.blink - t, eye = happy && !dog ? 0.12 + 0.6 * Math.max(0, Math.sin(t * 1.7)) ** 4 : b < 0.24 ? Math.max(0.08, Math.abs(b - 0.12) / 0.12) : 1; U.uEye.value += (eye - U.uEye.value) * Math.min(1, dt * (happy && !dog ? 7 : 18));
  };
  const front = new THREE.Vector3();
  zoo.update = (dt, t) => {
    if (floor) { dance.update(dt, t); return; }
    const c = cat(); if (!c) return;
    if (talking && talk.on && !act) { talk.update(dt, t); perf.pick(camera.position.length() * 0.75, ''); if (perf.L.shadow && t - shAt > (perf.level === 'high' ? 0.05 : 0.12)) { shAt = t; renderer.shadowMap.needsUpdate = true; } return; }
    const now = performance.now(), happy = now < petUntil, dog = P.S.id === 'dog', to = act ? play(dt) : null;
    let gaze = null, nod = 0;
    if (to) gaze = zoo.gaze(P, to);
    else if (now < sniffUntil) { gaze = [0, 0.3]; nod = 0.09 * Math.sin(t * 42); } // принюхивается и цыкает
    else if (now < callUntil) gaze = zoo.gaze(P, camera.position);
    else if (ptr && !happy && on.size === 1) { // следит за указателем, как за игрушкой
      const r = canvas.getBoundingClientRect(); ndc.set((ptr.x - r.left) / r.width * 2 - 1, 1 - (ptr.y - r.top) / r.height * 2); ray.setFromCamera(ndc, camera);
      front.set(...P.S.move.o); front.z += P.z; ray.ray.at(camera.position.distanceTo(front) * 0.72, front); gaze = zoo.gaze(P, front);
    }
    { const L = P.pet.U.uSpec.value; L.x += ((sel === 'eyes' ? 1 : 0) - L.x) * Math.min(1, dt * 7); } // изучаем глаза — очки подняты на лоб
    zoo.live(P, dt, t, { happy: happy && !(act && act.kind === 'hunt'), gaze, nod, fast: act ? (dog ? 2 : 3.2) : 0 });
    perf.pick(camera.position.length() * 0.75, '');
    if (perf.L.shadow && t - shAt > (perf.level === 'high' ? 0.05 : 0.12)) { shAt = t; renderer.shadowMap.needsUpdate = true; }
    if (ptr && now - hoverAt > 120) {
      hoverAt = now; const id = pick(ptr); canvas.style.cursor = id ? 'pointer' : ''; tip.hidden = !id;
      if (id) { tip.textContent = P.INFO[id][0]; const r = stage.getBoundingClientRect(); tip.style.left = Math.min(ptr.x - r.left + 14, r.width - tip.offsetWidth - 8) + 'px'; tip.style.top = ptr.y - r.top + 16 + 'px'; }
    }
  };
  // подписи: рядами над котом и под ним, к органам идут тонкие линии
  const v = new THREE.Vector3(), CORE = new Set(['mJaw', 'mNeck', 'mShoulder', 'mBack', 'mAbs', 'mThigh', 'mCalf', 'mTail', 'mLat', 'cSkull', 'cJaw', 'cNeck', 'cThor', 'cLumb', 'cTailB', 'cRibs', 'cScap', 'cHum', 'cRad', 'cPelv', 'cFem', 'cTib', 'cClaws', 'cBrain', 'cHeart', 'cLungs', 'cLiver', 'cStom', 'cSpl', 'cKid', 'cInt', 'cColon', 'cBlad', 'cTrach', 'cAorta', 'cCarot', 'cJug', 'cArtH', 'cCava', 'cCord', 'cSciat', 'cNervF', 'eyes', 'whiskers', 'nose', 'tongue']);
  const MAIN = new Set(['cBrain', 'cHeart', 'cLungs', 'cLiver', 'cStom', 'cKid', 'cInt', 'cBlad', 'cSkull', 'cRibs', 'cLumb', 'cTailB', 'cFem', 'cPelv', 'cCord', 'cSciat', 'cAorta', 'mJaw', 'mShoulder', 'mBack', 'mAbs', 'mThigh', 'mTail']);
  zoo.labels = () => {
    if (floor) { dance.labels(); return; }
    const c = cat(); if (!c) return; if (talking) talk.labels();
    if (act || (talking && on.size === 1 && !sel)) { for (const el of P.els.values()) { el.style.opacity = 0; el.style.pointerEvents = 'none'; } path.setAttribute('d', ''); return; }
    const W = stage.clientWidth, H = stage.clientHeight, small = W < 560, many = on.size > 2, items = []; let y0 = H, y1 = 0;
    for (const [id, el] of P.els) {
      const s = c.parts.get(id), vis = s.meshes[0].visible && (id === sel || (small || many ? MAIN : CORE).has(id)) && !(on.size === 1 && on.has('fur') && !(P.S.id === 'dog' ? ['eyes', 'nose', 'tongue'] : ['eyes', 'whiskers']).includes(id) && id !== sel);
      if (!vis) { el.style.opacity = 0; el.style.pointerEvents = 'none'; continue; }
      c.point(v.copy(s.at)); v.z += P.z; v.project(camera); const x = (v.x * 0.5 + 0.5) * W, y = (0.5 - v.y * 0.5) * H; items.push({ el, id, x, y, w: el.w || (el.w = el.offsetWidth) });
    }
    for (const p of P.up) { v.set(...p).project(camera); y0 = Math.min(y0, (0.5 - v.y * 0.5) * H); }
    for (const p of P.dn) { v.set(...p).project(camera); y1 = Math.max(y1, (0.5 - v.y * 0.5) * H); }
    const floorY = innerWidth <= 900 && !panel.classList.contains('min') ? H - panel.offsetHeight : H, mid = items.map((i) => i.y).sort((a, b) => a - b)[items.length >> 1] || 0; let d = '';
    const rows = { up: [], dn: [] }, minY = 62, h = small ? 23 : 27;
    for (const it of items.sort((a, b) => a.x - b.x)) {
      const order = it.y <= mid ? ['up', 'dn'] : ['dn', 'up']; let put = false;
      for (const side of order) { for (let r = 0; r < 5 && !put; r++) {
        const y = side === 'up' ? y0 - 24 - r * h : y1 + 8 + r * h, end = rows[side][r] ?? 4, x = Math.max(end, Math.min(W - it.w - 6, it.x - it.w / 2));
        if (y < minY || y > floorY - 28 || x + it.w > W - 4 || Math.abs(x + it.w / 2 - it.x) > (small ? 90 : 70)) continue;
        rows[side][r] = x + it.w + 6; put = true; it.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
        d += `M${(x + it.w / 2).toFixed(1)} ${(side === 'up' ? y + 20 : y).toFixed(1)}L${it.x.toFixed(1)} ${it.y.toFixed(1)}m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0`;
      } if (put) break; }
      it.el.style.opacity = put ? 1 : 0; it.el.style.pointerEvents = put ? 'auto' : 'none'; it.el.classList.toggle('sel', it.id === sel);
    }
    path.setAttribute('d', d);
  };
  zoo.setLevel = (L) => { level = L; for (const q of Object.values(PETS)) if (q.pet) { q.pet.setFur(L.fur); show(q, q === P && zoo.active && !floor ? on : new Set(['fur'])); } };
  let hid = [];
  zoo.enter = () => {
    if (zoo.active) return; zoo.active = true;
    hid = [body.root].filter((o) => o.visible); hid.forEach((o) => (o.visible = false));
    atlas.classList.add('zoo-mode'); box.hidden = false; tip.hidden = true;
    if (floor) { outsideOnly(); render(); setTimeout(() => zoo.active && floor && dance.open(), 60); return; }
    if (cat()) place(); else { render(); build(); }
    setTimeout(() => zoo.active && !floor && home(0.01), 60);
  };
  zoo.exit = () => {
    if (!zoo.active) return; zoo.active = false; if (floor) { dance.close(); floor = false; atlas.classList.remove('floor'); } if (talking) { talk.close(); talking = false; atlas.classList.remove('talk'); } petUntil = sniffUntil = callUntil = 0; act = null; if (flake) flake.visible = false;
    if (found) { found = false; setSnow(false); }
    hid.forEach((o) => (o.visible = true)); for (const q of Object.values(PETS)) if (q.pet) q.pet.group.visible = false;
    atlas.classList.remove('zoo-mode'); box.hidden = true; load.hidden = true; tip.hidden = true; canvas.style.cursor = '';
    renderer.shadowMap.needsUpdate = true;
  };
  zoo.choose = choose; zoo.bark = bark; zoo.select = select; zoo.layers = (l) => { on = new Set(l); sel = null; show(); render(); }; zoo.pet = pet; zoo.hunt = hunt;
  zoo.meet = () => { zoo.floor(false); zoo.talk(false); meet = true; zoo.choose('cat'); on = new Set(['fur']); if (zoo.active && cat()) place(); }; // секрет раскрыт: при следующем показе кошка выйдет сама
  return zoo;
}
