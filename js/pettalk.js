// =============================================================
//  pettalk.js — «Поговорить»: окно разговора с Пульсом или Снежинкой и
//  то, как они себя ведут на сцене: садятся, ложатся, дают лапу, спят и
//  сами решают, чем заняться. Что ответить, решает petmind.js.
// =============================================================
import * as THREE from 'three';
import { quad, bip, level } from './petmoves.js';
import { blankPose, easePose, applyPose, dropPose, posePoint } from './petpose.js';
import { makeMind, loadMind, words } from './petmind.js';
import { DISEASES } from './diseases.js';
import { bark, pant, purr, meow, tsk, chime } from './sound.js';

const PI = Math.PI, TAU = PI * 2, sin = Math.sin, R = Math.random, ss = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
const bump = (x, a, b, c, d) => ss((x - a) / (b - a)) * (1 - ss((x - c) / (d - c)));
const F = (P, i, x, y, z, tilt = 0) => { const l = P.leg[i]; l[0] = 1; l[1] = x; l[2] = y; l[3] = z; l[4] = tilt; };
const L = (P, i, a, out, el = 0, wr = 0) => { const l = P.leg[i]; l[0] = 0; l[5] = a; l[6] = out; l[7] = el; l[8] = wr; };

// ---------------- позы: t — секунды с начала, k — доля от 0 до 1 ----------------
function seat(P, A) { // сидит: таз у пола, передние лапы прямые
  quad(P, A); const J = A.R.J, k = A.R.k; P.pitch = -0.55; P.dy = -0.2 * k; P.sp[0] = -0.12; P.flat = 1; P.tl[1] = A.dog ? 0.5 : 0.95;
  for (const i of [0, 1]) F(P, i, J[0][3][0] * 0.9, 0, J[0][3][2] - 0.13 * k);
  for (const i of [2, 3]) F(P, i, J[1][3][0] * 1.3, 0.02, J[1][3][2] + 0.2 * k, -1.35);
}
function down(P, A) { // лежит на животе, передние лапы вытянуты по полу
  quad(P, A); const J = A.R.J, k = A.R.k; P.pitch = -0.16; P.flat = 1; P.dy = -0.38 * k; P.tl[1] = A.dog ? 0 : 0.45;
  for (const i of [0, 1]) L(P, i, 0.6, 0.1, -1.95, 0.1);
  for (const i of [2, 3]) F(P, i, J[1][3][0] * 1.5, 0.02, J[1][3][2] + 0.14 * k, -1.35);
}
// id: [сколько секунд, поза(P, A, k, t)]. Длинные позы держатся, пока зверь не решит встать
const POSE = {
  sit: [14, seat], think: [5, (P, A, k) => { seat(P, A); P.hd[2] = 0.2 * bump(k, 0, 0.15, 0.8, 1); }],
  lie: [18, (P, A, k, t) => { down(P, A); P.hd[1] = 0.04 * sin(t); }],
  sleep: [30, (P, A, k, t) => { down(P, A); P.hd[1] = 0.42; P.nk = 0.34; P.hd[2] = 0.12; P.eye = 0.05; P.wag = 0; P.sq = 0.012 * sin(t * 1.5); P.tl[0] = 0.5; }],
  paw: [4.2, (P, A, k, t) => { seat(P, A); const u = bump(k, 0.04, 0.16, 0.8, 0.95); L(P, 0, -1.15 * u + 0.1 * sin(t * 7) * u, 0.05, 0.25, 0.2 * u); P.leg[0][0] = 1 - u; F2(P, 0, A); P.hd[2] = 0.14 * u; P.wag = 2.5; }],
  beg: [5, (P, A, k, t) => { bip(P, A, { lean: 1.22, dy: -0.06 }); for (const i of [0, 1]) L(P, i, -0.15 + 0.2 * sin(t * 5), -0.05, -1.05, 0.8); P.wag = 2; }],
  spin: [2.6, (P, A, k, t) => { quad(P, A); P.yaw = TAU * 2 * ss(k / 0.9); P.hd[0] = 0.5 * bump(k, 0, 0.1, 0.8, 0.95); P.wag = 4; step(P, A, t, 0.8 * bump(k, 0, 0.06, 0.85, 0.95)); }],
  jump: [1.9, (P, A, k) => { quad(P, A); const K = A.R.k; for (const [a, h] of [[0.12, 0.26], [0.52, 0.18]]) { const u = (k - a) / 0.3; P.dy -= 0.1 * K * (bump(u, -0.35, -0.12, -0.05, 0.05) + bump(u, 0.98, 1.05, 1.1, 1.35)); if (u > 0 && u < 1) { P.lift = h * 4 * u * (1 - u); P.pitch = -0.3 * Math.cos(PI * u); for (let i = 0; i < 4; i++) { P.leg[i][2] = P.lift * 0.95; P.leg[i][3] += (i < 2 ? 0.08 : -0.07) * sin(PI * u); } } } P.wag = 3; }],
  stretch: [4.6, (P, A, k) => { quad(P, A); const u = bump(k, 0.02, 0.28, 0.7, 0.92), J = A.R.J, q = A.R.k; P.pitch = 0.42 * u; P.dy = 0.01 * u; P.sp[0] = -0.1 * u; P.hd[1] = -0.45 * u; P.nk = -0.15 * u; P.tl[1] = 0.45 * u; P.eye = 1 - 0.75 * u; for (const i of [0, 1]) F(P, i, J[0][3][0], 0.01 * u, J[0][3][2] + 0.15 * q * u, -0.75 * u); }],
  sniff: [3.6, (P, A, k, t) => { quad(P, A); const u = bump(k, 0, 0.16, 0.82, 0.98); P.nk = 0.5 * u; P.sp[0] = 0.16 * u; P.hd[1] = 0.45 * u + 0.05 * sin(t * 38) * u; P.hd[0] = 0.4 * sin(t * 1.9) * u; step(P, A, t, 0.3 * u); P.wag = 1.6; }],
  tilt: [2.8, (P, A, k) => { quad(P, A); P.hd[2] = 0.36 * bump(k, 0, 0.16, 0.8, 1); }],
  happy: [2.6, (P, A, k, t) => { quad(P, A); P.wag = 4; P.lift = A.dog ? 0.045 * Math.abs(sin(t * 8)) * (1 - k) : 0; P.hd[1] = -0.12; }],
  sad: [4, (P, A, k) => { down(P, A); P.hd[1] = 0.3; P.nk = 0.2; P.eye = 0.6; P.wag = 0; }],
  voice: [1.6, (P, A, k, t) => { quad(P, A); P.hd[1] = -0.3 * Math.abs(sin(t * 9.2)) * (1 - k); P.wag = 2; }],
  look: [4, (P, A) => quad(P, A)], stand: [0.8, (P, A) => quad(P, A)],
};
function F2(P, i, A) { const f = A.R.J[0][3], l = P.leg[i]; l[1] = f[0] * 0.9; l[2] = 0; l[3] = f[2] - 0.13 * A.R.k; } // вторая половина позы «дай лапу»: откуда лапа поднялась
function step(P, A, t, w) { for (let i = 0; i < 4; i++) { const l = P.leg[i], a = t * 13 + (i === 0 || i === 3 ? 0 : PI); l[2] += Math.max(0, sin(a)) * 0.05 * A.R.k * w; l[3] += Math.cos(a) * 0.035 * A.R.k * w; } }
const ALIAS = { wake: 'stand', purr: 'sit', pet: 'happy', treat: 'happy', play: 'spin' }, LONG = new Set(['sit', 'lie', 'sleep', 'sad']);
const THINK = { dog: ['Что это пахнет?', 'Я слушаю', 'Погладите?', 'Интересно…', 'Хвост на месте'], cat: ['Мур…', 'Я всё вижу', 'Тихо. Хорошо', 'Наблюдаю', 'Можно погладить'], tommy: ['Мур…', 'Где мой корм?', 'Кто там за дверью?', 'Полосы на месте', 'Почешите за ушком'] };

export function initPetTalk({ camera, el, panel, PETS, live, gaze, wake, calm, catOpen, showPart, showLayer, outside, inside, dance, hunt, openAtlas, openIll }) {
  const store = loadMind(), T = {}, talk = { on: false, get kind() { return me && me.kind; } }; let me = null, seenAt = 0;
  for (const kind of ['dog', 'tommy', 'cat']) { const S = PETS[kind].S; T[kind] = { kind, sp: kind === 'dog' ? 'dog' : 'cat', q: PETS[kind], A: { R: S.rig, dog: kind === 'dog', m: 1, side: 1 }, P: blankPose(), T: blankPose(), act: null, free: true, log: [], mind: null, chips: [], ph: 0, sayTo: 0, H: new THREE.Vector2(), want: 0, idea: 0 }; }
  const say = document.createElement('div'); say.className = 'pet-say dog-say'; say.hidden = true; el.append(say);
  const mindOf = (d) => (d.mind ||= makeMind({ kind: d.kind, pets: { dog: PETS.dog, cat: d.sp === 'cat' || catOpen() ? PETS.cat : null }, open: catOpen, store }));

  // ---------------- открыть и закрыть ----------------
  talk.open = (kind) => {
    const d = T[kind]; if (me && me !== d) talk.close(); me = d; talk.on = true; const now = performance.now(); d.want = now + 9000; d.idea = now + 40000; seenAt = now; d.ideas = 0;
    if (!d.log.length) { const h = mindOf(d).hello(); d.log.push({ who: d.kind, text: h.text }); d.chips = h.chips; d.first = h.pose; }
  };
  talk.close = () => { if (!me) return; const d = me; me = null; talk.on = false; clearTimeout(d.timer); clearTimeout(d.go); d.wait = d.hold = false; d.act = null; d.free = true; say.hidden = true; if (d.mind) d.mind.asleep = false; if (d.q.pet) { dropPose(d.q.pet); d.q.pet.group.position.set(0, 0, d.q.z); } };
  // начать позу; показывая орган, зверь стоит ровно
  function pose(id, still) { const d = me; id = ALIAS[id] || id; if (!POSE[id] || !d) return; if (d.free) { quad(d.P, d.A); d.free = false; } d.act = { id, t: 0, len: POSE[id][0] * (calm ? 1 : 0.85 + R() * 0.3) }; d.mind.asleep = id === 'sleep'; d.want = performance.now() + d.act.len * 1000 + 5000 + R() * 6000; if (still) d.hold = true; wake(1500); }
  talk.pose = pose;
  const think = (text, ms = 2200) => { say.textContent = text; say.w = 0; say.hidden = false; me.sayTo = performance.now() + ms; };
  const VOICE = { bark: (n) => bark(n), meow: (n) => { for (let i = 0; i < n; i++) setTimeout(() => meow(0.95 + R() * 0.12), i * 800); } };
  const voice = (n = 1) => VOICE[me.kind === 'dog' ? 'bark' : 'meow'](n);

  // ---------------- разговор ----------------
  function send(text) {
    text = text.trim(); const d = me; if (!text || !d || d.wait) return; const now = performance.now(); d.idea = now + 60000; d.ideas = 0;
    push({ who: 'me', text }); d.wait = true; d.chips = []; d.mind.asleep = false; draw(); const r = d.mind.reply(text); if (!d.hold) pose('tilt');
    d.timer = setTimeout(() => { d.wait = false; if (me !== d) return; push({ who: d.kind, text: r.text, link: r.link, serious: r.serious }); d.chips = r.chips; draw(); if (!r.quiz && innerWidth > 900) focus(); react(r); }, calm ? 60 : 380 + Math.min(700, r.text.length * 4));
  }
  talk.send = send;
  function react(r) {
    const d = me; d.hold = false; const show = r.show && !r.soft && d.q.INFO[r.show];
    if (show) { showPart(r.show); pose('stand', true); return; } if (r.layer) { showLayer(r.layer); pose('stand', true); return; } if (inside()) outside();
    if (r.act === 'dance') { const w = r.move || []; d.go = setTimeout(() => me === d && dance(d.kind, w), 900); return; }
    if (r.act === 'play' && d.sp === 'cat') { talk.rest(); hunt(); return; } if (r.act === 'outside') outside();
    if (r.act === 'sniff') tsk(4, 0.15); if (r.act === 'voice') voice(2); if (r.act === 'purr') d.sp === 'cat' ? purr() : pant(); if (r.act === 'pet') { d.happy = performance.now() + 4000; d.sp === 'cat' ? purr() : pant(); } if (r.act === 'treat') chime('treat');
    if (r.voice) voice(r.voice); if (r.ok !== undefined) chime(r.ok ? 'found' : 'treat'); if (r.pose === 'happy') d.happy = performance.now() + 2200; if (r.pose) pose(r.pose); else if (d.act && d.act.id === 'tilt') pose('look');
  }
  talk.rest = () => { if (!me) return; me.act = null; me.free = true; if (me.q.pet) { dropPose(me.q.pet); me.q.pet.group.position.set(0, 0, me.q.z); } };
  // погладили на сцене
  talk.stroke = () => { if (!me) return; me.mind.act('pet'); me.mind.asleep = false; me.happy = performance.now() + 4000; me.sp === 'cat' ? purr() : pant(); think(me.sp === 'cat' ? 'Мур‑р‑р' : 'Приятно!'); pose('happy'); bars(); };

  // ---------------- окно ----------------
  const nick = (k) => PETS[k].who;
  function push(m) { const d = me; d.log.push(m); if (d.log.length > 60) d.log.shift(); const c = panel.querySelector('.pt-log'); if (c) { c.append(bubble(m)); while (c.children.length > 60) c.firstChild.remove(); } }
  function bubble(m) {
    const p = document.createElement('div'); p.className = `msg ${m.who === 'me' ? 'me' : 'him'}${m.serious ? ' serious' : ''}`; if (m.who !== 'me') { const b = document.createElement('b'); b.textContent = nick(m.who); p.append(b); } p.append(m.text); // только текст: разметку из сообщения не вставляем
    if (m.link) { const b = document.createElement('button'); b.type = 'button'; b.className = 'pt-link'; const ill = m.link.ill && DISEASES.find((d) => d.id === m.link.ill); b.textContent = ill ? 'Посмотреть в лаборатории' : 'Открыть в атласе'; b.onclick = () => (ill ? openIll(ill.id) : openAtlas(m.link.atlas)); p.append(b); }
    return p;
  }
  function bars() { const m = me && me.mind; if (!m) return; panel.querySelectorAll('.pt-bar').forEach((b) => { const v = Math.round(m.me[b.dataset.k] * 100); b.querySelector('u').style.width = v + '%'; b.setAttribute('aria-label', `${b.title}: ${v}%`); }); const w = panel.querySelector('.pt-mood'); if (w && w.textContent !== m.word()) w.textContent = m.word(); }
  const focus = () => { const i = panel.querySelector('.pt-form input'); if (i) i.focus({ preventScroll: true }); };
  function draw() { // подсказки, «думает…», прокрутка вниз
    const c = panel.querySelector('.pt-chips'), w = panel.querySelector('.pt-wait'); if (!c || !me) return; w.hidden = !me.wait; c.textContent = '';
    for (const t of me.chips || []) { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.onclick = () => send(t); c.append(b); }
    bars(); panel.scrollTop = panel.scrollHeight;
  }
  talk.html = () => `<div class="pt-head"><b>${me ? nick(me.kind) : ''}</b> <span class="pt-mood"></span><div class="pt-bars">${[['e', 'Силы', '#4ade80'], ['j', 'Радость', '#ffd166'], ['c', 'Любопытство', '#7dd3fc']].map(([k, t, c]) => `<div class="pt-bar" data-k="${k}" title="${t}" role="img" style="--c:${c}"><small>${t}</small><i><u></u></i></div>`).join('')}</div></div>
    <p class="pt-note">Отвечает программа внутри этой страницы: интернет не нужен, разговор никуда не отправляется. Она знает не всё, может ошибиться и не заменяет врача. <button type="button" data-forget>Стереть память</button></p>
    <div class="chat pt-log" role="log" aria-live="polite"></div><p class="pt-wait" hidden>${me ? nick(me.kind) : ''} думает…</p><div class="asks pt-chips"></div>
    <form class="pt-form"><input type="text" maxlength="200" autocomplete="off" enterkeyhint="send" aria-label="Ваше сообщение" placeholder="Спросите или дайте команду"><button class="btn accent" aria-label="Отправить"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6"/></svg></button></form>`;
  talk.bind = () => {
    if (!me) return; const c = panel.querySelector('.pt-log'); if (!c) return; me.log.forEach((m) => c.append(bubble(m))); const f = panel.querySelector('.pt-form'), i = f.querySelector('input');
    i.value = me.draft || ''; i.oninput = () => { if (me) me.draft = i.value; }; f.onsubmit = (e) => { e.preventDefault(); const t = i.value; if (me.wait) return; i.value = me.draft = ''; send(t); };
    panel.querySelector('[data-forget]').onclick = () => { const d = me; d.mind.wipe(); d.log = [{ who: d.kind, text: d.kind !== 'cat' ? 'Готово: я всё забыл. Познакомимся заново?' : 'Готово: я всё забыла. Кто вы, приятный незнакомец?' }]; d.chips = d.mind.hello().chips; c.textContent = ''; c.append(bubble(d.log[0])); draw(); };
    draw();
  };

  // ---------------- каждый кадр ----------------
  const v = new THREE.Vector3(), tmp = [0, 0, 0]; let barAt = 0;
  talk.update = (dt, t) => {
    const d = me; if (!d || !d.q.pet) return; const now = performance.now(), U = d.q.pet.U, m = d.mind, happy = now < (d.happy || 0);
    if (d.first) { pose(d.first === 'happy' ? 'paw' : d.first); d.first = null; }
    m.tick(dt); if (now - barAt > 1500) { barAt = now; bars(); }
    if (d.act) { d.act.t += dt; if (d.act.t > d.act.len) { d.act = null; m.asleep = false; } }
    // своя воля: никто не командует — сам решает, что делать
    if (!d.act && !d.hold && !d.wait && now > d.want && !document.hidden) { const id = m.want(); pose(id); if (id === 'sniff' && d.kind === 'dog') tsk(3, 0.17); if (id === 'sleep') think('Хр‑р…', 3500); else if (R() < 0.3) think(THINK[d.kind][Math.floor(R() * 5)]); }
    if (!d.wait && !m.quiz && now > d.idea && d.ideas < 2 && !document.hidden && !(d.draft || '').trim()) { d.ideas++; d.idea = now + 75000; const o = m.idea(); push({ who: d.kind, text: o.text, link: o.link }); d.chips = o.chips; draw(); }
    U.uHead.value.copy(d.H); live(d.q, dt, t, { happy: happy && d.kind === 'dog', gaze: m.asleep ? [0, 0] : d.act && d.act.id === 'sniff' ? [0, 0] : Math.sin(t * 0.4) > -0.6 ? gaze(d.q, camera.position) : null, fast: (d.P.wag || 1) }); d.H.copy(U.uHead.value);
    if (d.free) return;
    const G = d.T; if (d.act) POSE[d.act.id][1](G, d.A, Math.min(1, d.act.t / d.act.len), d.act.t); else quad(G, d.A); const yaw = G.yaw; level(G);
    if (m.asleep) d.H.multiplyScalar(0.9); G.hd[0] += d.H.x * 0.8; G.hd[1] += d.H.y * 0.6; if (d.act && d.act.id === 'spin' && !d.spun) d.spun = true; else if (!yaw && d.spun) { d.P.yaw = 0; d.spun = false; }
    easePose(d.P, G, 1 - Math.exp(-dt * (d.act && (d.act.id === 'jump' || d.act.id === 'spin') ? 16 : 6)));
    const eye = U.uEye.value, tx = U.uTail.value.x, ty = U.uTail.value.y; applyPose(d.q.pet, d.q.S, d.P, 0, d.q.z * d.P.c, 1); U.uEye.value = Math.max(0.05, Math.min(eye, d.P.eye)); U.uTail.value.set(tx * Math.min(2, d.P.wag), ty);
  };
  talk.labels = () => { // мысль над головой
    if (say.hidden || !me || !me.q.pet) return; if (performance.now() > me.sayTo) { say.hidden = true; return; }
    const W = el.clientWidth, H = el.clientHeight, S = me.q.S, dog = me.kind === 'dog', at = (p) => { posePoint(S, me.q.pet.U, p, tmp); v.set(...tmp); me.q.pet.group.localToWorld(v).project(camera); return [(v.x * 0.5 + 0.5) * W, (0.5 - v.y * 0.5) * H]; };
    const [x, y] = at(dog ? [0, 0.95, 0.52] : [0, 0.83, 0.37]), w = (say.w ||= say.offsetWidth); say.style.transform = `translate(${Math.max(8, Math.min(W - w - 8, x - w / 2)).toFixed(1)}px,${Math.max(58, y - 46).toFixed(1)}px)`;
  };
  Object.defineProperties(talk, { me: { get: () => me }, POSES: { value: Object.keys(POSE) }, holding: { get: () => !!(me && me.hold) }, words: { value: words } });
  return talk;
}
