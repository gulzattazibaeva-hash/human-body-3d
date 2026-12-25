// =============================================================
//  game.js — игра «По следу»: загадка про орган, тело — карта,
//  а пёс Пульс чует, насколько близко вы нажали, и цыкает.
//  Здесь же дневник: звёзды, находки и странные льдинки.
// =============================================================
import * as THREE from 'three';
import { DATA } from './data.js';
import { CODE } from './settings.js';
import { tsk, bark, pant, chime } from './sound.js';

const KEY = 'hbl-game', TREATS = 3, FREE = 8; // после стольких нажатий без лакомств Пульс помогает сам
const save0 = { stars: {}, finds: [], quiz: 0, cat: false };
export const diary = { ...save0 };
try { Object.assign(diary, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* хранилище закрыто — играем без записи */ }
export function saveDiary() { try { localStorage.setItem(KEY, JSON.stringify(diary)); } catch (e) { /* то же */ } }

const LAYERS = [['skin', 'Кожа'], ['muscles', 'Мышцы'], ['skeleton', 'Кости'], ['organs', 'Органы'], ['circulatory', 'Сосуды'], ['nervous', 'Нервы']];
const WARM = [['Холодно', 'далеко', 1, 0.2], ['Прохладно', 'ещё далеко', 2, 0.21], ['Теплее', 'уже рядом', 3, 0.16], ['Горячо!', 'совсем близко', 5, 0.115]];
const TINT = ['#7db4ff', '#8fe0e6', '#ffc35a', '#ff7a4d'];

// Шаг следа: ids — что засчитать, layer — где искать, clue — загадка, where — подсказка за лакомство, story — что произошло
const TRAILS = [
  { id: 'food', name: 'След бутерброда', sub: 'Через весь живот', c: '#e6a15a', icon: 'M4 11c0-4 4-6 8-6s8 2 8 6v1H4zM4 15h16M5 18h14a1 1 0 0 0 1-1v-2H4v2a1 1 0 0 0 1 1z', steps: [
    { ids: ['esophagus'], layer: 'organs', clue: 'Бутерброд проглочен! Он едет вниз по узкой трубке. Она толкает еду сама, даже если стоять на голове.', where: 'шея и середина груди', story: 'Пищевод сжался волной и за 5–10 секунд доставил бутерброд вниз.' },
    { ids: ['stomach'], layer: 'organs', clue: 'Трубка привела в мешок с кислотой. Несколько часов он мнёт еду, пока она не станет кашицей.', where: 'верх живота, ближе к левому боку человека', story: 'Желудок перемешал хлеб, сыр и масло с кислотой. Получилась густая кашица.' },
    { ids: ['liver'], layer: 'organs', clue: 'Масло надо растворить. Жёлчь для этого делает самый тяжёлый орган внутри тела. Он весит около полутора килограммов.', where: 'под рёбрами, у правого бока человека', story: 'Печень прислала жёлчь, и масло распалось на мельчайшие капли.' },
    { ids: ['smallIntestine'], layer: 'organs', clue: 'Начинается самая длинная дорога: около шести метров, сложенных петлями. Здесь всё полезное уходит в кровь.', where: 'середина живота', story: 'Тонкий кишечник забрал из бутерброда почти всё полезное. Энергия уже в крови.' },
    { ids: ['largeIntestine'], layer: 'organs', clue: 'Осталось немного воды и клетчатки. Их ждёт широкая труба, которая рамкой огибает петли.', where: 'по краям живота', story: 'Толстый кишечник забрал воду. Путь бутерброда занял от одного до трёх дней.' },
  ] },
  { id: 'breath', name: 'След вдоха', sub: 'От горла до ног', c: '#8fb8ff', icon: 'M3 9h11a3 3 0 1 0-3-3M3 13h15a3 3 0 1 1-3 3M3 17h7a2 2 0 1 1-2 2', steps: [
    { ids: ['trachea'], layer: 'organs', clue: 'Вдох! Воздух влетел в трубку с твёрдыми колечками. Они не дают ей сжаться.', where: 'шея', story: 'Трахея согрела воздух и направила его в обе стороны груди.' },
    { ids: ['lungL', 'lungR'], layer: 'organs', clue: 'Воздух добрался до мягкой губки. В ней сотни миллионов крошечных пузырьков.', where: 'грудь, слева и справа', story: 'В пузырьках лёгких кислород перешёл в кровь, а углекислый газ — обратно в воздух.' },
    { ids: ['heart'], layer: 'organs', clue: 'Кислород уже в крови, но сама она никуда не потечёт. Найдите насос, который сжимается около ста тысяч раз в сутки.', where: 'середина груди, чуть к левому боку человека', story: 'Сердце сжалось, и кровь с кислородом рванула в путь.' },
    { ids: ['aorta'], layer: 'circulatory', clue: 'Кровь вылетела в самую широкую артерию тела. Она изгибается дугой и спускается вдоль позвоночника.', where: 'от сердца вниз по середине тела', story: 'Аорта разносит кровь ко всем органам. Скорость в ней — до одного метра в секунду.' },
    { ids: ['legArteries'], layer: 'circulatory', clue: 'Последняя остановка далеко внизу. Эти сосуды несут кислород к коленям и пальцам ног.', where: 'ноги', story: 'Артерии ног доставили кислород до самых пальцев. А вы как раз сделали новый вдох.' },
  ] },
  { id: 'signal', name: 'След сигнала', sub: 'Кто наступил на кубик?', c: '#f2cf4a', icon: 'M13 3L5 14h6l-1 7 8-11h-6z', steps: [
    { ids: ['sciatic'], layer: 'nervous', clue: 'Ай, кто-то наступил на кубик! Сигнал мчится вверх по самому толстому нерву тела. Он проходит по задней стороне бедра.', where: 'ноги и таз', story: 'Седалищный нерв передал сигнал «больно!» быстрее, чем вы успели бы моргнуть.' },
    { ids: ['spinalCord'], layer: 'nervous', clue: 'Сигнал влетел в главный кабель. Он спрятан внутри позвоночника.', where: 'середина спины', story: 'Спинной мозг ответил сам, не дожидаясь приказа сверху, и отправил сигнал дальше.' },
    { ids: ['brain'], layer: 'nervous', clue: 'Кабель привёл в командный центр. Он весит чуть больше килограмма и прямо сейчас читает эту загадку.', where: 'голова', story: 'Головной мозг понял, что случилось, и подумал: «Ой! Надо убирать игрушки».' },
    { ids: ['adrenals'], layer: 'organs', clue: 'Тревога! Две крошечные железы сидят на почках, как шапочки. Они выпускают адреналин.', where: 'спина над поясницей, сверху на почках', story: 'Надпочечники выпустили адреналин, и сердце забилось чаще.' },
    { ids: ['hamstrings'], layer: 'muscles', clue: 'Ногу надо отдёрнуть! Колено сгибают мышцы на задней стороне бедра.', where: 'сзади на бёдрах — поверните модель', story: 'Задние мышцы бедра согнули колено, и нога отскочила от кубика.' },
  ] },
  { id: 'jump', name: 'След прыжка', sub: 'Кости и мышцы за работой', c: '#6fdc9a', icon: 'M12 21V7M6 12l6-7 6 7M5 21h14', steps: [
    { ids: ['femur'], layer: 'skeleton', clue: 'Приготовиться! Начнём с самой длинной и прочной кости. По ней можно угадать рост человека.', where: 'между тазом и коленом', story: 'Бедренная кость приняла вес тела. Её длина — примерно четверть роста.' },
    { ids: ['patella'], layer: 'skeleton', clue: 'Колени согнуты. Найдите маленькую круглую кость, которая прикрывает сустав, как щит.', where: 'колени, спереди', story: 'Надколенник скользнул по суставу и помог мышце разогнуть колено.' },
    { ids: ['gluteus'], layer: 'muscles', clue: 'Толчок! Работает самая крупная мышца тела. Скорее всего, вы сейчас на ней сидите.', where: 'сзади, ниже поясницы — поверните модель', story: 'Ягодичные мышцы разогнули бёдра и толкнули тело вверх.' },
    { ids: ['gastrocnemius'], layer: 'muscles', clue: 'Пятки отрываются от пола. Их поднимает мышца сзади голени. У неё самое прочное сухожилие.', where: 'сзади под коленом — поверните модель', story: 'Икроножная мышца натянула ахиллово сухожилие. Полёт!' },
    { ids: ['spine'], layer: 'skeleton', clue: 'Приземление! Удар смягчает столбик с упругими подушечками между косточками. Он изогнут, как пружина.', where: 'середина спины, от шеи до таза', story: 'Позвоночник спружинил, и прыжок закончился мягко.' },
  ] },
];
// Неожиданные находки: о них в игре не предупреждают, только пустые строки в дневнике
const FINDS = {
  skin: ['Самый большой орган', 'Кожа занимает почти два квадратных метра. Почти как одеяло!'],
  handBones: ['Шкатулка косточек', 'В двух кистях 54 кости. Это больше четверти всего скелета.'],
  sartorius: ['Мышца портного', 'Самая длинная мышца тела. Названа так, потому что портные сидели, скрестив ноги.'],
  spleen: ['Фильтр крови', 'Селезёнка убирает из крови старые клетки. Каждая красная клетка живёт около 120 дней.'],
  thyroid: ['Бабочка на шее', 'Щитовидная железа похожа на бабочку и управляет скоростью работы тела.'],
  kidneyR: ['Очистная станция', 'Две почки пропускают около 180 литров жидкости в сутки.'],
  vagus: ['Нерв-путешественник', 'Блуждающий нерв идёт от мозга до самого живота. Отсюда и название.'],
  capillaries: ['Тоньше волоса', 'Красные клетки крови проходят по капиллярам гуськом, по одной.'],
};
const star = (n) => `<span class="stars" role="img" aria-label="Звёзд: ${n} из 3">${[1, 2, 3].map((i) => `<i class="${i <= n ? 'on' : ''}">★</i>`).join('')}</span>`;
const PAW = '<svg class="paw" viewBox="0 0 24 24" aria-hidden="true"><ellipse cx="12" cy="16" rx="5" ry="4.2"/><ellipse cx="5.4" cy="11" rx="2" ry="2.7"/><ellipse cx="9.4" cy="6.8" rx="2" ry="2.8"/><ellipse cx="14.6" cy="6.8" rx="2" ry="2.8"/><ellipse cx="18.6" cy="11" rx="2" ry="2.7"/></svg>';
const wrap = (a) => { a = (a + Math.PI) % (2 * Math.PI); return (a < 0 ? a + 2 * Math.PI : a) - Math.PI; };

export function initGame({ scene, camera, controls, stage, panel, atlas, esc, structures, state, body, zoo, toast, wake, applyLayers, flyTo, focusOn, pick, cast, setHighlight, portrait, setAge, setSex, getSex, switchView, openAtlas }) {
  const game = { active: false, mode: 'menu', get trail() { return T; }, get step() { return i; }, get name() { return T ? T.name : 'По следу с Пульсом'; } };
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let T = null, i = 0, treats = TREATS, taps = 0, tip = 0, last = null, layer = 'skin', min = false, points = [], newIce = -1, sure = false;
  const phone = () => innerWidth <= 900, layerName = (id) => LAYERS.find((l) => l[0] === id)[1];

  // ---------------- что видно поверх сцены ----------------
  const hud = document.createElement('div'); hud.className = 'trail-hud'; hud.hidden = true; hud.setAttribute('role', 'status');
  const say = document.createElement('div'); say.className = 'dog-say'; say.hidden = true; say.setAttribute('aria-hidden', 'true');
  stage.append(hud, say);
  function showHud() {
    hud.hidden = !game.active || game.mode !== 'play';
    if (hud.hidden) return;
    hud.innerHTML = last ? `<b style="--c:${TINT[last.w]}">${WARM[last.w][0]}</b><span class="scale" aria-hidden="true">${[0, 1, 2, 3].map((k) => `<i class="${k <= last.w ? 'on' : ''}" style="--c:${TINT[last.w]}">${PAW}</i>`).join('')}</span>` : '<b>Нажмите на тело</b><span>Пульс понюхает это место</span>';
  }
  function speak(text, ms = 1300) { say.textContent = text; say.hidden = false; sayUntil = performance.now() + ms; }
  let sayUntil = 0;

  // ---------------- метки нажатий и кольцо цели ----------------
  const marks = [], tex = {};
  function markTex(w) {
    if (tex[w]) return tex[w];
    const c = document.createElement('canvas'); c.width = c.height = 96; const x = c.getContext('2d');
    if (w === 'ring') { x.lineWidth = 7; x.strokeStyle = '#ffe08a'; x.beginPath(); x.arc(48, 48, 40, 0, 7); x.stroke(); x.lineWidth = 3; x.beginPath(); x.arc(48, 48, 28, 0, 7); x.stroke(); }
    else { x.fillStyle = TINT[w]; x.beginPath(); x.arc(48, 48, 40, 0, 7); x.fill(); x.lineWidth = 6; x.strokeStyle = '#10141b'; x.stroke(); x.fillStyle = '#10141b'; x.font = '700 50px Inter, system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(w + 1, 48, 51); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return (tex[w] = t);
  }
  function sprite(kind, p, size) {
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: markTex(kind), transparent: true, depthTest: false, depthWrite: false, sizeAttenuation: false, toneMapped: false }));
    m.position.copy(p); m.userData.size = size; m.scale.setScalar(size); m.renderOrder = 40; m.raycast = () => {}; scene.add(m); return m;
  }
  const drop = (m) => { scene.remove(m); m.material.dispose(); };
  function clearMarks() { marks.splice(0).forEach(drop); if (ring) { drop(ring); ring = null; } }
  let ring = null;

  // ---------------- загадка ----------------
  const cur = () => T && T.steps[i];
  // точки цели: до ближайшей из них Пульс и меряет расстояние
  function sample(ids) {
    const out = [], v = new THREE.Vector3();
    for (const id of ids) for (const m of structures.get(id).meshes) { m.updateWorldMatrix(true, false); const p = m.geometry.attributes.position, st = Math.max(1, Math.floor(p.count / 500)); for (let k = 0; k < p.count; k += st) out.push(v.fromBufferAttribute(p, k).applyMatrix4(m.matrixWorld).clone()); }
    return out;
  }
  function setLayer(id) {
    layer = id;
    if (id === 'skin' || id === 'muscles') applyLayers([id]); else applyLayers([id, 'skin'], 0.1);
    state.labelFilter = new Set(game.mode === 'found' && last ? [last.id] : []);
    wake();
  }
  function begin(id) { T = TRAILS.find((q) => q.id === id); i = 0; treats = TREATS; newIce = -1; next(true); }
  function next(first) {
    if (!first) i++;
    unglow(); clearMarks();
    if (i >= T.steps.length) return finish();
    game.mode = 'play'; taps = tip = 0; last = null; points = sample(cur().ids); min = false;
    setLayer(first ? 'skin' : layer); home(first ? 900 : 700); render(); showHud(); dog.look = null;
  }
  function unglow() { state.reveal = null; if (state.peekOn) { setHighlight(structures.get(state.peekOn), 0); state.peekOn = null; } state.labelFilter = new Set(); }

  game.tap = (x, y) => {
    if (dogHit(x, y)) { petDog(); return; }
    if (game.mode !== 'play') return;
    let h = pick(x, y) || cast(x, y);
    if (!h) return;
    const s = cur(), near = phone() ? 11 : 6; // тонкие органы: засчитываем и попадание совсем рядом
    if (!s.ids.includes(h.id)) for (let k = 0; k < 16; k++) { const a = k * Math.PI / 4, r = k < 8 ? near / 2 : near, o = pick(x + Math.cos(a) * r, y + Math.sin(a) * r); if (o && s.ids.includes(o.id)) { h = o; break; } }
    if (state.reveal && !s.ids.includes(h.id)) { const o = cast(x, y, state.reveal); if (o) h = o; } // место показано: цель видно сквозь соседей
    taps++; dog.look = h.point.clone();
    const bonus = FINDS[h.id] && !diary.finds.includes(h.id);
    if (s.ids.includes(h.id)) return found(h);
    let d = 9; for (const p of points) d = Math.min(d, p.distanceTo(h.point));
    const w = d < 0.09 ? 3 : d < 0.2 ? 2 : d < 0.42 ? 1 : 0; // метры от нажатия до цели
    last = { w, id: h.id, again: last && last.id === h.id && last.w === w };
    if (marks.length > 5) drop(marks.shift());
    marks.push(sprite(w, h.point, 0.028));
    sniff(w);
    if (bonus) { diary.finds.push(h.id); saveDiary(); setTimeout(() => chime('find'), 700); toast(`Находка! ${FINDS[h.id][0]}. ${FINDS[h.id][1]}`); if (diary.finds.length === Object.keys(FINDS).length) collar(); }
    showHud(); render(true); wake();
  };
  function answer() { // что Пульс сообщает словами
    if (!last) return '';
    const s = cur(), name = DATA[last.id].name, here = structures.get(s.ids[0]).systems.includes(layer);
    const t = last.w === 3 ? (here ? 'Цель совсем рядом. Попробуйте соседнее место.' : 'Место верное, но цель глубже или выше. Попробуйте другой слой.') : last.w === 2 ? 'Уже близко, ищите рядом.' : last.w === 1 ? 'След слабый, надо искать в другой части тела.' : 'Здесь следа нет. Ищите далеко отсюда.';
    return `<div class="answer" style="--c:${TINT[last.w]}"><b>${WARM[last.w][0]}${last.w < 3 ? '.' : ''} ${last.id === 'skin' ? 'Это кожа' : `Это не то: ${esc(name)}`}</b><span>${t}</span></div>`;
  }
  function treat() {
    const free = treats === 0 && taps >= FREE, s = cur();
    if (tip > 1 || (!treats && !free)) return;
    if (treats) treats--; tip++; chime('treat'); happy(900); pant2();
    if (tip === 1) { setLayer(s.layer); if (phone()) home(700); speak('Туда!'); }
    else {
      const p = structures.get(s.ids[0]).anchorPoint; dog.look = p.clone(); state.reveal = s.ids[0]; if (ring) drop(ring); ring = sprite('ring', p, 0.09); setLayer(s.layer);
      const back = structures.get(s.ids[0]).data.view === 'back', c = new THREE.Vector3(0, p.y + 0.05, 0); flyTo(new THREE.Vector3(0, p.y + 0.2, back ? -2.3 : 2.3).add(framing(2.3)), c.add(framing(2.3)), 900);
    }
    render(); wake();
  }
  function found(h) {
    clearMarks(); game.mode = 'found'; last = { w: 3, id: h.id }; min = false;
    state.peekOn = h.id; state.labelFilter = new Set([h.id]);
    if (FINDS[h.id] && !diary.finds.includes(h.id)) { diary.finds.push(h.id); saveDiary(); }
    chime('found'); setTimeout(() => game.active && bark(1), 480); happy(2600); speak('Гав! Нашли!', 2200);
    look(); render(); showHud(); wake();
    const go = panel.querySelector('[data-next]'); if (go) go.focus({ preventScroll: true });
  }
  const look = () => focusOn(structures.get(last.id), phone() ? 1.7 : 1.5, low());
  function finish() {
    game.mode = 'done'; const k = TRAILS.indexOf(T), n = Math.max(1, treats), had = diary.stars[T.id] || 0;
    newIce = had ? -1 : k; diary.stars[T.id] = Math.max(had, n); saveDiary();
    chime('done'); speak('Дошли до конца!', 2600); happy(4000); setTimeout(() => game.active && bark(2), 700); if (newIce >= 0) setTimeout(() => chime('ice'), 1600);
    T.last = n; setLayer('skin'); home(); render(); showHud();
  }
  const leave = () => { unglow(); clearMarks(); T = null; last = null; newIce = -1; game.mode = 'menu'; setLayer('skin'); home(); render(); showHud(); };

  // ---------------- панель ----------------
  const ice = (k, big) => `<span class="ice${big ? ' big' : ''}"><u>❄</u><b>${CODE[k]}</b>${PAW}</span>`;
  const iceCount = () => TRAILS.filter((t) => diary.stars[t.id]).length;
  function render(keep) {
    if (!game.active) return;
    const top = panel.scrollTop, s = cur(); panel.classList.toggle('min', min); let h = '';
    if (game.mode === 'menu') {
      const all = iceCount() === TRAILS.length, some = iceCount() > 0, nF = diary.finds.length, totF = Object.keys(FINDS).length;
      h = `<h2>По следу с Пульсом</h2>
        <p>Пульс — пёс лаборатории. Он берёт след, а вы находите орган по загадке.</p>
        <ol class="how"><li>Прочитайте загадку и выберите слой тела.</li><li>Нажмите туда, где, по‑вашему, цель.</li><li>Слушайте Пульса: чем ближе вы нажали, тем чаще он цыкает.</li></ol>
        <h4>Выберите след</h4>
        <div class="trails">${TRAILS.map((t) => `<button data-trail="${t.id}" style="--c:${t.c}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${t.icon}"/></svg><span><b>${t.name}</b><small>${t.sub} · ${t.steps.length} загадок</small></span>${diary.stars[t.id] ? star(diary.stars[t.id]) : '<em>Играть</em>'}</button>`).join('')}</div>
        <div class="btn-row"><button class="btn" data-pet>Погладить Пульса</button><button class="btn" data-inside>Как он устроен внутри</button></div>
        <button class="btn wide dance-btn talk-btn" data-talk>Поговорить с Пульсом<small>Он отвечает на вопросы о теле и слушается команд</small></button>
        <button class="btn wide dance-btn tom-btn" data-tommy>Кот Томми<small>Домашний полосатый кот. Рассмотрите его, погладьте и поговорите</small></button>
        <button class="btn wide dance-btn" data-floor>Танцпол<small>Пульс танцует в очках. Вы выбираете танец</small></button>
        <h4>Дневник</h4>
        <p class="line"><b>Находки: ${nF} из ${totF}</b> Они прячутся в разных слоях тела. Нажимайте на то, что кажется интересным.</p>
        <ul class="finds">${Object.keys(FINDS).map((id) => diary.finds.includes(id) ? `<li><b>${FINDS[id][0]}</b><span>${FINDS[id][1]}</span></li>` : '<li class="no"><b>?</b><span>Пока не найдено</span></li>').join('')}</ul>
        ${nF === totF ? '<p class="line"><b>Все находки собраны!</b> У Пульса теперь золотой ошейник.</p>' : ''}
        ${some ? `<p class="line"><b>Странные льдинки</b> ${diary.cat ? 'Тайна раскрыта: их теряла кошка Снежинка. Она ждёт во вкладке «Животные».' : all ? 'Все четыре на месте. Они не тают. Пульс поглядывает в угол экрана, где кто‑то всё настраивает под себя.' : 'Пульс приносит их с каждого нового следа. Отпечаток лапки на них не его.'}</p><div class="ices">${TRAILS.map((t, k) => diary.stars[t.id] ? ice(k) : '<span class="ice no" role="img" aria-label="Пустое место"></span>').join('')}</div>` : ''}
        ${diary.quiz ? `<p class="line"><b>Викторина</b> Лучший результат: ${diary.quiz}%.</p>` : ''}
        ${some || nF ? `<button class="btn quiet" data-reset>${sure ? 'Точно стереть дневник?' : 'Начать дневник заново'}</button>` : ''}`;
    } else if (game.mode === 'play') {
      const free = treats === 0 && taps >= FREE, done = tip > 1;
      const tipText = tip ? `<p class="tip"><b>Подсказка:</b> слой «${layerName(s.layer)}», ${s.where}.${done ? ' Место отмечено жёлтым кольцом.' : ''}</p>` : '';
      h = `<div class="trail-head"><b style="--c:${T.c}">${T.name}</b><span>Загадка ${i + 1} из ${T.steps.length}</span></div><div class="steps" aria-hidden="true">${T.steps.map((_, k) => `<i class="${k < i ? 'ok' : k === i ? 'now' : ''}"></i>`).join('')}</div>
        <p class="clue">${s.clue}</p>
        <h4>Где ищем?</h4><div class="lay" role="group" aria-label="Слой тела">${LAYERS.map(([id, t]) => `<button data-layer="${id}" aria-pressed="${id === layer}" class="${id === layer ? 'on' : ''}">${t}</button>`).join('')}</div>
        ${answer()}${tipText}
        <button class="btn wide treat" data-treat ${done || (!treats && !free) ? 'disabled' : ''}>${done ? 'Цель отмечена кольцом' : treats ? `Дать лакомство за подсказку <span>осталось ${treats}</span>` : free ? 'Пульс покажет сам' : 'Лакомства кончились'}</button>
        <p class="rule">Сколько лакомств останется в конце, столько будет звёзд. ${!treats ? 'Одна звезда — всегда ваша.' : 'Нажимать на тело можно сколько угодно.'}</p>
        <button class="btn quiet" data-leave>Выйти к списку следов</button>`;
    } else if (game.mode === 'found') {
      const d = DATA[last.id], fact = (d.facts || [])[0];
      h = `<div class="trail-head"><b style="--c:${T.c}">${T.name}</b><span>Загадка ${i + 1} из ${T.steps.length}</span></div>
        <div class="info-pic" style="--c:${T.c}"><canvas width="640" height="300" role="img" aria-label="${esc(d.name)}"></canvas></div>
        <p class="ok-line">✓ Нашли!</p><h2>${esc(d.name)}</h2><p>${s.story}</p>${fact ? `<p class="line"><b>Знаете ли вы?</b> ${esc(fact)}</p>` : ''}
        <button class="btn wide accent big" data-next>${i + 1 < T.steps.length ? 'Идти по следу дальше' : 'Закончить след'}</button>
        <button class="btn wide" data-atlas>Подробнее в атласе</button>`;
    } else {
      h = `<p class="ok-line">✓ След пройден</p><h2>${T.name}</h2><div class="big-stars">${star(T.last)}</div>
        <p>${T.last === 3 ? 'Все лакомства целы. Пульс смотрит на вас с уважением.' : T.last === 2 ? 'Отличная работа! Пульсу досталось одно лакомство.' : 'След пройден до конца. Пульс сыт и доволен.'}${T.last < 3 ? ' Пройдите след ещё раз и сберегите все лакомства, чтобы получить три звезды.' : ''}</p>
        ${newIce >= 0 ? `<div class="odd">${ice(newIce, true)}<div><b>А это что?</b><p>Пульс притащил льдинку с цифрой. Сбоку отпечаток маленькой лапки. Не его. Льдинка теперь лежит в дневнике.</p></div></div>` : ''}
        <button class="btn wide accent big" data-leave>${iceCount() < TRAILS.length ? 'Выбрать новый след' : 'Открыть дневник'}</button>
        <button class="btn wide" data-trail="${T.id}">Пройти ещё раз</button><button class="btn wide" data-floor>Отпраздновать танцем</button><button class="btn wide" data-quiz>Проверить себя в викторине</button>`;
    }
    panel.innerHTML = `<div class="lab-top"><div class="lab-grab"><button class="lab-collapse" data-min aria-label="${min ? 'Развернуть панель' : 'Свернуть панель'}">${min ? '▲' : '▼'}</button></div>${min && s ? `<p class="clue short">${s.clue}</p>` : ''}</div><div class="lab-body still">${h}</div>`;
    const all = (q, f) => panel.querySelectorAll(q).forEach((b) => (b.onclick = () => f(b)));
    all('[data-trail]', (b) => begin(b.dataset.trail)); all('[data-layer]', (b) => { const was = layer; setLayer(b.dataset.layer); if (phone() && (was === 'organs') !== (layer === 'organs')) home(700); render(true); const n = panel.querySelector(`[data-layer="${layer}"]`); if (n) n.focus({ preventScroll: true }); });
    all('[data-treat]', treat); all('[data-next]', () => next()); all('[data-leave]', leave); all('[data-pet]', petDog); all('[data-min]', () => { min = !min; render(); home(500); });
    all('[data-talk]', () => { zoo.choose('dog'); zoo.talk(true); switchView('zoo'); }); all('[data-tommy]', () => { zoo.floor(false); zoo.talk(false); zoo.choose('tommy'); switchView('zoo'); }); all('[data-inside]', () => { zoo.floor(false); zoo.talk(false); zoo.choose('dog'); switchView('zoo'); }); all('[data-floor]', () => { zoo.choose('dog'); zoo.floor(true); switchView('zoo'); }); all('[data-atlas]', () => openAtlas(last.id)); all('[data-quiz]', () => switchView('quiz'));
    all('[data-reset]', () => { if (!sure) { sure = true; render(true); setTimeout(() => { if (sure) { sure = false; if (game.mode === 'menu') render(true); } }, 5000); return; } sure = false; Object.assign(diary, { stars: {}, finds: [], quiz: 0 }); saveDiary(); collar(); render(); toast('Дневник пуст. Можно начинать сначала.'); });
    const cv = panel.querySelector('.info-pic canvas'); if (cv && cv.offsetParent) portrait(structures.get(last.id), cv);
    panel.scrollTop = keep ? top : 0;
  }

  // ---------------- камера: человек и пёс целиком в свободной части экрана ----------------
  const H2 = 2 * Math.tan(THREE.MathUtils.degToRad(17.5));
  const sheet = () => (phone() ? (min ? 74 : Math.min(panel.offsetHeight, stage.clientHeight * 0.46)) : 0);
  const top = () => (phone() ? 50 : 0), low = () => (sheet() - top()) / stage.clientHeight; // на телефоне сверху кнопки, снизу панель: кадр держим между ними
  const framing = (d) => new THREE.Vector3(0, -low() / 2 * H2 * d, 0);
  function home(dur = 900) {
    const f = 1 - (sheet() + top()) / stage.clientHeight, k = stage.clientWidth / stage.clientHeight, close = phone() && layer === 'organs' && game.mode === 'play'; // на телефоне органы мелкие: подходим ближе
    const d = close ? 1.42 / f / H2 : Math.min(7.5, Math.max(2.2 / f, 1.62 / k) / H2);
    dog.R = Math.max(0.56, Math.min(0.98, d * H2 * k / 2 - 0.36));
    const c = new THREE.Vector3(close ? -0.05 : phone() ? -0.13 : -0.16, close ? 1.15 : 0.86, 0).add(framing(d));
    flyTo(new THREE.Vector3(c.x, c.y + 0.12 * d / 3.4, d), c, dur);
  }

  // ---------------- пёс Пульс ----------------
  const dog = { pet: null, A: -2.6, r: 2.6, R: 0.9, yaw: 0, look: null, amp: 0, ph: 0, going: true, happyTo: 0, sniffTo: 0, noTo: 0, w: 0, t0: 0 };
  const SC = 0.78, ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), v = new THREE.Vector3(), was = new THREE.Vector3();
  const q = zoo.pets.dog;
  function happy(ms) { dog.happyTo = performance.now() + ms; }
  function pant2() { if (Math.random() < 0.5) pant(); }
  function petDog() { happy(3600); pant(); speak('Приятно!'); if (game.mode === 'menu') toast('Пульс виляет хвостом. Гладить его можно и прямо на сцене: нажмите на пса.'); wake(); }
  function sniff(w) {
    const now = performance.now(), n = WARM[w][2], ok = tsk(n, WARM[w][3]);
    dog.t0 = now + 30; dog.w = w; dog.sniffTo = now + n * WARM[w][3] * 1000 + 450; dog.noTo = w ? 0 : dog.sniffTo + 700; if (w === 3) dog.happyTo = dog.sniffTo + 500;
    if (ok || !dog.busy) speak(['цык…', 'цык‑цык', 'цык‑цык‑цык', 'цык‑цык‑цык‑цык!'][w], n * WARM[w][3] * 1000 + 700);
  }
  function collar() { if (!dog.pet) return; const gold = diary.finds.length === Object.keys(FINDS).length; dog.pet.parts.get('collar').meshes[0].material.color.set(gold ? '#f0b429' : '#c22f3b'); }
  function dogHit(x, y) {
    if (!dog.pet || !dog.pet.group.visible) return false;
    const r = stage.getBoundingClientRect(); ndc.set((x - r.left) / r.width * 2 - 1, 1 - (y - r.top) / r.height * 2); ray.setFromCamera(ndc, camera);
    v.set(0, 0.5 * SC, 0).applyQuaternion(dog.pet.group.quaternion).add(dog.pet.group.position); // грубо: шар вокруг туловища и головы
    const m = v.clone().add(was.set(0, 0.3 * SC, 0.45 * SC).applyQuaternion(dog.pet.group.quaternion));
    return ray.ray.distanceToPoint(v) < 0.2 || ray.ray.distanceToPoint(m) < 0.12;
  }
  const reach = () => {
    const az = Math.atan2(camera.position.x - controls.target.x, camera.position.z - controls.target.z);
    return { A: az - (phone() ? 1.15 : 1.22), yaw: az + 0.5 };
  };
  async function callDog() {
    if (dog.pet) { arrive(); return; }
    try { const pet = await zoo.need('dog'); dog.pet = pet; collar(); if (game.active) arrive(); } catch (e) { console.error(e); toast('Пульс не смог прийти, но играть можно и без него.'); }
  }
  function arrive() {
    zoo.outside('dog'); const g = dog.pet.group; g.visible = true; g.scale.setScalar(SC);
    const to = reach(); dog.A = to.A; dog.r = calm ? dog.R : 2.5; dog.yaw = to.A + Math.PI; dog.going = true; place(); wake(2000);
  }
  function place() { const g = dog.pet.group; g.position.set(Math.sin(dog.A) * dog.r, g.position.y, Math.cos(dog.A) * dog.r); g.rotation.y = dog.yaw; }
  function moveDog(dt, t) {
    const g = dog.pet.group, now = performance.now(), to = reach(), dA = wrap(to.A - dog.A), dR = dog.R - dog.r;
    if (Math.abs(dA) > 0.6 || Math.abs(dR) > 0.25) dog.going = true;
    was.copy(g.position);
    if (dog.going) {
      const slow = Math.min(1, (Math.abs(dA) + Math.abs(dR)) * 3 + 0.12);
      dog.A += Math.sign(dA) * Math.min(Math.abs(dA), dt * 1.35 * slow); dog.r += Math.sign(dR) * Math.min(Math.abs(dR), dt * 1.25 * slow);
      if (Math.abs(dA) < 0.02 && Math.abs(dR) < 0.02) dog.going = false;
    }
    const joy = now < dog.happyTo, k = Math.min(1, dt * 7);
    g.position.y = joy && !calm ? Math.abs(Math.sin(t * 7.5)) * 0.055 : g.position.y * (1 - k);
    place();
    const mv = dt ? was.set(g.position.x - was.x, 0, g.position.z - was.z).length() / dt : 0, turn = wrap((mv > 0.12 ? Math.atan2(was.x, was.z) : to.yaw) - dog.yaw);
    dog.yaw += turn * Math.min(1, dt * 6);
    const step = Math.min(1, mv / 0.6 + Math.abs(turn) * 0.8); dog.amp += ((step > 0.08 ? step : 0) - dog.amp) * k; dog.ph += dt * (5 + 5.5 * step);
    dog.pet.U.uWalk.value.set(dog.ph, dog.amp);
    // куда смотрит и что показывает
    const sn = now < dog.sniffTo, gap = WARM[dog.w][3] * 1000, tick = sn && now > dog.t0 && now - dog.t0 < WARM[dog.w][2] * gap ? Math.max(0, 1 - ((now - dog.t0) % gap) / 70) : 0;
    let gaze = null; if (mv < 0.3) { if (sn && dog.look) gaze = zoo.gaze(q, dog.look); else if (now < dog.noTo) gaze = [Math.sin(t * 9) * 0.32, 0.12]; else if (!joy && Math.sin(t * 0.45) > 0) gaze = zoo.gaze(q, camera.position); }
    zoo.live(q, dt, t, { happy: joy, gaze, nod: tick * 0.12, fast: sn ? 1 + dog.w * 0.9 : 0 });
    dog.busy = sn;
    // слова над головой
    if (now > sayUntil) say.hidden = true;
    if (!say.hidden) {
      v.set(0, 1.03, 0.5).applyMatrix4(g.matrixWorld).project(camera);
      const W = stage.clientWidth, H = stage.clientHeight, x = (v.x * 0.5 + 0.5) * W, y = (0.5 - v.y * 0.5) * H, w = say.offsetWidth, off = v.z > 1 || x < -30 || x > W + 30 || y < 0 || y > H - sheet();
      say.classList.toggle('far', off); say.style.transform = off ? `translate(12px, ${H - sheet() - 52}px)` : `translate(${Math.max(8, Math.min(W - w - 8, x - w / 2))}px, ${Math.max(56, y - 38)}px)`;
    }
  }
  game.update = (dt, t) => {
    if (dog.pet) moveDog(dt, t);
    if (state.peekOn) setHighlight(structures.get(state.peekOn), 0.24 + 0.12 * Math.sin(t * 4));
    if (ring) ring.scale.setScalar(ring.userData.size * (1 + 0.14 * Math.sin(t * 5)));
  };

  // ---------------- вход и выход ----------------
  let snap = null;
  game.enter = () => {
    if (game.active) return; game.active = true;
    snap = { layers: { ...state.layers }, skin: state.skinOpacity, muscle: state.muscleOpacity, hidden: new Set(state.hidden), age: 0, fem: getSex() };
    snap.age = setAge(null); setSex(false); setAge(30, { now: true }); state.hidden.clear();
    atlas.classList.add('game-mode');
    if (game.mode === 'found') { state.peekOn = last.id; }
    if (game.mode === 'play') points = sample(cur().ids);
    setLayer(game.mode === 'menu' || game.mode === 'done' ? 'skin' : layer); render(); showHud();
    marks.forEach((m) => (m.visible = true)); if (ring) ring.visible = true;
    setTimeout(() => { if (game.active) { if (game.mode === 'found') look(); else home(0.01); if (dog.pet) arrive(); } }, 60);
    if (!dog.pet) setTimeout(() => game.active && callDog(), 350);
  };
  game.exit = () => {
    if (!game.active) return; game.active = false;
    if (state.peekOn) { setHighlight(structures.get(state.peekOn), 0); state.peekOn = null; }
    state.labelFilter = null; state.reveal = null; hud.hidden = say.hidden = true; marks.forEach((m) => (m.visible = false)); if (ring) ring.visible = false;
    if (dog.pet) { const g = dog.pet.group; g.visible = false; g.scale.setScalar(1); g.rotation.y = 0; g.position.set(0, 0, q.z); dog.pet.U.uWalk.value.set(0, 0); }
    atlas.classList.remove('game-mode');
    setSex(snap.fem); setAge(snap.age, { now: true }); state.hidden = snap.hidden; applyLayers(Object.keys(snap.layers).filter((k) => snap.layers[k]), snap.skin, snap.muscle);
  };
  game.begin = begin; game.TRAILS = TRAILS; game.treat = treat; game.next = next; game.dog = dog; game.home = home;
  return game;
}
