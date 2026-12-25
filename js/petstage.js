// =============================================================
//  petstage.js — танцпол Пульса и Снежинки: кто танцует (один, вместе,
//  по очереди), какой танец, очки, реакции друг на друга, концовка.
//  Движения — в petmoves.js, суставы — в petpose.js, следы и
//  конфетти — в petfx.js. В игру «По следу» танцпол не вмешивается.
// =============================================================
import * as THREE from 'three';
import { DANCES, danceMove, endMove, watchMove, level, quad, REACT, reactW } from './petmoves.js';
import { blankPose, easePose, applyPose, dropPose, posePoint } from './petpose.js';
import { SHAPES, COLORS, DEFAULT, shapeIcon } from './specs.js';
import { initPetFx } from './petfx.js';
import { initMusic } from './music.js';
import { bark, meow, chime, pant, purr, sneeze, cheer } from './sound.js';
import { settings, saveSettings } from './perf.js';

const R = Math.random, pickOne = (l) => l[Math.floor(R() * l.length)], ss = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
const WHO = [['dog', 'Пульс'], ['tommy', 'Томми'], ['cat', 'Снежинка'], ['duo', 'Вместе'], ['turns', 'По очереди']];
const DISC = { breakdance: ['rays', 0.5], waltz: ['petals', 0.1], disco: ['tiles', 0.12], moonwalk: ['rings', 0], tango: ['glow', 0], robot: ['grid', 0], karajorga: ['petals', -0.12], twist: ['dots', 0.35] };
const SAY = { // короткие реплики
  dare: ['А так умеешь?', 'Теперь ты!', 'Повтори‑ка!', 'Твой выход!'],
  end: { dog: ['Гав! Спасибо!', 'Ещё! Ещё!', 'Хвост устал, а я нет'], cat: ['Мяу. Аплодируйте', 'Мур, это было легко', 'Можно вкусняшку?'], tommy: ['Мяу! Где мой корм?', 'Мур, я старался', 'Полосы не слетели?'] },
  tie: ['Ничья! Дай лапу!', 'Победила дружба!'],
  idle: { dog: ['Какой танец?', 'Лапы сами пляшут!', 'Гав! Включай музыку'], cat: ['Я готова. Ты готов?', 'Мур. Жду музыку', 'Выбирай, я умею всё'], tommy: ['Мяу! Я готов', 'Потанцуем — и к миске', 'Хвост трубой!'] },
  specs: { dog: ['Я звезда!', 'Мне идёт?', 'Крутой пёс!'], cat: ['Мур, стильно', 'Так и ходить буду', 'Ну как я вам?'], tommy: ['Мяу, круто!', 'Кто этот красавец?', 'Беру!'] },
  tap: { dog: ['Гав!', 'Приятно!', 'Почеши ещё!'], cat: ['Мур…', 'Мяу?', 'Можно за ушком'], tommy: ['Мур!', 'Ещё за ушком', 'Мяу! Погладь ещё'] },
};

const HEAD = { dog: [[0, 0.93, 0.52], [0, 0.8, 0.77], [0.075, 0.83, 0.54], [-0.075, 0.83, 0.54], [0, 0.74, 0.6]], cat: [[0.055, 0.8, 0.37], [-0.055, 0.8, 0.37], [0, 0.66, 0.51], [0, 0.6, 0.42]] }; // границы головы, чтобы реплика её не закрывала

export function initPetStage({ scene, camera, renderer, el, panel, PETS, need, live, gaze, perf, wake, toast, calm, flyTo, light, catOpen, redraw, busy }) {
  const st = { on: false, who: 'dog' }, D = {}; let run = null, last = null, own = 'dog', fx = null, music = null, ticket = 0, doneAt = 0, talkAt = 0;
  for (const kind of ['dog', 'tommy', 'cat']) D[kind] = { kind, sp: kind === 'dog' ? 'dog' : 'cat', q: PETS[kind], P: blankPose(), T: blankPose(), A: { R: PETS[kind].S.rig, dog: kind === 'dog', m: 1, side: 1 }, x: 0, k: 1, up: [], sayTo: 0, happy: 0, wink: 0, blink: 2 };
  const cast = () => (D[st.who] ? [D[st.who]] : [D.dog, D.cat]), two = () => st.who === 'duo' || st.who === 'turns', locked = (w) => w !== 'dog' && w !== 'tommy' && !catOpen(); // Снежинка и танцы вдвоём открываются вместе с секретом
  // ---------------- плашка на сцене: что играет и как остановить ----------------
  const dock = document.createElement('div'); dock.className = 'pet-dock'; dock.hidden = true; el.append(dock);
  for (const d of Object.values(D)) { d.el = document.createElement('div'); d.el.className = 'pet-say dog-say'; d.el.hidden = true; el.append(d.el); }
  const svg = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d.icon}"/></svg>`;
  function drawDock() {
    const d = run ? run.d : last; dock.hidden = !st.on || !d || (!run && !doneAt) || (run && run.phase === 'back'); if (dock.hidden) return;
    dock.style.setProperty('--c', d.color);
    dock.innerHTML = `<span class="ic">${svg(d)}</span><span class="nm"><b>${d.name}</b>${run ? '<i><u></u></i>' : '<small>Станцуем ещё?</small>'}</span>${run ? '<button class="stop" data-stop><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7h10v10H7z"/></svg>Стоп</button>' : '<button data-again>Ещё раз</button>'}<button data-next>Другой танец</button>`;
    dock.querySelectorAll('button').forEach((b) => (b.onclick = () => ('stop' in b.dataset ? st.stop() : st.play('again' in b.dataset ? d.id : DANCES[(DANCES.indexOf(d) + 1) % DANCES.length].id)))); place();
  }
  const place = () => { if (st.on) el.style.setProperty('--pz', (innerWidth <= 900 ? panel.offsetHeight : 0) + 'px'); };
  addEventListener('resize', () => st.on && place());
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && st.on && run && !document.querySelector('dialog[open]')) st.stop(); });

  // ---------------- кто где стоит, куда смотрит камера ----------------
  const wide = () => (two() ? (run && run.d.id === 'breakdance' ? 0.62 : 0.44) : 0);
  function layout() {
    const s = wide(); for (const d of cast()) { d.k = two() && d.kind === 'cat' ? 0.84 : 1; d.home = d.kind === 'dog' ? -s : s; Object.assign(d.A, { side: d.kind === 'dog' ? 1 : -1, m: two() && d.kind === 'cat' ? -1 : 1, duo: st.who === 'duo', lead: d.kind === 'dog', K: d.k }); }
  }
  st.view = (dur = 900) => {
    const W = el.clientWidth, H = Math.max(1, el.clientHeight), go = run && run.phase !== 'back', cover = (innerWidth <= 900 ? panel.offsetHeight : 0) + (go || doneAt ? 78 : 0), free = Math.max(0.4, (H - cover) / H), tan = Math.tan(camera.fov * Math.PI / 360);
    const w = two() ? wide() + (st.who === 'turns' ? 0.72 : 0.62) : 0.72, h = go ? 0.86 : 0.66, d = Math.max(h / (tan * free), w / (tan * W / H)) + 0.35, y = h * 0.86 - (cover / H) * d * tan, to = new THREE.Vector3(0, y, 0);
    flyTo(new THREE.Vector3(two() ? 0.1 : 0.34, 0.2, 1).normalize().multiplyScalar(d).add(to), to, calm ? 0.01 : dur);
  };
  // ---------------- открыть, закрыть, поменять состав ----------------
  async function gather() { // позвать на сцену тех, кого ещё нет
    const my = ++ticket; for (const d of Object.values(D)) { d.el.hidden = true; if (d.q.pet) d.q.pet.group.visible = false; }
    for (const d of cast()) if (!d.q.pet) { try { await need(d.kind); } catch (e) { console.error(e); busy('Не получилось собрать модель. Обновите страницу.'); return false; } }
    if (my !== ticket || !st.on) return false; busy(''); layout();
    for (const d of cast()) { stand(d); d.q.pet.group.visible = true; st.dress(d.kind); } renderer.shadowMap.needsUpdate = true; wake(); return true;
  }
  function stand(d) { dropPose(d.q.pet); quad(d.P, d.A); d.P.x = d.home; const g = d.q.pet.group; g.position.set(d.home, 0, d.q.z * d.k); g.scale.setScalar(d.k); d.q.pet.U.uWalk.value.set(0, 0); d.up.length = 0; }
  st.open = async () => {
    if (st.on) return; st.on = true; fx ||= initPetFx(scene); if (locked(st.who)) st.who = 'dog'; own = D[st.who] ? st.who : 'dog'; talkAt = performance.now() + 1500; doneAt = 0; place();
    if (await gather()) st.view(0.01);
  };
  st.close = () => {
    if (!st.on) return; st.on = false; ticket++; run = null; doneAt = 0; if (music) music.stop(); light(null); fx.clear(); dock.hidden = true; busy('');
    for (const d of Object.values(D)) { d.el.hidden = true; if (d.q.pet) { dropPose(d.q.pet); const g = d.q.pet.group; g.position.set(0, 0, d.q.z); g.visible = false; } }
  };
  st.setWho = async (w) => {
    if (locked(w) || (w === st.who && cast()[0].q.pet)) return; const was = run && run.phase === 'dance' ? run.d.id : null; halt(); st.who = w; own = D[w] ? w : own === 'tommy' ? 'dog' : own; redraw();
    if (await gather()) { st.view(700); if (was) st.play(was); }
  };
  const halt = () => { if (run) { run = null; music.stop(); light(null); fx.disc.off(); for (const d of cast()) { d.el.hidden = true; if (d.q.pet) stand(d); } } doneAt = 0; drawDock(); };

  // ---------------- танец ----------------
  st.play = (id) => {
    const d = DANCES.find((q) => q.id === id); if (!d || !st.on || !cast().every((q) => q.q.pet && q.q.pet.group.visible)) return;
    music ||= initMusic(); const want = settings.sound !== false && settings.petMusic !== false; if (music.on !== want) music.toggle();
    run = { d, beat: 0, last: -1, phase: 'dance', k: 0, re: null, next: 7 + R() * 5, seen: [], turn: -1, seg: d.bar * 4, trail: d.trail || 0 }; run.len = st.who === 'turns' ? run.seg * 4 : d.len; last = d; doneAt = 0;
    layout(); music.play(d.id, 0); fx.disc.on(DISC[id][0], d.color, calm ? 0 : DISC[id][1]); light(d.soft ? d.c2 : d.color, d.soft ? 0.4 : 0.28);
    for (const q of cast()) { q.el.hidden = true; q.up.length = 0; } redraw(); drawDock(); st.view(800); wake();
  };
  st.stop = () => { if (!run || run.phase === 'back') return; music.stop(); run.phase = 'back'; run.k = 0; run.re = null; light(null); fx.disc.off(); doneAt = 0; for (const d of cast()) d.sayTo = 0; drawDock(); redraw(); st.view(800); wake(); };
  function finale() {
    run.phase = 'end'; run.k = 0; run.re = null; run.dur = 4.6; music.stop(); cheer(); chime('done'); run.end = two() ? (run.d.end === 'bow' ? 'bow' : 'five') : run.d.end;
    for (const d of cast()) d.home = d.kind === 'dog' ? -0.42 * +two() : 0.42 * +two();
    if (two()) { const w = pickOne(['dog', 'cat']); say(D[w], run.end === 'five' ? pickOne(SAY.tie) : pickOne(SAY.end[w]), 2100); } else say(cast()[0], pickOne(SAY.end[cast()[0].kind]), 2600);
    drawDock();
  }
  const say = (d, text, ms = 1800) => { if (!text) return; d.el.textContent = text; d.el.w = 0; d.el.at = -1; d.el.hidden = false; d.sayTo = performance.now() + ms; };
  const voice = { bark: () => bark(1), meow: () => meow(0.95 + R() * 0.15), sneeze: () => sneeze() };

  // ---------------- смешные реакции ----------------
  function react(id) { // id или случайная из подходящих
    if (!run || run.phase !== 'dance' || run.re) return false; const C = cast(), pair = st.who === 'duo' && (run.d.id === 'waltz' || run.d.id === 'tango'), m = run.beat % 32;
    if (run.d.id === 'breakdance' && m > 5) return false; if (run.d.id === 'robot' && run.beat % 16 > 8) return false; // на полу и «без батарейки» не отвлекаемся
    const fit = Object.keys(REACT).filter((k) => { const q = REACT[k], a = C.find((d) => q.who === 'any' || d.sp === q.who); if (!a || (q.specs && a.q.specs.now.shape === 'none')) return false; if (C.length < 2) return !!q.solo; return pair ? q.pair || k === 'slip' || k === 'sneeze' : !q.pair; });
    const k = id && fit.includes(id) ? id : pickOne(fit.filter((q) => !run.seen.includes(q))) || pickOne(fit); if (!k) return false; const q = REACT[k], L = C.filter((d) => q.who === 'any' || d.sp === q.who), a = id && st.tapped && L.includes(st.tapped) ? st.tapped : pickOne(L);
    run.re = { q, a, b: C.find((d) => d !== a), k: 0, step: 0 }; run.seen.push(k); if (run.seen.length > 3) run.seen.shift(); return true;
  }
  function reactStep(dt) {
    const e = run.re; if (!e) return; e.k += dt / e.q.dur; const at = e.q.at || 0.1;
    if (e.step === 0 && e.k > at) { e.step = 1; say(e.a, e.q.say[0], 1500); if (e.q.snd) voice[e.q.snd](); }
    if (e.step === 1 && e.k > at + 0.34) { e.step = 2; if (e.b) say(e.b, e.q.say[1], 1500); else if (e.q.specs) say(e.a, e.q.say[1], 1100); }
    if (e.k >= 1) { run.re = null; run.next = run.beat + 9 + R() * 9; }
  }
  // нажали на зверя: в танце — выходка, без музыки — ласка
  st.tap = (x, y) => {
    const r = renderer.domElement.getBoundingClientRect(); let best = null, bd = 1e9;
    for (const d of cast()) if (d.q.pet) { v.set(0, d.kind === 'dog' ? 0.55 : 0.46, 0.05); posePoint(d.q.S, d.q.pet.U, v.toArray(), tmp); v.set(...tmp); d.q.pet.group.localToWorld(v); const dist = v.distanceTo(camera.position); v.project(camera); const q = Math.hypot((v.x * 0.5 + 0.5) * r.width + r.left - x, (0.5 - v.y * 0.5) * r.height + r.top - y) / (r.height / dist); if (q < bd) { bd = q; best = d; } }
    if (!best || bd > 0.95) return; wake();
    if (run) { st.tapped = best; react(best.kind === 'dog' ? pickOne(['joy', 'slip', 'wow', 'sneeze', 'shame']) : pickOne(['cool', 'slip', 'tail'])); st.tapped = null; return; }
    best.happy = performance.now() + 2600; best.wink = 1; say(best, pickOne(SAY.tap[best.kind]), 1700); if (best.kind === 'dog') { bark(1); setTimeout(() => st.on && !run && pant(), 350); } else purr();
  };

  // ---------------- частицы в такт ----------------
  const tint = (d) => (d.id === 'breakdance' || d.id === 'disco' || d.id === 'twist' ? fx.hue(R()) : fx.rgb(R() < 0.5 ? d.color : d.c2));
  function spawn(kind, d, c, p) {
    const x = p ? p[0] : (R() - 0.5) * 2, z = p ? p[2] : (R() - 0.5) * 1.4, y = p ? p[1] : 0.3, a = R() * 6.283, L = { c, size: 0.05 + R() * 0.03 };
    if (kind === 'petal') fx.parts.add('petal', [(R() - 0.5) * 2.4, 1.6 + R() * 0.5, (R() - 0.5) * 1.6], { ...L, vy: -0.3, drag: 0, sway: 0.2, life: 5.5, spin: (R() - 0.5) * 2, a: 0.9 });
    else if (kind === 'star' || kind === 'square') fx.parts.add(kind, [x, y * 0.4, z], { ...L, vx: Math.cos(a) * 0.95, vz: Math.sin(a) * 0.7, vy: 1 + R() * 0.8, g: 1.9, life: 1.25, spin: (R() - 0.5) * 7 });
    else if (kind === 'sparkle') fx.parts.add(kind, [x + (R() - 0.5) * 1.3, 0.15 + R() * 1.35, z + (R() - 0.5) * 0.9], { ...L, life: 0.9, spin: 1.4 });
    else if (kind === 'circle') fx.parts.add(kind, [x + (R() - 0.5) * 1.4, 0.03, z + (R() - 0.5)], { ...L, vy: 0.36, drag: 0, sway: 0.1, life: 2.9, a: 0.6 });
    else if (kind === 'paper') fx.parts.add(kind, [(R() - 0.5) * 2.4, 1.75 + R() * 0.7, (R() - 0.5) * 1.4], { c: fx.hue(R()), size: 0.045, vy: -0.1, g: 0.34, drag: 0.9, sway: 0.5, life: 4.2, spin: (R() - 0.5) * 12 });
    else fx.parts.add(kind, [x + (R() - 0.5) * 0.5, y + 0.25, z], { ...L, size: 0.08, vy: 0.42, drag: 0.2, sway: 0.24, life: 2, rot: (R() - 0.5) * 0.5 });
  }
  function beat(i) {
    const d = run.d;
    if (!calm) for (const q of cast()) { const g = q.q.pet.group.position, n = (d.soft ? 1 : 2) + (i % 4 === 0 ? 3 : 0); for (let k = 0; k < n; k++) spawn(pickOne(d.fx), d, tint(d), [g.x, 0.5, g.z]); }
    if (st.who === 'turns') { const n = Math.floor(run.beat / run.seg); if (n !== run.turn) { const was = run.turn; run.turn = n; if (was >= 0 && n < 4) { const a = D[was % 2 ? 'cat' : 'dog']; say(a, pickOne(SAY.dare), 1500); voice[a.kind === 'dog' ? 'bark' : 'meow'](); } } }
    if (i >= run.next && run.len - i > 7) { if (react()) run.next = 1e9; else run.next = i + 3; }
  }

  // ---------------- каждый кадр ----------------
  const v = new THREE.Vector3(), tmp = [0, 0, 0], PAW = (d, i) => { const f = d.A.R.J[i >> 1][3]; return [f[0] * (i % 2 ? -1 : 1), 0.004, f[2]]; };
  const world = (d, r) => { posePoint(d.q.S, d.q.pet.U, r, tmp); v.set(tmp[0], tmp[1], tmp[2]); return d.q.pet.group.localToWorld(v); };
  const cA = new THREE.Color(), cB = new THREE.Color();
  function trails(d, n) { // следы за лапами и отпечатки на полу
    const run0 = run.d, tr = run.trail, on = run.phase === 'dance', rib = on && !calm && (st.who !== 'turns' || d.show); cA.set(run0.color); cB.set(run0.c2); const bt = run.beat, a = cA.clone(), b = cB.clone();
    for (let i = 0; i < 4; i++) {
      const w = world(d, PAW(d, i)), y = w.y, h = bt * 0.045 + i * 0.25 + n * 0.12;
      if (rib) {
        if (tr === 1) fx.ribbons.push(n * 4 + i, w.x, Math.max(0.012, y), w.z, 0.045, (c, k) => c.setHSL((h - k * 0.22 + 2) % 1, 1, 0.52), 0.62);
        else if (tr === 3 && i < 2) fx.ribbons.push(n * 4 + i, w.x, Math.max(0.012, y), w.z, 0.034, (c, k) => c.copy(b).lerp(a, k), 0.6);
        else if (tr === 2 && i === 1) fx.ribbons.push(n * 4 + i, w.x, y, w.z, 0.06, (c, k) => c.copy(a).lerp(b, k).multiplyScalar(0.5), 1.25);
      }
      const p = (d.up[i] ||= [9, 9, 0]); if (on && y < 0.016 && Math.hypot(p[0] - w.x, p[1] - w.z) > (tr === 1 ? 0.1 : 0.13)) { p[0] = w.x; p[1] = w.z; const g = d.q.pet.group.rotation.y; if (tr === 1) cA.setHSL((bt * 0.11 + i * 0.13) % 1, 1, 0.55); else cA.copy(i % 2 ? a : b).multiplyScalar(tr ? 0.55 : 0.4); fx.prints.add(w.x, w.z, g, (d.kind === 'dog' ? 0.1 : 0.082) * d.k * 1.15, cA, tr === 1 ? 3.4 : 2.2); }
    }
    if (rib && tr === 2) { const w = world(d, d.A.R.tip); fx.ribbons.push(n * 4, w.x, w.y, w.z, 0.085, (c, k) => c.copy(b).lerp(a, k).multiplyScalar(0.45), 1.5); }
  }
  function dance(d, n, dt, t) {
    const T = d.T, id = run.d.id, U = d.q.pet.U, speed = run.d.stiff ? 42 : run.d.soft ? 9 : 15, r = run.rate, tb = run.beat + r / speed; let base = d.home, bz = 0;
    if (run.phase === 'dance') {
      if (st.who === 'turns') { const k = Math.min(3, Math.floor(run.beat / run.seg)), me = (k % 2 ? 'cat' : 'dog') === d.kind, low = id === 'breakdance'; d.show = me; d.A.duo = false; if (me) { danceMove(id, Math.floor(k / 2) * run.seg + run.beat - k * run.seg + r / speed, T, d.A); base = -d.A.side * (low ? 0.27 : 0.2); bz = 0.16; } else { watchMove(tb, T, d.A); base = -d.A.side * (low ? 1 : 0.78); bz = low ? -0.36 : -0.2; } } else danceMove(id, tb, T, d.A);
      if (T.abs) base = 0; if (T.off > 0.5 && !d.off) { d.off = true; if (n === 0) say(d, 'Бзз… батарейка села', 1400); } else if (T.off < 0.1) d.off = false;
    } else if (run.phase === 'end') endMove(run.end, Math.min(1, run.k), T, d.A); else { quad(T, d.A); T.abs = 0; }
    T.x += base; T.z += bz; const e = run.re; if (e) { const w = reactW(e.k); if (e.a === d) e.q.a(e.k, T, w, d.A); else if (e.b === d && e.q.b) e.q.b(e.k, T, w, d.A); }
    level(T); easePose(d.P, T, 1 - Math.exp(-dt * (run.phase === 'back' ? 11 : run.beat < 1 ? 8 : speed)));
    if (calm) d.P.lift *= 0.4;
    applyPose(d.q.pet, d.q.S, d.P, 0, d.q.z * d.P.c * d.k, d.k);
    const wag = d.P.wag, m = d.A.dog ? 0.085 : 0.06; d.ph = (d.ph || 0) + dt * (d.A.dog ? 11 : 6); U.uTail.value.set(m * wag * Math.sin(d.ph), 0);
    U.uBeat.value = Math.exp(-((((t * 2.6) % 1 - 0.12) / 0.07) ** 2)); U.uBr.value = 0.5 + 0.5 * Math.sin(t * 7);
    if (t > d.blink || d.blink - t > 9) d.blink = t + 2 + R() * 3; const bl = d.blink - t < 0.2 ? Math.max(0.08, Math.abs(d.blink - t - 0.1) / 0.1) : 1; U.uEye.value = Math.max(0.06, Math.min(1, d.P.eye) * bl);
    trails(d, n);
  }
  function rest(d, dt, t, now) { // ждут музыку: переглядываются, виляют хвостом
    const o = D[d.kind === 'dog' ? 'cat' : 'dog'], U = d.q.pet.U, look = two() && Math.sin(t * 0.6 + (d.kind === 'cat' ? 1 : 0)) > 0.35, happy = now < d.happy; let g = null;
    if (look && !happy) { v.set(0, 0.7, 0.42); o.q.pet.group.localToWorld(v); g = gaze(d.q, v); } else if (Math.sin(t * 0.45 + d.home) > 0) g = gaze(d.q, camera.position);
    live(d.q, dt, t, { happy, gaze: g, fast: 1.5 }); if (d.wink > 0) { d.wink = Math.max(0, d.wink - dt / 1.9); const k = 1 - d.wink; U.uSpec.value.set(ss(k / 0.2) * (1 - ss((k - 0.66) / 0.24)), 0); } else U.uSpec.value.set(0, 0);
  }
  let shAt = 0;
  st.update = (dt, t) => {
    if (!cast().every((d) => d.q.pet && d.q.pet.group.visible)) return; const now = performance.now(), C = cast();
    if (run) {
      run.rate = run.d.bpm / 60 * (calm ? 0.75 : 1);
      if (run.phase === 'dance') { run.beat += dt * run.rate; music.update(run.beat, run.rate); const i = Math.floor(run.beat); if (i !== run.last) { run.last = i; beat(i); } if (run.beat >= run.len) finale(); }
      reactStep(dt); if (run.phase === 'end') { const was = run.k; run.k += dt / run.dur; if (!calm) for (const a of [0.1, 0.22, 0.4]) if (was < a && run.k >= a) for (let i = 0; i < 34; i++) spawn(run.end === 'bow' ? 'petal' : 'paper', run.d, tint(run.d)); if (run.k >= 1) { run.phase = 'back'; run.k = 0; light(null); fx.disc.off(); run.done = true; } } else if (run.phase === 'back') run.k += dt / 0.75;
      C.forEach((d, n) => dance(d, n, dt, t));
      if (run.phase === 'back' && run.k >= 1) { const done = run.done; run = null; for (const d of C) stand(d); if (done) { doneAt = now + 12000; talkAt = now + 9000; } drawDock(); redraw(); if (done) st.view(900); }
    } else {
      for (const d of C) rest(d, dt, t, now);
      if (now > talkAt) { talkAt = now + 9000 + R() * 7000; const d = pickOne(C); say(d, pickOne(SAY.idle[d.kind]), 2200); }
      if (doneAt && now > doneAt) { doneAt = 0; drawDock(); }
    }
    const p = run && run.phase === 'dance' ? (calm || run.d.soft ? 0.5 + 0.2 * Math.sin(run.beat * 1.05) : (1 - (run.beat % 1)) ** 2) : 0.3; if (run && run.d.id === 'disco' && !calm) fx.disc.tint(cA.setHSL((run.beat * 0.06) % 1, 0.8, 0.6));
    fx.disc.update(dt, p); fx.parts.update(dt, renderer.domElement.height); fx.ribbons.update(dt, camera); fx.prints.update(dt);
    perf.pick(camera.position.length() * 0.75, ''); if (perf.L.shadow && t - shAt > (perf.level === 'high' ? 0.03 : 0.07)) { shAt = t; renderer.shadowMap.needsUpdate = true; }
  };
  const tools = el.querySelector('.stage-tools'), onScreen = (d, p, W, H) => { world(d, p).project(camera); return [(v.x * 0.5 + 0.5) * W, (0.5 - v.y * 0.5) * H]; };
  // место для реплики: над головой, а если там занято — сбоку. dir: -1 — собеседник справа, 1 — слева
  function sayPlace(d, w, h, dir, taken, W) {
    const [l, t, r, b] = d.box, cx = (l + r) / 2, up = t - h - 8, side = [[r + 8, t], [l - w - 8, t], [r + 8, (t + b - h) / 2], [l - w - 8, (t + b - h) / 2]], more = [[cx - w * 0.8, up], [cx - w * 0.2, up], [cx - w, up], [cx, up]];
    const spots = [[cx - w * (0.5 - dir * 0.3), up], [cx - w / 2, up], ...more, ...side]; let best = null, bc = 1e9;
    spots.forEach(([x, y], i) => {
      x = Math.max(8, Math.min(W - w - 8, x)); y = Math.max(10, y); let c = i * 0.08 - (d.el.at === i ? 0.5 : 0); // уже выбранное место удерживаем, чтобы реплика не прыгала
      for (const q of taken) c += q[4] * Math.max(0, Math.min(x + w, q[2]) - Math.max(x, q[0])) * Math.max(0, Math.min(y + h, q[3]) - Math.max(y, q[1])) / (h * h);
      if (c < bc) { bc = c; best = [x, y, i]; }
    });
    d.el.at = best[2]; return best;
  }
  st.labels = () => { // реплики над головами и полоска времени
    const W = el.clientWidth, H = el.clientHeight, now = performance.now(), C = cast(), taken = []; // taken — что нельзя закрывать: [слева, сверху, справа, снизу, важность]
    for (const d of C) if (!d.el.hidden && (now > d.sayTo || !d.q.pet)) d.el.hidden = true;
    if (C.some((d) => !d.el.hidden)) {
      for (const d of C) if (d.q.pet) {
        d.box = [1e4, 1e4, -1e4, -1e4]; for (const p of HEAD[d.sp]) { const [x, y] = onScreen(d, p, W, H); d.box = [Math.min(d.box[0], x - 6), Math.min(d.box[1], y - 6), Math.max(d.box[2], x + 6), Math.max(d.box[3], y + 6)]; }
        taken.push([...d.box, 10]); const paw = d.q.S.rig.J[0][3]; for (const m of [1, -1]) { const [x, y] = onScreen(d, [paw[0] * m, paw[1], paw[2]], W, H); taken.push([x - 16, y - 16, x + 16, y + 16, 1.5]); }
      }
      taken.push([tools.offsetLeft - 6, 0, W, tools.offsetTop + tools.offsetHeight + 4, 6]);
      for (const d of C) if (!d.el.hidden) { const w = d.el.w ||= d.el.offsetWidth, o = C.length > 1 ? C[C[0] === d ? 1 : 0].box : null, [x, y] = sayPlace(d, w, 32, o ? Math.sign(d.box[0] + d.box[2] - o[0] - o[2]) : 0, taken, W); taken.push([x - 6, y - 4, x + w + 6, y + 36, 8]); d.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; }
    }
    const u = run && dock.querySelector('u'); if (u) u.style.transform = `scaleX(${Math.min(1, run.phase === 'dance' ? run.beat / run.len : 1).toFixed(3)})`;
  };

  // ---------------- очки ----------------
  const specsOf = (kind) => ({ ...DEFAULT[kind], ...((settings.specs || {})[kind] || {}) });
  st.dress = (kind) => { const q = PETS[kind]; if (q.specs) q.specs.set(specsOf(kind)); };
  st.wear = (kind, o) => { settings.specs = { ...(settings.specs || {}), [kind]: { ...specsOf(kind), ...o } }; saveSettings(); st.dress(kind); const d = D[kind]; if (st.on && !run && cast().includes(d) && specsOf(kind).shape !== 'none') { d.wink = o.shape ? 0.55 : 0; d.happy = performance.now() + 1500; say(d, pickOne(SAY.specs[kind]), 1500); } wake(); };

  // ---------------- панель ----------------
  st.html = () => {
    const open = catOpen(), live = run && run.phase !== 'back', S = specsOf(own);
    return `<h2>Танцпол</h2><p>${open ? 'Выберите, кто выйдет на сцену, и нажмите на танец.' : 'Выберите Пульса или Томми и нажмите на танец.'} Во время танца можно нажать на самого танцора.</p>
      <h4>Кто танцует</h4><div class="seg pet-who" role="group" aria-label="Кто танцует">${WHO.map(([k, t]) => `<button data-who="${k}" aria-pressed="${st.who === k}" class="${st.who === k ? 'on' : ''}" ${locked(k) ? 'disabled' : ''}>${t}</button>`).join('')}</div>
      ${open ? '' : '<p class="pet-lock">Пульс ищет пару для вальса. Кто‑то маленький теряет в игре «По следу» льдинки с отпечатками лап. Найдите его, и откроются танцы вдвоём.</p>'}
      <h4>Танец</h4><div class="pet-dances">${DANCES.map((d) => { const on = live && run.d === d; return `<button data-dance="${d.id}" style="--c:${d.color}" aria-pressed="${!!on}" class="${on ? 'on' : ''}">${svg(d)}<span><b>${d.name}</b><small>${on ? 'Нажмите, чтобы остановить' : d.mood}</small></span></button>`; }).join('')}</div>
      <button class="btn wide ${live ? 'pet-stop' : 'accent'}" data-go>${live ? 'Остановить танец' : last ? `Повторить: ${last.name}` : 'Начать с брейк‑данса'}</button>
      <label class="switch"><input type="checkbox" data-music ${settings.sound !== false && settings.petMusic !== false ? 'checked' : ''}><i></i><span>Музыка</span></label>
      <h4>Очки</h4>${`<div class="seg" role="group" aria-label="Чьи очки">${WHO.filter(([k]) => D[k] && !locked(k)).map(([k, t]) => `<button data-own="${k}" aria-pressed="${own === k}" class="${own === k ? 'on' : ''}">${t}</button>`).join('')}</div>`}
      <div class="pet-specs" role="group" aria-label="Форма очков">${SHAPES.map(([k, t]) => `<button data-shape="${k}" aria-pressed="${S.shape === k}" class="${S.shape === k ? 'on' : ''}">${shapeIcon(k)}<span>${t}</span></button>`).join('')}</div>
      <div class="pet-cols" role="group" aria-label="Цвет очков">${COLORS.map((c) => `<button data-col="${c.id}" aria-pressed="${S.color === c.id}" class="${S.color === c.id ? 'on' : ''}" title="${c.name}" aria-label="${c.name}" style="--d:${c.dot}" ${S.shape === 'none' ? 'disabled' : ''}></button>`).join('')}<span>${S.shape === 'none' ? 'Сначала выберите форму' : COLORS.find((c) => c.id === S.color).name}</span></div>
      <p class="pet-note">Очки остаются на мордочке и в игре «По следу».</p>`;
  };
  st.bind = (keep) => {
    const all = (s, f) => panel.querySelectorAll(s).forEach(f);
    all('[data-who]', (b) => (b.onclick = () => st.setWho(b.dataset.who)));
    all('[data-dance]', (b) => (b.onclick = () => (run && run.phase !== 'back' && run.d.id === b.dataset.dance ? st.stop() : st.play(b.dataset.dance))));
    all('[data-go]', (b) => (b.onclick = () => (run && run.phase !== 'back' ? st.stop() : st.play((last || DANCES[0]).id))));
    all('[data-music]', (b) => (b.onchange = () => { settings.petMusic = b.checked; if (b.checked && settings.sound === false) { settings.sound = true; } saveSettings(); music ||= initMusic(); if (music.on !== b.checked) music.toggle(); }));
    all('[data-own]', (b) => (b.onclick = () => { own = b.dataset.own; keep(); }));
    all('[data-shape]', (b) => (b.onclick = () => { st.wear(own, { shape: b.dataset.shape }); keep(); }));
    all('[data-col]', (b) => (b.onclick = () => { st.wear(own, { color: b.dataset.col }); keep(); }));
  };
  Object.defineProperties(st, { run: { get: () => run }, playing: { get: () => !!run && run.phase !== 'back' }, name: { get: () => (run ? run.d.name : last ? last.name : 'Танцпол') }, dock: { value: drawDock }, react: { value: react }, D: { value: D }, fx: { get: () => fx } });
  return st;
}
