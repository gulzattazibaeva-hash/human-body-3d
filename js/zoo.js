// =============================================================
//  zoo.js — вкладка «Животные» (режим разработчика): кот и собака.
//  Слои, подписи, карточки органов, сравнение с человеком, голоса.
// =============================================================
import * as THREE from 'three';
import { buildPet, CAT } from './cat.js';
import { DOG, DOG_INFO, DOG_TABLE, DOG_ASK } from './dog.js';

const LAYERS = [['fur', 'Шерсть', '#c99a62'], ['muscles', 'Мышцы', '#c0392b'], ['skeleton', 'Скелет', '#e8dcc2'], ['organs', 'Органы', '#e6805a'], ['vessels', 'Сосуды', '#e53950'], ['nerves', 'Нервы', '#f2cf4a']];
const PRESET = [['Снаружи', ['fur']], ['Мышцы', ['muscles']], ['Скелет', ['skeleton']], ['Органы', ['fur', 'organs']], ['Сосуды', ['fur', 'vessels', 'organs']], ['Нервы', ['fur', 'nerves', 'skeleton']], ['Всё внутри', ['fur', 'skeleton', 'organs', 'vessels', 'nerves']]];
// id: [название, что делает у кота, сравнение с человеком]
const INFO = {
  fur: ['Шерсть и кожа', 'Греет, защищает от солнца и царапин. Есть мягкий подшёрсток и длинные остевые волосы. Испугавшись, кот поднимает шерсть и кажется больше.', 'У человека волосы на теле почти незаметны, зато он потеет всей кожей. Кот потеет в основном подушечками лап.'],
  eyes: ['Глаза', 'Зрачок сужается в щёлку на свету и широко раскрывается в темноте. За сетчаткой есть блестящий слой, поэтому глаза ночью светятся.', 'Коту хватает примерно в шесть раз меньше света, чем нам. Зато красный цвет он почти не различает.'],
  nose: ['Нос', 'Обоняние для кота важнее вкуса: по запаху он узнаёт еду, людей и свою территорию.', 'Кот чувствует запахи во много раз лучше человека.'],
  whiskers: ['Усы (вибриссы)', 'Это органы осязания. Они чувствуют движение воздуха и помогают понять, пролезет ли кот в щель.', 'У человека таких чувствительных волос нет. Стричь коту усы нельзя.'],
  mJaw: ['Жевательные мышцы', 'Сжимают челюсти. Они сильные, потому что кот рвёт пищу, а не перетирает её.', 'Человек умеет двигать челюстью вбок и жевать, а кот — почти нет.'],
  mNeck: ['Мышцы шеи', 'Держат голову и быстро поворачивают её за добычей.', 'У человека голова стоит на позвоночнике сверху, а кот держит её на весу.'],
  mShoulder: ['Мышцы плеча', 'Держат лопатку, которая у кота свободно скользит. Поэтому шаг длинный и бесшумный.', 'У человека плечо соединено с грудиной ключицей, а у кота лопатка висит только на мышцах.'],
  mArm: ['Плечо: бицепс и трицепс', 'Сгибают и разгибают локоть, смягчают приземление.', 'Мышцы те же, что в нашей руке.'],
  mFore: ['Мышцы предплечья', 'Двигают лапой и выпускают когти.', 'Когда мы сжимаем кулак, работают похожие мышцы.'],
  mChest: ['Грудные мышцы', 'Сводят передние лапы и помогают ставить их в одну линию.', 'Есть и у нас, на том же месте.'],
  mBack: ['Мышцы спины', 'Сгибают и разгибают гибкую спину. На бегу она работает как пружина.', 'У человека эти мышцы держат тело вертикально.'],
  mLat: ['Широчайшая мышца', 'Тянет переднюю лапу назад: кот отталкивается и лезет вверх.', 'Нам она нужна, чтобы подтягиваться.'],
  mAbs: ['Мышцы живота', 'Поддерживают органы снизу, помогают изогнуть спину дугой.', 'У нас это пресс.'],
  mGlute: ['Ягодичные мышцы', 'Разгибают бедро в прыжке.', 'У человека они крупнее: держат тело прямо при ходьбе.'],
  mThigh: ['Четырёхглавая мышца бедра', 'Выпрямляет колено. Главный «мотор» прыжка.', 'Кот прыгает в высоту в пять и больше раз выше своего роста в холке.'],
  mHam: ['Задние мышцы бедра', 'Сгибают колено и толкают тело вперёд.', 'Такие же есть у нас.'],
  mCalf: ['Икроножная мышца', 'Разгибает скакательный сустав, толкает с пальцев.', 'Кот всё время ходит «на цыпочках», а человек опирается на всю стопу.'],
  mTail: ['Мышцы хвоста', 'Двигают хвостом для равновесия и настроения.', 'У человека хвоста нет, остался маленький копчик.'],
  cSkull: ['Череп', 'Короткая морда и огромные глазницы: глаза направлены вперёд, как у охотника.', 'У человека большую часть черепа занимает мозг, а у кота заметнее глаза и челюсти.'],
  cJaw: ['Нижняя челюсть', 'Двигается вверх и вниз, как ножницы.', 'Наша челюсть умеет ещё и ходить в стороны.'],
  cTeeth: ['Зубы', 'У взрослого кота 30 зубов. Клыки хватают, а острые боковые зубы режут.', 'У взрослого человека до 32 зубов, и у нас есть плоские, чтобы перетирать.'],
  cNeck: ['Шейные позвонки', 'Их семь, и шея очень подвижная.', 'У человека тоже семь. И у жирафа!'],
  cThor: ['Грудные позвонки', 'Тринадцать позвонков, к ним крепятся рёбра.', 'У человека их двенадцать.'],
  cLumb: ['Поясничные позвонки', 'Семь длинных позвонков. За счёт них спина так сильно гнётся.', 'У человека пять.'],
  cSacr: ['Крестец', 'Три сросшихся позвонка соединяют спину с тазом.', 'У человека срослись пять.'],
  cTailB: ['Хвостовые позвонки', 'Обычно около двадцати маленьких позвонков. Хвост помогает держать равновесие.', 'У человека вместо хвоста копчик из 3–5 косточек.'],
  cRibs: ['Рёбра', 'Тринадцать пар защищают сердце и лёгкие.', 'У человека двенадцать пар.'],
  cStern: ['Грудина', 'Цепочка из восьми косточек снизу груди.', 'У взрослого человека это почти единая плоская кость.'],
  cScap: ['Лопатка', 'Лежит сбоку груди и скользит при шаге. Заметна, когда кот крадётся.', 'У нас лопатки на спине.'],
  cClav: ['Ключица', 'Крошечная и не соединена с другими костями. Поэтому кот пролезает там, где прошла голова.', 'У человека ключица длинная и крепко держит плечо.'],
  cHum: ['Плечевая кость', 'Верхняя кость передней лапы. Почти спрятана в теле.', 'То, что выглядит как «колено» спереди, на самом деле запястье.'],
  cRad: ['Лучевая и локтевая кости', 'Позволяют немного поворачивать лапу, чтобы ловить и умываться.', 'Такие же две кости есть в нашем предплечье.'],
  cPawF: ['Кости передней лапы', 'Пять пальцев, один из них высоко и не касается земли.', 'Тот самый пятый палец похож на наш большой.'],
  cPelv: ['Таз', 'Узкий и вытянутый, соединяет задние лапы с позвоночником.', 'Наш таз широкий, как чаша: он держит органы, потому что мы ходим прямо.'],
  cFem: ['Бедренная кость', 'Самая длинная кость кота. Передаёт силу прыжка.', 'И у человека она самая длинная.'],
  cPat: ['Коленная чашечка', 'Защищает колено. У кота оно высоко, почти под животом.', 'Устроена как у нас.'],
  cTib: ['Кости голени', 'Большая и тонкая малая берцовые кости.', 'Те же две кости, что у человека.'],
  cPawH: ['Кости задней лапы', 'Четыре пальца и длинная стопа. Пятка поднята высоко.', 'То, что гнётся сзади, как «колено назад», — это пятка.'],
  cClaws: ['Когти', 'Спрятаны в мягких чехлах, поэтому не тупятся и не стучат. Мышцы выпускают их за мгновение.', 'У нас ногти плоские и не прячутся.'],
  cBrain: ['Мозг', 'Весит около 30 граммов. Особенно развиты движение, равновесие, слух и зрение.', 'Мозг человека весит около 1300–1400 граммов.'],
  cHeart: ['Сердце', 'Четыре камеры, как у нас. В покое бьётся 120–180 раз в минуту.', 'У человека 60–90 ударов. Чем меньше животное, тем чаще бьётся сердце.'],
  cLungs: ['Лёгкие', 'Кот делает 16–30 вдохов в минуту, во сне меньше.', 'Взрослый человек дышит 12–20 раз в минуту.'],
  cDia: ['Диафрагма', 'Главная дыхательная мышца. Помогает и мурлыкать: кот мурчит и на вдохе, и на выдохе.', 'У нас она стоит горизонтально, а у кота почти вертикально.'],
  cLiver: ['Печень', 'Обезвреживает вредное и запасает энергию. Многие наши лекарства и продукты она переработать не может.', 'Поэтому человеческие таблетки, шоколад и лук кошкам опасны.'],
  cGall: ['Жёлчный пузырь', 'Копит жёлчь, которая помогает переваривать жир.', 'Работает так же, как у нас.'],
  cStom: ['Желудок', 'Маленький и очень кислый: рассчитан на частую мясную еду.', 'Кот ест часто и понемногу, а человек — 3–5 раз в день.'],
  cSpl: ['Селезёнка', 'Очищает кровь от старых клеток и хранит запас.', 'Лежит слева, как у человека.'],
  cPan: ['Поджелудочная железа', 'Делает сок для пищеварения и инсулин.', 'У кошек тоже бывает диабет.'],
  cKid: ['Почки', 'Очень сильно сгущают мочу, поэтому кот может пить мало. Они же — слабое место пожилых кошек.', 'Предки кошек жили в пустыне, а наши почки тратят больше воды.'],
  cInt: ['Тонкий кишечник', 'Всасывает питательные вещества. Он короткий, ведь мясо переваривается быстро.', 'У кота кишечник примерно в 4 раза длиннее тела, у человека заметно длиннее.'],
  cColon: ['Толстый кишечник', 'Забирает воду и формирует стул.', 'У кота он короче и проще, чем у нас.'],
  cBlad: ['Мочевой пузырь', 'Накапливает мочу. Если кот часто садится в лоток, а мочи нет, нужно сразу к ветеринару.', 'Устроен похоже на наш.'],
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
  cCord: ['Спинной мозг', 'Передаёт приказы мозга лапам и хвосту.', 'У кота он длиннее относительно тела.'],
  cNervF: ['Нервы передних лап', 'Точные движения: ловить, умываться, трогать лапой.', 'Похожи на нервы наших рук.'],
  cSciat: ['Седалищный нерв', 'Самый толстый нерв, управляет задней лапой.', 'И у нас он самый толстый.'],
  cVagus: ['Блуждающий нерв', 'Успокаивает сердце, управляет пищеварением.', 'Когда вы гладите кота, спокойнее бьётся и ваше сердце.'],
  cRibN: ['Межрёберные нервы', 'Управляют дыхательными мышцами между рёбрами.', 'Как у человека.'],
  cOptic: ['Зрительные нервы', 'Передают картинку от глаз в мозг.', 'Устроены так же.'],
};
const TABLE = [['Пульс в покое', '120–180', '60–90'], ['Вдохов в минуту', '16–30', '12–20'], ['Температура', '38–39,2 °C', '36,1–37,2 °C'], ['Костей', '≈ 240', '206'], ['Пар рёбер', '13', '12'], ['Зубов', '30', '32'], ['Сон', '12–16 ч', '7–9 ч'], ['Слышит звуки до', '≈ 64 кГц', '20 кГц']];
const ASK = [['Почему кот падает на лапы?', 'Внутреннее ухо чувствует, где верх. Кот за доли секунды поворачивает сначала голову и передние лапы, потом задние. Но с большой высоты он всё равно может пораниться.'], ['Почему кот мурлычет?', 'Мозг посылает быстрые сигналы мышцам гортани, и они дрожат около 25 раз в секунду. Кот мурчит от удовольствия, а иногда чтобы успокоиться.'], ['Что значит медленно моргать?', 'Так кот показывает, что доверяет вам. Моргните медленно в ответ.'], ['Чем нельзя кормить кота?', 'Шоколадом, луком, чесноком, виноградом и человеческими лекарствами. Если кот это съел, позвоните ветеринару.'], ['Когда нужен ветеринар?', 'Если кот не ест больше суток, тяжело дышит, не может сходить в туалет или прячется и не встаёт.']];

// всё, чем звери отличаются в интерфейсе. hr и rr — для модели, wag — размах хвоста
const PETS = {
  cat: { S: CAT, INFO, TABLE, ASK, name: 'Кот', whole: 'Весь кот', ask: 'Спросите про кота', of: 'кота', big: 'примерно в два раза', z: 0.17, hr: 150, rr: 24, wag: [0.13, 1.3, 0.05], y: 0.42, d: 1, up: [[0, 0.8, 0.57], [0, 0.6, -0.7], [0, 0.6, 0]], dn: [[0.06, 0, 0.39], [0.06, 0, -0.16]] },
  dog: { S: DOG, INFO: DOG_INFO, TABLE: DOG_TABLE, ASK: DOG_ASK, name: 'Собака', whole: 'Вся собака', ask: 'Спросите про собаку', of: 'собаки', z: 0, hr: 95, rr: 22, wag: [0.1, 5.2, 0.02], y: 0.47, d: 1.13, up: [[0, 0.93, 0.53], [0, 0.93, -0.74], [0, 0.7, 0]], dn: [[0.07, 0, 0.27], [0.07, 0, -0.32]] },
};

export function initZoo({ scene, camera, renderer, stage, panel, atlas, esc, flyTo, body, perf, wake }) {
  const zoo = { active: false, kind: 'cat', get cat() { return P.pet; }, get name() { return P.name; } };
  let P = PETS.cat, on = new Set(['fur']), sel = null, building = false, level = null, min = false, ask = -1;
  const canvas = renderer.domElement, tip = document.querySelector('#tooltip');
  const box = document.createElement('div'); box.className = 'zoo-labels'; box.hidden = true;
  box.innerHTML = '<svg aria-hidden="true"><path/></svg>'; stage.append(box);
  const path = box.querySelector('path');
  for (const q of Object.values(PETS)) { q.els = new Map(); q.pet = null; q.coat = q.S.coats[0].id; }
  const load = document.createElement('div'); load.className = 'zoo-load'; load.hidden = true; stage.append(load);

  const home = (dur = 900) => {
    const k = stage.clientWidth / Math.max(1, stage.clientHeight), phone = innerWidth <= 900, d = Math.max(2.15, 2.75 / Math.max(0.42, k) * 0.88) * P.d;
    const y = P.y - (phone ? 0.3 * P.d : 0); // на телефоне снизу панель: зверь стоит выше неё
    flyTo(new THREE.Vector3(0.86, 0.22, 0.42).normalize().multiplyScalar(d).add(new THREE.Vector3(0, y, 0)), new THREE.Vector3(0, y, 0), dur);
  };
  async function build() {
    const q = P; building = true; load.hidden = false;
    const step = (t) => { load.textContent = t; return new Promise((r) => setTimeout(r, 30)); };
    try {
      const pet = await buildPet(q.S, { structures: body.structures, step });
      pet.group.position.z = q.z; pet.group.visible = false; scene.add(pet.group);
      perf.add(pet.group, { cell: 0.0095 });
      for (const s of pet.parts.values()) if (q.INFO[s.id]) { const b = document.createElement('button'); b.className = 'zl'; b.textContent = q.INFO[s.id][0]; b.onclick = () => select(s.id); b.style.opacity = 0; b.style.pointerEvents = 'none'; box.append(b); q.els.set(s.id, b); }
      q.pet = pet; if (level) pet.setFur(level.fur);
    } catch (e) { console.error(e); load.textContent = 'Не получилось собрать модель. Обновите страницу.'; building = false; return; }
    building = false; load.hidden = true;
    if (!zoo.active) return;
    if (P !== q) { if (P.pet) place(); else build(); return; } // пока собирали, выбрали другого зверя
    place();
  }
  // поставить выбранного зверя на подиум
  function place() {
    for (const q of Object.values(PETS)) {
      if (q.pet) q.pet.group.visible = q === P;
      if (q !== P) for (const el of q.els.values()) { el.style.opacity = 0; el.style.pointerEvents = 'none'; }
    }
    path.setAttribute('d', ''); show(); render(); renderer.shadowMap.needsUpdate = true; wake();
  }
  function choose(kind) {
    if (P === PETS[kind]) return;
    if (sel) { sel = null; glow(); }
    P = PETS[kind]; zoo.kind = kind; ask = -1; petUntil = 0; tip.hidden = true;
    for (const s of [...on]) if (!LAYERS.some((l) => l[0] === s)) on.delete(s);
    if (zoo.active) { place(); if (!P.pet && !building) build(); home(); }
  }
  const cat = () => zoo.cat;
  const inner = () => [...on].some((l) => l !== 'fur');
  function show() {
    const c = cat(); if (!c) return;
    const deep = ['skeleton', 'organs', 'vessels', 'nerves'].some((l) => on.has(l)), ghost = on.has('fur') && inner(), one = sel && c.parts.get(sel).layer === 'organs'; // выбранный орган видно сквозь соседние
    for (const s of c.parts.values()) for (const m of s.meshes) {
      const face = s.layer === 'face';
      m.visible = face ? on.has('fur') && !ghost || (s.id === 'eyes' && !on.has('skeleton')) || (s.id === 'eyes' && ghost) : on.has(s.layer);
      const M = m.material, op = s.layer === 'fur' && ghost ? 0.2 : s.layer === 'muscles' && deep ? 0.3 : s.layer === 'organs' && one && s.id !== sel ? 0.22 : 1, tr = op < 1;
      if (M.transparent !== tr) { M.transparent = tr; M.needsUpdate = true; }
      if (s.layer === 'fur') { M.emissive.set('#7f93ad'); M.emissiveIntensity = ghost ? 0.45 : 0; }
      M.opacity = op; M.depthWrite = !tr; m.renderOrder = tr ? (s.layer === 'fur' ? 12 : 8) : 2; m.castShadow = !tr;
      m.userData.solid = !tr;
    }
    c.fuzz.visible = on.has('fur') && !ghost && !c.fuzz.userData.off;
    glow(); wake();
  }
  function glow() { // выбранное подсвечено
    const c = cat(); if (!c) return;
    for (const s of c.parts.values()) for (const m of s.meshes) {
      if (s.id === sel && s.id !== 'fur') { if (!m.userData.keep) { m.userData.keep = m.material; const k = m.material.clone(); k.onBeforeCompile = m.material.onBeforeCompile; k.customProgramCacheKey = m.material.customProgramCacheKey; k.userData = m.material.userData; k.emissive.set('#1f8fc4'); k.emissiveIntensity = 0.75; m.material = k; } } else if (m.userData.keep) { m.material.dispose(); m.material = m.userData.keep; m.userData.keep = null; }
    }
  }
  function select(id) {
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
        <h3>Животные</h3><div class="seg zoo-who" role="group">${Object.entries(PETS).map(([k, q]) => `<button data-kind="${k}" aria-pressed="${q === P}" class="${q === P ? 'on' : ''}">${q.name}</button>`).join('')}</div><div class="chips zoo-pre">${PRESET.map(([t, l], i) => `<button class="chip${l.length === on.size && l.every((x) => on.has(x)) ? ' on' : ''}" data-pre="${i}">${t}</button>`).join('')}</div></div>
      <div class="lab-body still">
        ${info ? `<article class="zoo-card"><button class="x" data-unsel aria-label="Закрыть карточку">✕</button><h2>${esc(info[0])}</h2><p>${esc(info[1])}</p><p class="cmp"><b>А у человека?</b> ${esc(info[2])}</p></article>` : `<h2>${P.name}</h2><p>Нажмите на любую часть ${P.of} или выберите её в списке. ${P.big ? `Модель крупнее настоящего кота ${P.big}, чтобы было видно мелкие органы.` : 'Размер модели — как у крупной собаки.'}</p>`}
        <div class="btn-row"><button class="btn accent" data-pet>Погладить</button>${P.S.id === 'dog' ? '<button class="btn" data-bark>Голос!</button>' : ''}<button class="btn" data-home>${P.whole}</button></div>
        <h4>Слои</h4><div class="zoo-lay">${LAYERS.map(([id, t, col]) => `<label class="switch"><input type="checkbox" data-layer="${id}" ${on.has(id) ? 'checked' : ''}><i></i><span style="--c:${col}"><u></u>${t}</span></label>`).join('')}</div>
        ${list}
        <h4>Окрас</h4><div class="chips">${COATS.map((k) => `<button class="chip${k.id === P.coat ? ' on' : ''}" data-coat="${k.id}"><u style="background:${k.dot}"></u>${k.name}</button>`).join('')}</div>
        <h4>${P.name} и человек</h4><table class="zoo-tab"><thead><tr><th></th><th>${P.name}</th><th>Человек</th></tr></thead><tbody>${P.TABLE.map((r) => `<tr><th>${r[0]}</th><td>${r[1]}</td><td>${r[2]}</td></tr>`).join('')}</tbody></table>
        <h4>${P.ask}</h4><div class="zoo-ask">${P.ASK.map(([q, a], i) => `<button data-ask="${i}" aria-expanded="${ask === i}">${q}</button>${ask === i ? `<p>${a}</p>` : ''}`).join('')}</div>
      </div>`;
    const all = (s, f) => panel.querySelectorAll(s).forEach(f), keep = (f) => { const a = panel.scrollTop; f(); panel.scrollTop = a; };
    all('[data-part]', (b) => (b.onclick = () => select(b.dataset.part)));
    all('[data-pre]', (b) => (b.onclick = () => { on = new Set(PRESET[b.dataset.pre][1]); sel = null; show(); render(); }));
    all('[data-layer]', (b) => (b.onchange = () => { b.checked ? on.add(b.dataset.layer) : on.delete(b.dataset.layer); if (sel && !on.has((cat()?.parts.get(sel) || {}).layer)) sel = null; show(); keep(render); }));
    all('[data-coat]', (b) => (b.onclick = () => { P.coat = b.dataset.coat; if (cat()) cat().setCoat(P.coat); wake(); keep(render); }));
    all('[data-ask]', (b) => (b.onclick = () => { ask = ask === +b.dataset.ask ? -1 : +b.dataset.ask; keep(render); }));
    all('[data-min]', (b) => (b.onclick = () => { min = !min; render(); }));
    all('[data-unsel]', (b) => (b.onclick = () => select(null)));
    all('[data-home]', (b) => (b.onclick = () => home()));
    all('[data-pet]', (b) => (b.onclick = pet));
    all('[data-bark]', (b) => (b.onclick = () => { petUntil = performance.now() + 1500; bark(); }));
    all('[data-kind]', (b) => (b.onclick = () => choose(b.dataset.kind)));
  }

  // ---------------- голоса ----------------
  let ac = null, petUntil = 0;
  function audio() {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
    ac = ac || new AC(); if (ac.state === 'suspended') ac.resume().catch(() => {});
    return true;
  }
  const hiss = (sec) => { const n = ac.createBufferSource(), b = ac.createBuffer(1, ac.sampleRate * sec, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; n.buffer = b; return n; };
  const filt = (type, f, q = 1) => { const x = ac.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; return x; };
  // «Гав-гав»: хриплый тон быстро взлетает и падает, пасть открывается и закрывается
  function bark() {
    if (!audio()) return;
    [0, 0.34].forEach((dt, i) => {
      const t = ac.currentTime + 0.04 + dt, g = ac.createGain(), o = ac.createOscillator(), a = filt('bandpass', 560, 1.6), b = filt('bandpass', 1250, 3), k = 1 - i * 0.08;
      o.type = 'sawtooth'; o.frequency.setValueAtTime(170 * k, t); o.frequency.exponentialRampToValueAtTime(400 * k, t + 0.045); o.frequency.exponentialRampToValueAtTime(140 * k, t + 0.2);
      a.frequency.setValueAtTime(420, t); a.frequency.linearRampToValueAtTime(820, t + 0.06); a.frequency.linearRampToValueAtTime(380, t + 0.2);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.9, t + 0.025); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.23);
      const n = hiss(0.25), ng = ac.createGain(); ng.gain.value = 0.35; n.connect(ng);
      for (const x of [a, b]) { o.connect(x); ng.connect(x); x.connect(g); } g.connect(ac.destination);
      o.start(t); o.stop(t + 0.26); n.start(t);
    });
  }
  // довольная собака часто дышит
  function pant() {
    if (!audio()) return;
    const t = ac.currentTime + 0.05, n = hiss(4), f = filt('bandpass', 1100, 0.9), g = ac.createGain(); g.gain.setValueAtTime(0.0001, t);
    for (let i = 0; i < 18; i++) { const a = t + i * 0.21; g.gain.linearRampToValueAtTime(i % 2 ? 0.09 : 0.16, a + 0.06); g.gain.linearRampToValueAtTime(0.004, a + 0.19); }
    n.connect(f).connect(g).connect(ac.destination); n.start(t);
  }
  function pet() {
    petUntil = performance.now() + 4200;
    if (P.S.id === 'dog') { pant(); return; }
    if (!audio()) return;
    const t = ac.currentTime + 0.05, n = ac.createBufferSource(), b = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), d = b.getChannelData(0); let l = 0;
    for (let i = 0; i < d.length; i++) { l += 0.06 * (Math.random() * 2 - 1 - l); const p = (i / ac.sampleRate * 25) % 1; d[i] = l * 5 * Math.exp(-p * 5); } // 25 толчков в секунду
    n.buffer = b; n.loop = true;
    const f = ac.createBiquadFilter(), g = ac.createGain(); f.type = 'lowpass'; f.frequency.value = 420; g.gain.setValueAtTime(0.0001, t);
    for (let i = 0; i < 3; i++) { const a = t + i * 1.35; g.gain.linearRampToValueAtTime(0.75, a + 0.35); g.gain.linearRampToValueAtTime(0.12, a + 0.72); g.gain.linearRampToValueAtTime(0.55, a + 1); g.gain.linearRampToValueAtTime(0.06, a + 1.33); }
    g.gain.linearRampToValueAtTime(0.0001, t + 4.3); n.connect(f).connect(g).connect(ac.destination); n.start(t); n.stop(t + 4.4);
  }

  // ---------------- указатель ----------------
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(); let down = null, ptr = null, hoverAt = 0;
  function pick(e) {
    const r = canvas.getBoundingClientRect(); ndc.set((e.x - r.left) / r.width * 2 - 1, 1 - (e.y - r.top) / r.height * 2); ray.setFromCamera(ndc, camera);
    const L = []; for (const s of cat().parts.values()) if (P.INFO[s.id]) for (const m of s.meshes) if (m.visible && m.userData.solid) L.push(m);
    const h = ray.intersectObjects(L, false)[0]; return h ? h.object.userData.cid : null;
  }
  canvas.addEventListener('pointerdown', (e) => { if (zoo.active) down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
  canvas.addEventListener('pointerup', (e) => {
    if (!zoo.active || !cat() || !down) return;
    if (Math.hypot(e.clientX - down.x, e.clientY - down.y) < 6 && performance.now() - down.t < 600) { const id = pick({ x: e.clientX, y: e.clientY }); if (id) select(id); }
    down = null;
  });
  canvas.addEventListener('pointermove', (e) => { if (zoo.active && cat()) ptr = e.pointerType === 'mouse' && !e.buttons ? { x: e.clientX, y: e.clientY } : null; });
  canvas.addEventListener('pointerleave', () => { ptr = null; if (zoo.active) tip.hidden = true; });

  // ---------------- каждый кадр ----------------
  let beat = 0, tail = 0, shAt = 0, blink = 3;
  zoo.update = (dt, t) => {
    const c = cat(); if (!c) return;
    const U = c.U, now = performance.now(), happy = now < petUntil;
    beat = (beat + dt * P.hr / 60) % 1;
    U.uBeat.value = Math.exp(-(((beat - 0.12) / 0.07) ** 2)) + 0.6 * Math.exp(-(((beat - 0.34) / 0.08) ** 2));
    U.uBr.value = 0.5 + 0.5 * Math.sin(t * 2 * Math.PI * (happy && P.S.id === 'dog' ? 130 : P.rr) / 60);
    tail += dt * P.wag[1] * (happy && P.S.id === 'dog' ? 3 : 1);
    U.uTail.value.set(P.wag[0] * (happy && P.S.id === 'dog' ? 1.5 : 1) * Math.sin(tail) + P.wag[2] * Math.sin(t * 2.7 + 1), 0.03 * Math.sin(t * 0.9) + (happy ? 0.05 : 0));
    const look = Math.sin(t * 0.37) * 0.22 + Math.sin(t * 0.83 + 2) * 0.1, H = U.uHead.value, k = Math.min(1, dt * 3);
    H.x += ((happy ? 0.15 : look) - H.x) * k; H.y += ((happy ? -0.1 + 0.03 * Math.sin(t * 5) : 0.05 * Math.sin(t * 0.5)) - H.y) * k;
    if (t > blink) blink = t + 3 + Math.random() * 4;
    const q = blink - t, eye = happy && P.S.id === 'cat' ? 0.12 : q < 0.24 ? Math.max(0.08, Math.abs(q - 0.12) / 0.12) : 1; U.uEye.value += (eye - U.uEye.value) * Math.min(1, dt * 18);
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
    const c = cat(); if (!c) return;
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
  zoo.setLevel = (L) => { level = L; for (const q of Object.values(PETS)) if (q.pet) q.pet.setFur(L.fur); show(); };
  let hid = [];
  zoo.enter = () => {
    if (zoo.active) return; zoo.active = true;
    hid = [body.root].filter((o) => o.visible); hid.forEach((o) => (o.visible = false));
    atlas.classList.add('zoo-mode'); box.hidden = false; tip.hidden = true;
    if (cat()) place(); else { render(); if (!building) build(); }
    setTimeout(() => zoo.active && home(0.01), 60);
  };
  zoo.exit = () => {
    if (!zoo.active) return; zoo.active = false; petUntil = 0;
    hid.forEach((o) => (o.visible = true)); for (const q of Object.values(PETS)) if (q.pet) q.pet.group.visible = false;
    atlas.classList.remove('zoo-mode'); box.hidden = true; load.hidden = !building; tip.hidden = true; canvas.style.cursor = '';
    renderer.shadowMap.needsUpdate = true;
  };
  zoo.choose = choose; zoo.bark = bark; zoo.select = select; zoo.layers = (l) => { on = new Set(l); sel = null; show(); render(); }; zoo.pet = pet;
  return zoo;
}
