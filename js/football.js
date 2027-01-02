// =============================================================
//  football.js — мяч и движения футболистов: жонглирование,
//  «рулетка», переступы, рывок, штрафной, удар головой, вратарь.
//  Каждое движение — функция времени: где стопы, кисти и мяч.
// =============================================================
import * as THREE from 'three';
import { heroPose } from './regalia.js';

const R = 0.11, TAU = Math.PI * 2;
const ease = (a, b, x) => THREE.MathUtils.smoothstep(x, a, b);

// классический мяч: 12 чёрных пятиугольников и швы между 20 белыми шестиугольниками
function ballTexture() {
  const f = (1 + Math.sqrt(5)) / 2, black = [], white = [], n = (x, y, z) => { const l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; };
  for (const a of [-1, 1]) for (const b of [-f, f]) black.push(n(0, a, b), n(a, b, 0), n(b, 0, a));
  for (const a of [-1, 1]) for (const b of [-1, 1]) { for (const c of [-1, 1]) white.push(n(a, b, c)); white.push(n(0, a / f, b * f), n(a / f, b * f, 0), n(a * f, 0, b / f)); }
  const W = 512, H = 256, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const x = cv.getContext('2d'), im = x.createImageData(W, H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const t = (j + 0.5) / H * Math.PI, p = (i + 0.5) / W * TAU, d = [-Math.cos(p) * Math.sin(t), Math.cos(t), Math.sin(p) * Math.sin(t)];
    let m = 0, m2 = 0, bk = false;
    const see = (c, k, dark) => { const q = (c[0] * d[0] + c[1] * d[1] + c[2] * d[2]) * k; if (q > m) { m2 = m; m = q; bk = dark; } else if (q > m2) m2 = q; };
    for (const c of black) see(c, 1, true); for (const c of white) see(c, 1.0178, false);
    const v = bk ? 22 : m - m2 < 0.012 ? 120 : 244, o = (j * W + i) * 4;
    im.data[o] = im.data[o + 1] = im.data[o + 2] = v; im.data[o + 3] = 255;
  }
  x.putImageData(im, 0, 0);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  return tex;
}

export function makeBall() {
  const m = new THREE.Mesh(new THREE.SphereGeometry(R, 48, 32), new THREE.MeshStandardMaterial({ map: ballTexture(), roughness: 0.42, envMapIntensity: 0.6 }));
  m.name = 'ball'; m.castShadow = true; m.visible = false;
  const was = new THREE.Vector3(), d = new THREE.Vector3(), ax = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion();
  return {
    mesh: m,
    // мяч катится и крутится сам: поворот берётся из пройденного пути
    place(b) {
      d.set(b.x, b.y, b.z).sub(was); was.set(b.x, b.y, b.z); m.position.copy(was); m.scale.setScalar(Math.max(0.001, b.s)); m.visible = b.s > 0.01;
      const l = d.length(); if (l > 1e-5 && l < 0.6) { ax.crossVectors(up, d); if (ax.lengthSq() < 1e-9) ax.set(1, 0, 0); m.quaternion.premultiply(q.setFromAxisAngle(ax.normalize(), l / R * 0.7)); }
    },
  };
}

// t — секунды с начала движения; P — поза для pose.js; B — мяч {x, y, z, s}
// R — правая сторона (x < 0), L — левая (x > 0)
export function footPose(kind, t, P, B) {
  heroPose('calm', t, P);
  P.R.knee = P.L.knee = P.R.fpitch = P.L.fpitch = 0;
  Object.assign(B, { x: 0.02, y: R, z: 0.34, s: 1 });
  const arms = (out, y, z) => { for (const S of [P.R, P.L]) { S.hand = [out, y, z]; S.pole = [0.5, 0, -1]; } };
  const hop = (h) => { P.off[1] += h; P.R.foot[1] += h; P.L.foot[1] += h; };
  const loop = (T) => t % T;
  if (kind.startsWith('juggle')) { // чеканка: одна нога или обе по очереди
    const T = 0.9, k = Math.floor(t / T), p = t / T - k, both = kind === 'juggle', side = (n) => (both ? (n % 2 ? 1 : -1) : kind === 'juggleL' ? 1 : -1);
    const a = side(k), b = side(k + 1);
    B.x = 0.12 * (a + (b - a) * p); B.y = 0.47 + 4 * 0.4 * p * (1 - p); B.z = 0.42;
    for (const [s, S] of [[-1, P.R], [1, P.L]]) {
      let w = 0; if (a === s) w += Math.exp(-((p / 0.22) ** 2)); if (b === s) w += Math.exp(-(((1 - p) / 0.22) ** 2));
      S.foot = [0.11, 0.26 * w, 0.02 + 0.24 * w]; S.fyaw = 0.2 * (1 - w); S.fpitch = -0.1 * w;
      P.off[0] -= s * 0.04 * w;
    }
    arms(0.42, 1.08, 0.06); P.waist[1] += 0.06; P.neck[1] += 0.2;
  } else if (kind === 'roulette') {
    const q = loop(6.4), w = ease(3.6, 5.2, q), on = 1 - ease(3.3, 3.7, q) + ease(5.3, 5.8, q), a = w * TAU, roll = 0.05 * Math.sin(q * 2.6) * on;
    P.stage = [0, 0, a]; const mid = Math.sin(w * Math.PI);
    P.R.foot = [0.11, 0.2 * on + 0.06 * mid, 0.2 * on + roll]; P.R.fpitch = -0.12 * on; P.L.foot = [0.12, 0.05 * Math.max(0, Math.sin(w * TAU)), 0];
    const z = 0.28 + roll, x = -0.1; B.x = x * Math.cos(a) + z * Math.sin(a); B.z = z * Math.cos(a) - x * Math.sin(a);
    arms(0.38 + 0.1 * mid, 1.05, 0.08); P.neck[1] += 0.12 * on;
  } else if (kind === 'stepover') {
    const T = 0.95, k = Math.floor(t / T), p = ease(0.05, 0.85, t / T - k), S = k % 2 ? P.L : P.R, s = k % 2 ? 1 : -1, h = Math.sin(p * Math.PI);
    B.x = 0.015 * Math.sin(t * 2); B.z = 0.36;
    S.foot = [0.11 - 0.1 * Math.sin(p * TAU) * (p < 0.5 ? 1 : 1.4), 0.25 * h, 0.02 + 0.3 * h]; S.fyaw = 0.2;
    P.off[0] = -s * 0.05 * h; P.off[1] = -0.05; P.root[1] = 0.05; P.waist[0] = s * 0.22 * h; arms(0.4, 1.06, 0.12); P.neck[1] += 0.1;
  } else if (kind === 'dribble') {
    const w = t * 7.5, c = Math.sin(w), l = Math.max(0, c), r = Math.max(0, -c);
    P.L.foot = [0.09, 0.09 * l, 0.02 + 0.13 * l]; P.R.foot = [0.11, 0.09 * r, -0.03 + 0.06 * r]; P.L.fpitch = 0.25 * l; P.R.fpitch = 0.3 * r;
    B.x = 0.07 + 0.07 * Math.sin(w * 0.5); B.z = 0.42 + 0.07 * Math.sin(w + 0.9);
    P.off = [0.03 * Math.sin(w * 0.5), -0.06 + 0.012 * Math.cos(w * 2), 0]; P.root[1] = 0.1; P.waist = [0.12 * c, 0.1, 0.05 * Math.sin(w * 0.5)]; P.neck[1] += 0.02;
    arms(0.36, 1.06, 0.1); P.L.hand[2] -= 0.12 * l; P.R.hand[2] -= 0.12 * r;
  } else if (kind === 'run') {
    const w = t * 9.5;
    for (const [S, f] of [[P.R, w], [P.L, w + Math.PI]]) {
      const c = Math.cos(f), up = Math.max(0, -Math.sin(f));
      S.foot = [0.085, 0.02 + 0.36 * up + 0.07 * Math.max(0, -c), 0.3 * c - 0.02]; S.fyaw = 0.05; S.fpitch = 0.55 * Math.max(0, -c);
      S.hand = [0.2, 1.13 - 0.1 * c, 0.1 - 0.24 * c]; S.pole = [0.3, 0, -1];
    }
    P.off = [0, -0.05 + 0.035 * Math.cos(w * 2), 0]; P.root = [0.1 * Math.cos(w), 0.14, 0]; P.waist = [-0.22 * Math.cos(w), 0.08, 0]; P.neck = [0.08 * Math.cos(w), -0.12, 0];
    B.x = 0.03; B.z = 0.78 + 0.13 * Math.sin(w * 0.5);
  } else if (kind.startsWith('strike')) { // штрафной: ждёт, замах, удар, мяч улетает по дуге
    const s = kind === 'strikeL' ? 1 : -1, S = s > 0 ? P.L : P.R, O = s > 0 ? P.R : P.L, q = loop(5.4);
    const back = ease(1.9, 2.4, q) * (1 - ease(2.4, 2.62, q)), hit = ease(2.42, 2.66, q) * (1 - ease(2.9, 3.5, q)), act = Math.max(back, hit);
    const wide = (1 - ease(1.5, 2, q)) + ease(3.6, 4.2, q);
    S.foot = [0.11 + 0.07 * wide, 0.34 * back + 0.3 * hit, 0.02 - 0.42 * back + 0.52 * hit]; S.fpitch = 0.9 * back + 0.35 * hit; S.fyaw = 0.2;
    O.foot = [0.1 + 0.08 * wide, 0, 0.1 * act]; P.root = [s * 0.25 * (hit - back), 0.08 * back - 0.1 * hit, 0]; P.waist[0] += -s * 0.3 * (hit - back);
    arms(0.33 + 0.1 * act, 0.93 + 0.18 * act, 0.02); O.hand[2] += 0.25 * hit - 0.1 * back; P.neck[1] += 0.12 * (1 - hit);
    const f = q - 2.62, x0 = s * 0.12; B.x = x0; B.z = 0.4;
    if (f > 0 && f < 1.9) { B.x = x0 - s * (0.4 * f - 2.6 * f * f) - 1.1 * f; B.y = R + 2.3 * f - 1.1 * f * f; B.z = 0.4 + 6 * f; B.s = f < 0.9 ? 1 : 0; } else if (f >= 1.9) B.s = ease(1.9, 2.3, f);
  } else if (kind === 'header') { // стойка, присед, прыжок, удар головой
    const q = loop(4.6), d = ease(1.9, 2.25, q) * (1 - ease(2.25, 2.42, q)), j = q > 2.35 && q < 3.05 ? (q - 2.35) / 0.7 : 0, h = 0.34 * 4 * j * (1 - j), air = j ? Math.sin(j * Math.PI) : 0, f = q - 2.7;
    for (const S of [P.R, P.L]) { S.foot = [0.19 - 0.08 * air, 0, 0.02 - 0.14 * air]; S.fyaw = 0.3; S.fpitch = 0.6 * air; }
    arms(0.34 + 0.1 * air, 0.93 + 0.2 * air - 0.05 * d, 0.02 - 0.2 * d + 0.1 * air); P.off[1] -= 0.04 + 0.17 * d; P.root[1] = 0.2 * d; hop(h);
    P.neck[1] = -0.25 * air * (1 - ease(-0.06, 0.04, f)) + 0.25 * ease(-0.06, 0.04, f) * air; P.waist[1] += -0.12 * air + 0.22 * ease(-0.06, 0.04, f) * air;
    const y = 2.17; B.s = ease(-1.1, -0.85, f) * (1 - ease(0.75, 0.9, f));
    if (f < 0) { B.x = -1.1 * f; B.y = y - 1.3 * f - 1.9 * f * f; B.z = 0.13 - 0.5 * f; } else { B.x = -1.3 * f; B.y = y - 0.6 * f - 2.2 * f * f; B.z = 0.13 + 4 * f; }
  } else if (kind === 'joy') { // прыжок и кулак вверх, мяч под мышкой
    const q = loop(2.6), d = ease(0.9, 1.15, q) * (1 - ease(1.15, 1.3, q)), j = q > 1.22 && q < 1.86 ? (q - 1.22) / 0.64 : 0, h = 0.28 * 4 * j * (1 - j), a = j ? Math.sin(j * Math.PI) : 0, arm = ease(1.1, 1.4, q) * (1 - ease(1.9, 2.4, q));
    P.off[1] -= 0.12 * d; P.R.foot = [0.11, 0, 0.02 - 0.1 * a]; P.L.foot = [0.12, 0.1 * a, 0.02 - 0.2 * a]; P.R.fpitch = P.L.fpitch = 0.5 * a; hop(h);
    P.R.hand = [0.27 - 0.06 * arm, 0.92 + 0.98 * arm, 0.06 + 0.12 * arm]; P.R.pole = [1, 0, -0.5 + arm]; P.neck[1] -= 0.12 * arm;
    P.L.hand = [0.34, 1.02, 0.1]; P.L.pole = [1, 0, -0.5]; Object.assign(B, { x: 0.3, y: 1.13 + P.off[1], z: 0.06 });
  } else if (kind === 'keeper') { // ловит и подбрасывает мяч
    const q = loop(3.4), f = (q - 1.6) / 0.85, up = f > 0 && f < 1 ? 4 * f * (1 - f) : 0, get = ease(1.35, 1.6, q) * (1 - ease(2.5, 2.8, q));
    for (const S of [P.R, P.L]) { S.foot = [0.17, 0, 0.02]; S.hand = [0.115 + 0.05 * up, 1.18 + 0.12 * get, 0.33]; S.pole = [1, -0.6, -0.3]; S.wrist = [0, -0.5, 0]; }
    P.off[1] -= 0.05; P.waist[1] += 0.05; P.neck[1] += 0.12 - 0.3 * up; B.x = 0; B.y = 1.2 + 0.1 * get + 0.55 * up; B.z = 0.4;
  } else { P.L.foot = [0.12, 0, 0.05]; B.x = 0.3; B.z = 0.2; }
}
