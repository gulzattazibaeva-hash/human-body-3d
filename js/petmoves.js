// =============================================================
//  petmoves.js — как танцуют Пульс и Снежинка. Каждый танец — своя
//  функция: получает время t в долях музыки и заполняет позу P
//  (см. petpose.js). Здесь же смешные реакции и концовки.
//  A — кто танцует: { R — чертёж зверя, dog, m — в какую сторону (1 или −1),
//  duo — танцуют вместе, lead — ведёт, side — где партнёр }.
// =============================================================
const PI = Math.PI, TAU = PI * 2, sin = Math.sin, cos = Math.cos, abs = Math.abs, max = Math.max, min = Math.min;
const mod = (a, n) => ((a % n) + n) % n;
const ss = (x) => { x = max(0, min(1, x)); return x * x * (3 - 2 * x); };
const span = (x, a, b) => ss((x - a) / (b - a));                       // 0 → 1 между a и b
const bump = (x, a, b, c, d) => span(x, a, b) * (1 - span(x, c, d));   // поднялось и опустилось
const mix = (a, b, k) => a + (b - a) * k;
const keys = (t, list, e = 0.5) => { const i = Math.floor(t), n = list.length, a = list[mod(i - 1, n)], b = list[mod(i, n)], k = ss((t - i) / e); return Array.isArray(a) ? a.map((x, j) => mix(x, b[j], k)) : mix(a, b, k); };
const hop = (t) => abs(sin(PI * t)), sw = (t) => sin(PI * t);

// лапа стоит в точке (x — наружу) или движется углами: плечо (минус — вперёд и вверх), в сторону, локоть, кисть
const F = (P, i, x, y, z, tilt = 0) => { const l = P.leg[i]; l[0] = 1; l[1] = x; l[2] = y; l[3] = z; l[4] = tilt; };
const L = (P, i, a, out, el = 0, wr = 0) => { const l = P.leg[i]; l[0] = 0; l[5] = a; l[6] = out; l[7] = el; l[8] = wr; };

// держатся за лапы: точки встречи общие для обоих. gap — между бёдрами, h — высота, w — ширина, z — ближе к ведущему или нет
const hold = (P, A, gap, h, w, z) => { const K = A.K || 1; for (const i of [0, 1]) F(P, i, w / K, h / K, (A.lead ? z : gap - z) / K, A.lead ? -1.15 : -1.9); };
const nudge = (P, i, k, x, y, z, tilt) => { const l = P.leg[i]; l[1] = mix(l[1], x, k); l[2] = mix(l[2], y, k); l[3] = mix(l[3], z, k); l[4] = mix(l[4], tilt, k); };

// стойка на четырёх лапах
export function quad(P, A) {
  const J = A.R.J; Object.assign(P, { x: 0, z: 0, dy: 0, yaw: 0, tw: 0, pitch: 0, roll: 0, c: 1, g: 0, lift: 0, nk: 0, eye: 1, up: 0, slip: 0, wag: 1, sq: 0, flat: 0 });
  P.sp.fill(0); P.hd.fill(0); P.tl.fill(0);
  for (let i = 0; i < 4; i++) { const f = J[i >> 1][3]; P.leg[i].fill(0); F(P, i, f[0], 0, f[2]); }
}
// стойка на задних лапах; lean — насколько выпрямлен, hl и hp — голова: поворот и наклон относительно зрителя
export function bip(P, A, { lean = 1.22, dy = 0.01, wide = 1.15, z = 0.05 } = {}) {
  quad(P, A); const R = A.R, k = R.k; P.c = 0; P.pitch = -lean; P.dy = dy * k; P.sp[0] = 0.16; P.flat = 1; P.tl[1] = R.tailUp;
  for (const i of [2, 3]) F(P, i, R.J[1][3][0] * wide, 0, z * k);
  for (const i of [0, 1]) L(P, i, 0.05, 0.05, -0.95, 0.75);
}
// голова смотрит на зрителя, как бы ни наклонилась спина
export function level(P) { if (!P.flat) return; const a = -(P.pitch + P.sp[0]) * P.flat; P.nk += a * 0.42; P.hd[1] += a * 0.58; }

const D = {
  // разминка стоя → вращение на полу → волчок на спине → стойка на лапах → прыжок и поза
  breakdance(t, P, A) {
    const m = mod(t, 32), b = hop(t), s = sw(t), n = Math.floor(t) % 2, k = A.R.k;
    if (m < 8) {
      bip(P, A, { lean: 1.12, dy: -0.045 - 0.03 * b, wide: 1.35 }); const q = hop(t); P.yaw = 0.38 * s; P.x = 0.05 * s; P.roll = 0.13 * s; P.wag = 2;
      F(P, 2 + n, 0.07 * k, 0.06 * q * k, (0.05 + 0.16 * q) * k, -0.5 * q); const o = keys(t, [1, 0], 0.45);
      for (const i of [0, 1]) L(P, i, -0.2, mix(-0.3, 1, o), mix(-1.1, -0.3, o), 0.3); P.sp[2] = -0.25 * s; P.hd[1] = 0.16 * b; P.hd[0] = -0.38 * s;
    } else if (m < 12) {
      quad(P, A); const a = (m - 8) * PI / 2, r = a * 2; P.yaw = a * A.m; P.dy = -0.12 * k; P.pitch = -0.1; P.roll = 0.3 * sin(r); P.sp[0] = 0.12; P.hd[1] = -0.3; P.hd[0] = -0.4 * A.m; P.tl[1] = 0.6;
      for (const i of [2, 3]) { const q = r + (i === 2 ? 0 : PI); F(P, i, (0.1 + 0.15 * max(0, sin(q))) * k, max(0, cos(q)) * 0.05 * k, (-0.27 + 0.13 * cos(q)) * k); }
      F(P, 0, 0.1 * k, max(0, sin(r)) * 0.05, 0.2 * k); F(P, 1, 0.1 * k, max(0, -sin(r)) * 0.05, 0.2 * k);
    } else if (m < 20) {
      quad(P, A); const u = m - 12, w = sin(u * PI / 2), g = span(u, 0, 1); P.flat = 0; P.g = 1; P.roll = PI * A.m; P.yaw = (TAU + u * PI * 1.25) * A.m; P.sp[0] = 0.34; P.nk = 0.34; P.hd[1] = 0.2; P.pitch = 0.06 * sin(u * PI); P.tl[1] = 0.5; P.tl[0] = 0.4 * w;
      const o = 0.2 + 0.65 * abs(w); L(P, 0, -0.45 * w, o * g, -0.5 + 0.35 * abs(w), 0.3); L(P, 1, 0.45 * w, o * g, -0.5 + 0.35 * abs(w), 0.3); L(P, 2, 0.5 * w, o * 1.1 * g, 0.35, 0.1); L(P, 3, -0.5 * w, o * 1.1 * g, 0.35, 0.1);
    } else if (m < 24.5) {
      quad(P, A); const u = m - 20, w = sw(u); P.g = 1; P.pitch = 1.2 * span(u, 0, 0.8) + 0.04 * w; P.yaw = (TAU * 6 + 0.75 * u) * A.m; P.sp[0] = -0.1; P.nk = -0.3; P.hd[1] = -0.5; P.tl[1] = -0.35; P.tl[0] = 0.3 * w;
      for (const i of [0, 1]) L(P, i, -1.12, 0.14, 0.05, 0.25); const q = keys(u / 2, [[-0.55, 0.15, 0.9], [0.45, 0.5, -0.1]], 0.35), e = keys(u / 2, [[0.45, 0.5, -0.1], [-0.55, 0.15, 0.9]], 0.35); L(P, 2, q[0], q[1], q[2], 0.2); L(P, 3, e[0], e[1], e[2], 0.2);
    } else if (m < 28.5) {
      const u = (m - 24.5) / 4; bip(P, A, { lean: 1.32, dy: 0.02, wide: 0.7 }); P.yaw = TAU * 3 * ss(u) * A.m; P.lift = 0.1 * k * bump(u, 0, 0.1, 0.1, 0.25); for (const i of [0, 1]) L(P, i, -0.1, -0.32, -1.25, 0.5); P.tl[0] = 0.7 * sin(u * PI) * A.m;
    } else {
      const u = m - 28.5; bip(P, A, { lean: 1.18, dy: -0.03, wide: 1.6 }); P.yaw = 0.42 * A.m; P.hd[0] = -0.42 * A.m; P.hd[1] = 0.14 * hop(u) - 0.05; L(P, 0, 0.12, -0.55, -1.15, 0.2); L(P, 1, 0.12, -0.55, -1.15, 0.2); P.sp[1] = 0.2 * A.m; P.hd[2] = 0.16 * A.m; P.eye = 0.55;
    }
  },
  // тихое кружение: на каждый такт из трёх долей — подъём и спуск
  waltz(t, P, A) {
    const u = t / 3, a = TAU * u / 4, r = 0.5 - 0.5 * cos(TAU * u), s = sin(PI * u), k = A.R.k;
    bip(P, A, { lean: 1.3, dy: -0.035 + 0.05 * r, wide: 0.95 }); P.eye = 0.42; P.wag = 0.3; P.tl[0] = 0.35 * sin(PI * u - 0.8); P.tl[1] += 0.12 * r;
    for (const i of [2, 3]) { const q = PI * u + (i === 2 ? 0 : PI); F(P, i, (0.075 + 0.02 * s) * k, 0.045 * k * max(0, sin(TAU * u + (i === 2 ? 0 : PI))), (0.05 + 0.075 * sin(q)) * k, 0.28 * r); }
    P.roll = 0.085 * s; P.sp[2] = 0.06 * s; P.hd[2] = -0.13 * s;
    if (A.duo) {
      const d = 0.45, y = a + (A.lead ? 0 : PI); P.abs = 1; P.yaw = y; P.x = -sin(y) * d + cos(y) * 0.02; P.z = -cos(y) * d - sin(y) * 0.02; P.roll *= A.lead ? 1 : -1; P.sp[2] *= A.lead ? 1 : -1; // качаются в одну сторону
      hold(P, A, d * 2, 0.7 + 0.035 * r, 0.17, 0.52); P.hd[0] = -0.3 + 0.1 * s; P.hd[1] = A.dog ? 0.16 : -0.24;
    } else {
      const c = mod(u, 8) > 7 ? ss(mod(u, 8) - 7) : 0; P.yaw = (a + TAU * c) * A.m; P.x = 0.2 * sin(TAU * u / 8); P.z = 0.12 * sin(TAU * u / 4); L(P, 0, -0.5, 0.3 + 0.1 * s, -0.75, 0.35); L(P, 1, -0.62 - 0.12 * r, 0.85, -0.15, -0.1); P.hd[0] = -0.35 * A.m;
    }
  },
  // лапа указывает на зеркальный шар и вниз, бёдра качаются
  disco(t, P, A) {
    const m = mod(t, 16), f = mod(Math.floor(t / 8), 2) ? 1 : 0, d = (f ? -1 : 1) * A.m, s = sw(t), up = keys(t, [1, 0], 0.5), k = A.R.k, i = (A.m > 0 ? f : 1 - f), j = 1 - i;
    bip(P, A, { dy: -0.02 - 0.03 * hop(t), wide: 1.3 }); P.roll = 0.13 * s; P.x = 0.045 * s; P.wag = 1.8; P.tl[0] = -0.5 * s;
    L(P, i, mix(0.35, -1.35, up), mix(-0.5, 0.42, up), mix(-0.35, -0.02, up), 0.1); L(P, j, 0.75, 0.72, -1.35, 0.5);
    P.sp[1] = 0.22 * d * up; P.sp[2] = -0.16 * s; P.hd[0] = 0.42 * d * up; P.hd[1] = -0.22 * up; P.hd[2] = 0.12 * s;
    F(P, 2, 0.1 * k, s > 0 ? 0.03 * s : 0, 0.05 * k, s > 0 ? 0.3 * s : 0); F(P, 3, 0.1 * k, s < 0 ? -0.03 * s : 0, 0.05 * k, s < 0 ? -0.3 * s : 0);
    if (m > 12) { const q = ss((m - 12) / 2.6); P.yaw = TAU * q * A.m; if (m < 14.6) { L(P, 0, -0.2, -0.3, -1.1, 0.4); L(P, 1, -0.2, -0.3, -1.1, 0.4); P.hd[0] = 0; } }
  },
  // скользит задом наперёд, потом разворот и замирает на носках
  moonwalk(t, P, A) {
    const m = mod(t, 16), c = mod(Math.floor(t / 16), 2) ? -1 : 1, k = A.R.k, n = Math.floor(t) % 2, u = ss(t - Math.floor(t)), W = A.duo ? 0.2 : 0.4, y = c * 1.25;
    bip(P, A, { lean: 1.24, dy: -0.03 }); P.wag = 0.4; const slide = span(m, 1.5, 10); P.yaw = y; P.x = c * W * (1 - 2 * slide); P.tl[0] = 0.3 * sin(t * PI / 2);
    if (m < 1.5 || (m >= 13 && m < 15.5)) { // лапа у очков
      const b = m < 1.5 ? 1 : 0; if (!b) { P.yaw = -c * 0.35; P.dy = 0.045 * k; for (const i of [2, 3]) F(P, i, 0.06 * k, 0.004, 0.05 * k, 0.75); } L(P, 0, -1.02, -0.28, -1.0, 0.5); L(P, 1, 0.5, 0.75, -0.4, 0); P.hd[1] = 0.2; P.hd[0] = b ? -c * 0.7 : 0.15; P.eye = 0.7;
    } else if (m < 10.5) {
      const a = 2 + n, b = 3 - n; F(P, a, 0.07 * k, 0, mix(0.15, -0.08, u) * k, 0); F(P, b, 0.07 * k, 0.012 * k, mix(-0.08, 0.15, u) * k, 0.62 * sin(PI * min(1, u + 0.25)));
      const w = sw(t); L(P, 0, -0.15 + 0.35 * w, 0.12, -0.75, 0.3); L(P, 1, -0.15 - 0.35 * w, 0.12, -0.75, 0.3); P.hd[0] = -c * 0.55; P.hd[1] = 0.1 * hop(t); P.sp[0] = 0.24;
    } else if (m < 13) { P.yaw = y + (TAU - y - c * 0.35 - (c < 0 ? TAU * 0 : 0)) * ss((m - 10.5) / 2.3); P.yaw = mix(y, -c * 0.35 + c * TAU, ss((m - 10.5) / 2.3)); P.dy = 0.03 * k; for (const i of [0, 1]) L(P, i, -0.1, -0.3, -1.2, 0.4); for (const i of [2, 3]) F(P, i, 0.05 * k, 0.003, 0.05 * k, 0.5); } else { P.yaw = -c * 1.25; }
    if (m >= 15.5) P.yaw = -c * 1.25;
  },
  // крадущийся шаг, резкие повороты головы и глубокий наклон
  tango(t, P, A) {
    const m = mod(t, 16), k = A.R.k, snap = keys(t / 2, [0.62, -0.62], 0.14), c = mod(Math.floor(t / 16), 2) ? -1 : 1, st = m < 4 ? m / 2 : m - 2, u = st - Math.floor(st), n = Math.floor(st) % 2;
    const go = c * (span(m, 0, 8) - 0.5) * (A.duo ? 0.34 : 0.75) * (1 - span(m, 13.5, 16)) - c * 0.5 * (A.duo ? 0.34 : 0.75) * span(m, 13.5, 16) * -1, dip = bump(m, 9.5, 10.4, 12.6, 13.6), q = 1 - bump(m, 8, 9, 13, 14);
    bip(P, A, { lean: 1.22, dy: -0.05 }); P.wag = 0.2; P.tl[1] += 0.25; P.tl[0] = 0.45 * keys(t / 2, [1, -1], 0.2); P.eye = 0.6;
    F(P, 2 + n, 0.055 * k, 0.05 * sin(PI * u) * q * k, (0.05 - 0.1 * cos(PI * u) * q) * k, 0.3 * sin(PI * u) * q); F(P, 3 - n, 0.055 * k, 0, (0.05 + 0.1 * cos(PI * u) * q) * k);
    if (A.duo) { // лицом друг к другу, в наклоне один держит, другой прогибается назад
      const y = c * 0.35 + (A.lead ? PI / 2 : -PI / 2) * 0.92 + 0.9 * (1 - span(m, 8, 9.4)) * 0, d = 0.45 + 0.02 * dip; P.abs = 1; P.yaw = y + TAU * span(m, 8, 9.4) * c; const a = P.yaw; P.x = -sin(a) * d + cos(a) * 0.02 + go * cos(c * 0.35); P.z = -cos(a) * d - sin(a) * 0.02;
      hold(P, A, d * 2, 0.7, 0.17, 0.52); P.hd[0] = snap * 0.8; P.hd[1] = A.dog ? 0.12 : -0.2;
      if (A.lead) { P.pitch += 0.2 * dip; P.hd[1] += 0.2 * dip; P.dy -= 0.03 * dip; for (const i of [0, 1]) nudge(P, i, dip, 0.15, 0.58 + 0.06 * i, 0.7, -1.3); } else { P.pitch -= 0.6 * dip; P.hd[1] -= 0.3 * dip; P.dy -= 0.05 * dip; const l = P.leg[3]; l[2] += 0.16 * dip * k; l[3] += 0.2 * dip * k; l[4] = -0.8 * dip; if (dip > 0.02) { const K = A.K || 1; nudge(P, 1, dip, 0.3 / K, 1.02 / K, 0.12 / K, -2.6); } }
    } else {
      P.yaw = c * (0.85 - 0.5 * dip) + TAU * span(m, 8, 9.4) * c; P.x = go; L(P, 0, -0.95, c > 0 ? 0.15 : -0.3, -0.08, 0); L(P, 1, 0.1, -0.35, -1.25, 0.3); P.hd[0] = snap - c * 0.3; P.sp[1] = 0.15 * snap;
      P.pitch -= 0.5 * dip; P.hd[1] = -0.35 * dip; P.dy -= 0.05 * dip; const l = P.leg[2]; l[2] += 0.12 * dip * k; l[3] += 0.22 * dip * k; l[4] -= 0.7 * dip; L(P, 0, mix(-0.95, -1.5, dip), 0.45, -0.05, 0);
    }
  },
  // поворот щелчками; на середине батарейка садится и включается снова
  robot(t, P, A) {
    const m = mod(t, 16), i = Math.floor(t), e = 0.16, k = A.R.k, z = (a) => keys(t, a, e);
    bip(P, A, { lean: 1.3, dy: 0, wide: 1.2 }); P.wag = 0; P.hd[0] = z([0, 0.55, 0.55, 0, 0, -0.55, -0.55, 0]) * A.m; P.hd[1] = z([0, 0, 0.22, 0]); P.hd[2] = z([0, 0, 0.2, 0, 0, 0, -0.2, 0]); P.yaw = z([0, 0, 0.5, 0.5, 0, 0, -0.5, -0.5]) * A.m; P.tl[0] = z([0.4, -0.4]); P.sp[2] = z([0, 0.14, 0, -0.14]);
    const a = [[0, 0.1, -1.4, 0], [-0.75, 0.1, -0.02, 0], [0, 1.2, -1.45, 0], [0, 0.1, -1.4, 0], [0.7, 0.1, -1.45, 0], [-0.75, 0.6, -0.02, 0.8], [0, 1.2, 0, 0], [0, 0.1, -1.4, 0]], b = [a[4], a[0], a[2], a[6], a[1], a[3], a[2], a[0]], p = keys(t, a, e), q = keys(t, b, e); L(P, 0, ...p); L(P, 1, ...q);
    P.dy = z([0, -0.045]) * k; const u = t - i, buzz = u < e ? sin(u * 190) * 0.004 : 0; P.x = buzz;
    if (m > 11.5) { const off = bump(m, 11.5, 13.2, 14.8, 15.05); P.off = off; P.pitch = mix(P.pitch, -0.62, off); P.dy = mix(P.dy, -0.1 * k, off); P.nk += 0.35 * off; P.hd[1] = mix(P.hd[1], 0.55, off); P.hd[0] *= 1 - off; P.eye = mix(1, 0.1, off); for (const j of [0, 1]) L(P, j, mix(P.leg[j][5], 0.55, off), mix(P.leg[j][6], 0.05, off), mix(P.leg[j][7], -0.1, off), 0.3 * off); if (m > 14.8 && m < 15.4) { P.x = sin(t * 170) * 0.006; P.hd[2] = sin(t * 130) * 0.1; } }
  },
  // «жорға» — конь-иноходец: шагают сразу обе лапы одной стороны, плечи пружинят
  karajorga(t, P, A) {
    const m = mod(t, 16), k = A.R.k, a = t * PI, s = sin(a), sh = sin(a * 2); P.wag = 0.6;
    if (m < 8) {
      quad(P, A); P.yaw = 0.62 * sin(t * PI / 8) * A.m; P.x = (A.duo ? 0.1 : 0.2) * sin(t * PI / 8); P.dy = 0.012 * hop(t) * k; P.roll = 0.1 * s; P.sp[2] = -0.2 * sh; P.sp[0] = -0.12; P.nk = -0.32; P.hd[1] = 0.42 + 0.16 * hop(t); P.tl[1] = A.dog ? 0.1 : 0.85; P.tl[0] = 0.25 * s;
      for (let i = 0; i < 4; i++) { const J = A.R.J[i >> 1][3], w = i % 2 ? -s : s, q = i % 2 ? -cos(a) : cos(a), up = max(0, w); F(P, i, J[0], up * (i < 2 ? 0.13 : 0.075) * k, J[2] + (0.065 * -q + (i < 2 ? 0.04 * up : 0)) * k, up * (i < 2 ? 1.0 : 0.3)); }
    } else {
      const f = hop(t), n = Math.floor(t) % 2; bip(P, A, { lean: 1.16, dy: -0.03 + 0.03 * f, wide: 1.25 }); P.lift = 0.018 * f; P.sp[2] = 0.24 * sh; P.sp[1] = 0.12 * s; P.roll = 0.05 * s; P.hd[1] = 0.2 * hop(t); P.hd[2] = 0.14 * s; P.tl[0] = 0.4 * s; P.tl[1] += 0.2;
      L(P, 0, -0.42 + 0.22 * sh, 0.08, -0.72 - 0.25 * sh, 0.75); L(P, 1, -0.42 - 0.22 * sh, 0.08, -0.72 + 0.25 * sh, 0.75); F(P, 2 + n, 0.09 * k, 0.07 * f * k, 0.1 * k, -0.2 * f);
      if (m > 13) P.yaw = TAU * ss((m - 13) / 2.8) * A.m; else P.yaw = 0.35 * sin(t * PI / 4) * A.m;
    }
  },
  // бёдра в одну сторону, лапы в другую, вниз и вверх; припев — «виляй хвостом» на четырёх
  twist(t, P, A) {
    const m = mod(t, 16), s = sw(t), k = A.R.k;
    if (m < 11) {
      const low = 0.5 - 0.5 * cos(m / 11 * TAU); bip(P, A, { lean: 1.2 - 0.1 * low, dy: -0.01 - 0.1 * low, wide: 1.1 }); P.tw = 0.5 * s; P.sp[1] = -0.75 * s; P.hd[0] = 0.3 * s; P.hd[2] = 0.12 * s; P.x = 0.03 * s; P.wag = 2; P.tl[0] = -0.7 * s;
      L(P, 0, -0.15 + 0.45 * s, 0.15, -0.95, 0.3); L(P, 1, -0.15 - 0.45 * s, 0.15, -0.95, 0.3); F(P, 2, 0.085 * k, 0, 0.05 * k, 0.35 * max(0, s)); F(P, 3, 0.085 * k, 0, 0.05 * k, 0.35 * max(0, -s));
      if (m > 6 && m < 8) { const q = sin((m - 6) / 2 * PI); F(P, A.m > 0 ? 3 : 2, 0.13 * k, 0.12 * q * k, 0.12 * k, -0.4 * q); P.roll = 0.1 * q * A.m; }
    } else {
      quad(P, A); const q = bump(m, 11, 11.7, 15.3, 16), y = keys(t * 2, [1, -1], 0.6); P.yaw = (PI - 0.55) * q * A.m; P.pitch = 0.32 * q; P.dy = 0.02 * k; P.roll = 0.14 * y; P.sp[0] = 0.12; P.hd[0] = 0.75 * A.m * q; P.hd[1] = -0.35; P.nk = -0.25; P.tw = 0.2 * y; P.tl[0] = 0.9 * y; P.tl[1] = 0.5; P.wag = 3;
      const J = A.R.J[0][3]; F(P, 0, J[0] + 0.03, 0, J[2] + 0.07 * k); F(P, 1, J[0] + 0.03, 0, J[2] + 0.07 * k);
    }
  },
};
// name, что за настроение, bpm, мелодия из music.js, доли в такте, что в воздухе, концовка
export const DANCES = [
  { id: 'breakdance', name: 'Брейк‑данс', mood: 'Дерзко и быстро', color: '#f97316', c2: '#22d3ee', bpm: 108, bar: 4, len: 64, fx: ['star', 'square'], end: 'win', trail: 1, icon: 'M12 2.5l2.5 5.6 6 .7-4.4 4.1 1.2 6-5.3-3-5.3 3 1.2-6L3.5 8.8l6-.7z' },
  { id: 'waltz', name: 'Вальс', mood: 'Нежно и плавно', color: '#c4b5fd', c2: '#ffd9a0', bpm: 92, bar: 3, len: 48, fx: ['petal'], end: 'bow', trail: 2, soft: 1, icon: 'M12 13c-3-1-5-3-5-6 2 0 4 .6 5 2.400C13 7.600 15 7 17 7c0 3-2 5-5 6zm0 0c-4-.6-7 .8-8 4 3 .8 6 .2 8-2 2 2.200 5 2.800 8 2-1-3.200-4-4.600-8-4zm0 0v8' },
  { id: 'disco', name: 'Диско', mood: 'Ярко, как под шаром', color: '#f472b6', c2: '#a78bfa', bpm: 116, bar: 4, len: 48, fx: ['sparkle'], end: 'win', icon: 'M12 3v3m0 0a7 7 0 1 0 .01 0zM5.500 11h13M5.500 15h13M12 6c-3 4-3 10 0 14 3-4 3-10 0-14' },
  { id: 'moonwalk', name: 'Лунная походка', mood: 'Скользко и загадочно', color: '#7dd3fc', c2: '#6366f1', bpm: 104, bar: 4, len: 48, fx: ['circle'], end: 'win', icon: 'M19 14.500A8 8 0 0 1 9.500 5a7.600 7.600 0 1 0 9.500 9.500z' },
  { id: 'tango', name: 'Танго', mood: 'Страстно и серьёзно', color: '#ef4444', c2: '#7f1d1d', bpm: 112, bar: 4, len: 48, fx: ['petal'], end: 'bow', icon: 'M12 20s-7-4.500-7-9.500A3.800 3.800 0 0 1 12 8a3.800 3.800 0 0 1 7 2.500c0 5-7 9.500-7 9.500z' },
  { id: 'robot', name: 'Робот', mood: 'Щёлк. Щёлк. Бип', color: '#22d3ee', c2: '#0ea5e9', bpm: 104, bar: 4, len: 48, fx: ['square'], end: 'party', stiff: 1, icon: 'M6 9h12v9H6zM12 9V5m-2 0h4M9.500 12.500h.01M14.500 12.500h.01M9.500 15.500h5M4 12v3m16-3v3' },
  { id: 'karajorga', name: 'Қара жорға', mood: 'Гордо, как степной конь', color: '#2dd4bf', c2: '#fbbf24', bpm: 112, bar: 4, len: 48, fx: ['sparkle', 'star'], end: 'bow', trail: 3, icon: 'M7 20c0-4 1-6 3-7l-3 1.500L5 12l5-7 1-2 2 2c4 1 6 5 6 10v5' },
  { id: 'twist', name: 'Твист', mood: 'Весело, хвост отдельно', color: '#facc15', c2: '#fb7185', bpm: 144, bar: 4, len: 64, fx: ['note', 'heart'], end: 'party', icon: 'M4 8c4-4 6 4 10 0s4 0 6 0M4 13c4-4 6 4 10 0s4 0 6 0M4 18c4-4 6 4 10 0s4 0 6 0' },
];
export function danceMove(id, t, P, A) { P.abs = 0; P.off = 0; D[id](t, P, A); }

// ---------------- пока танцует другой ----------------
export function watchMove(t, P, A) {
  const b = hop(t), m = mod(t, 16); quad(P, A); P.abs = 0; P.off = 0; P.yaw = A.side * 0.62; P.hd[0] = A.side * 0.3; P.hd[1] = 0.12 * b; P.dy = -0.01 * b; P.wag = 1.6; P.tl[0] = 0.2 * sw(t);
  if (m > 8 && m < 14) { bip(P, A, { lean: 1.1, dy: -0.04 }); P.yaw = A.side * 0.5; const c = keys(t * 2, [0.45, -0.2], 0.6); L(P, 0, -0.35, c, -0.5, 0.3); L(P, 1, -0.35, c, -0.5, 0.3); P.hd[0] = A.side * 0.35; P.hd[1] = 0.1 * b; }
}

// ---------------- концовки: k идёт от 0 до 1 ----------------
const E = {
  bow(k, P, A) { // поклон: лапа на груди, другая в сторону
    const d = bump(k, 0.12, 0.34, 0.62, 0.82); bip(P, A, { lean: 1.24, dy: 0, wide: 1 }); P.pitch += 0.72 * d; P.sp[0] += 0.22 * d; P.flat = 1 - 0.75 * d; P.hd[1] = 0.12 * d; P.wag = 1.5; P.eye = 1 - 0.7 * d; P.tl[1] += -0.5 * d;
    L(P, 0, mix(0.05, 0.2, d), mix(0.05, -0.5, d), -1.1, 0.3); L(P, 1, mix(0.05, 0.35, d), mix(0.05, 1.05, d), mix(-0.9, -0.1, d), 0); F(P, 3, 0.09 * A.R.k, 0, (0.05 - 0.1 * d) * A.R.k, 0.3 * d);
  },
  win(k, P, A) { // обе лапы вверх
    const u = span(k, 0.05, 0.18), s = sin(k * 34); bip(P, A, { lean: 1.3, dy: 0.02, wide: 1.55 }); P.yaw = 0.25 * A.m; P.hd[0] = -0.2 * A.m; P.hd[1] = -0.12; P.hd[2] = 0.14 * A.m; P.wag = 3; P.lift = (k < 0.6 ? 0.05 * abs(sin(k * 24)) : 0) * u;
    L(P, 0, -1.4 * u, 0.5 + 0.06 * s, -0.12, 0); L(P, 1, k > 0.55 ? 0.7 : -1.4 * u, k > 0.55 ? 0.7 : 0.5 - 0.06 * s, k > 0.55 ? -1.35 : -0.12, 0);
  },
  party(k, P, A) { // прыжки и оборот от радости
    const j = abs(sin(k * TAU * 2)); quad(P, A); P.wag = 4;
    if (k < 0.62) { P.yaw = TAU * span(k, 0.1, 0.55) * A.m; P.lift = 0.16 * j; P.pitch = -0.28 * cos(k * TAU * 4); P.sq = 0.05 * (j - 0.5); P.hd[1] = -0.2; P.tl[1] = 0.4; for (let i = 0; i < 4; i++) { const l = P.leg[i]; l[2] = 0.16 * j; l[3] *= 1 + 0.35 * j; } } else { E.win(0.2 + (k - 0.62) * 0.8, P, A); P.yaw = TAU * A.m; }
  },
  five(k, P, A) { // «Дай лапу!», а потом общий поклон
    if (k > 0.52) { E.bow((k - 0.52) / 0.48, P, A); return; }
    const u = bump(k, 0.06, 0.2, 0.36, 0.48), i = A.side > 0 ? 1 : 0, y = 1.35 * u, K = A.K || 1, dx = A.lead ? 0.52 : 0.38, dz = 0.14; bip(P, A, { lean: 1.24, dy: 0.01 }); P.yaw = A.side * y; P.hd[0] = A.side * 0.3 * u; P.hd[1] = A.dog ? 0.1 * u : -0.22 * u; P.wag = 3; P.x = -A.side * 0.03 * u;
    L(P, 1 - i, 0.75, 0.12, -0.55, 0.3); L(P, i, 0.05, 0.1, -0.9, 0.7); F(P, i, (dz * sin(y) - dx * cos(y)) / K, (0.9 + 0.03 * abs(sin(k * 40))) / K, (dx * sin(y) + dz * cos(y)) / K, -2.5); P.leg[i][0] = u; // лапы встречаются посередине
  },
};
export function endMove(id, k, P, A) { P.abs = 0; P.off = 0; E[id](k, P, A); }

// ---------------- реакции: who — кто начинает, k от 0 до 1, w — плавно поверх танца ----------------
// a — что делает зачинщик, b — что делает второй; say — слова, snd — звук
const face = (P, i, w) => { const l = P.leg[i]; l[0] *= 1 - w; l[5] = mix(l[5], -0.95, w); l[6] = mix(l[6], -0.42, w); l[7] = mix(l[7], -1.05, w); l[8] = mix(l[8], 0.3, w); };
export const REACT = {
  slip: { who: 'any', solo: 1, dur: 2.6, say: ['Ой, очки!', 'Так‑то лучше'], a: (k, P, w) => { P.slip = bump(k, 0.08, 0.3, 0.56, 0.68); P.hd[1] += 0.3 * bump(k, 0.1, 0.3, 0.5, 0.62) - 0.28 * bump(k, 0.6, 0.68, 0.74, 0.9); }, specs: 1 },
  sneeze: { who: 'dog', dur: 2.4, say: ['Ап‑чхи!', 'Будь здоров!'], snd: 'sneeze', at: 0.42, a: (k, P, w) => { P.hd[1] += -0.4 * bump(k, 0.1, 0.36, 0.38, 0.44) + 0.6 * bump(k, 0.4, 0.46, 0.5, 0.7); P.eye *= 1 - bump(k, 0.15, 0.3, 0.6, 0.75) * 0.9; P.lift += 0.05 * bump(k, 0.4, 0.45, 0.46, 0.56); }, b: (k, P, w, A) => { P.hd[0] += A.side * 0.45 * bump(k, 0.44, 0.52, 0.8, 0.95); P.x -= A.side * 0.05 * bump(k, 0.42, 0.48, 0.7, 0.95); } },
  wow: { who: 'dog', dur: 2.2, say: ['Гав! Вот это да!', 'Ой! Напугал…'], snd: 'bark', at: 0.2, a: (k, P) => { P.hd[1] -= 0.25 * bump(k, 0.15, 0.22, 0.5, 0.6); P.wag = 4; }, b: (k, P, w, A) => { P.lift += 0.2 * sin(PI * min(1, max(0, (k - 0.22) / 0.2))); P.slip = bump(k, 0.36, 0.44, 0.7, 0.85); P.hd[0] += A.side * 0.5 * bump(k, 0.4, 0.5, 0.8, 0.95); P.x -= A.side * 0.06 * bump(k, 0.22, 0.4, 0.75, 1); } },
  shame: { who: 'dog', dur: 3, say: ['Мой хвост! Поймаю!', 'Ох…'], at: 0.05, a: (k, P, w, A) => { P.yaw += TAU * 2 * ss(k / 0.85) * A.m; P.hd[0] += 0.5 * A.m * w; P.wag = 5; }, b: (k, P, w, A) => { face(P, A.side > 0 ? 1 : 0, bump(k, 0.3, 0.42, 0.78, 0.92)); P.hd[1] += 0.25 * bump(k, 0.3, 0.42, 0.78, 0.92); } },
  tail: { who: 'cat', dur: 2.6, say: ['Мур…', 'Эй! Щекотно!'], snd: 'meow', at: 0.12, a: (k, P, w, A) => { P.tl[0] += 1.1 * A.side * sin(k * TAU * 2) * w; P.hd[0] -= A.side * 0.2 * w; P.eye *= 1 - 0.55 * w; }, b: (k, P, w, A) => { P.hd[2] += 0.22 * sin(k * 40) * bump(k, 0.3, 0.38, 0.6, 0.75); P.hd[0] += A.side * 0.4 * bump(k, 0.3, 0.4, 0.8, 0.95); } },
  cool: { who: 'cat', solo: 1, dur: 2.4, say: ['Мяу. Учитесь', 'Вот это класс!'], snd: 'meow', at: 0.15, a: (k, P, w, A) => { P.slip = 0.9 * bump(k, 0.12, 0.25, 0.6, 0.75); P.hd[2] += 0.24 * w * A.m; P.eye = mix(P.eye, 0.55, w); }, b: (k, P) => { P.lift += 0.06 * abs(sin(k * 20)) * bump(k, 0.3, 0.4, 0.8, 0.95); P.wag = 5; } },
  joy: { who: 'dog', solo: 1, dur: 2, say: ['Гав! Обожаю этот танец!', ''], snd: 'bark', at: 0.15, a: (k, P, w) => { P.hd[1] -= 0.22 * w; P.wag = 5; P.lift += 0.05 * abs(sin(k * 18)) * w; } },
  toe: { who: 'dog', pair: 1, dur: 2.6, say: ['Прости!', 'Ай, моя лапа!'], at: 0.18, a: (k, P, w) => { P.eye = 1; P.hd[1] += 0.35 * bump(k, 0.35, 0.5, 0.8, 0.95); P.hd[2] += 0.2 * w; }, b: (k, P) => { P.lift += 0.09 * sin(PI * min(1, max(0, (k - 0.16) / 0.16))); P.slip = 0.9 * bump(k, 0.3, 0.4, 0.75, 0.9); P.eye = 1; P.hd[1] += 0.1; } },
};
export const reactW = (k) => bump(k, 0, 0.12, 0.86, 1);
