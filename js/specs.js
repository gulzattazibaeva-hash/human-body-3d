// =============================================================
//  specs.js — тёмные очки Пульса и Снежинки. Оправа строится по
//  контуру и огибает мордочку, дужки идут вдоль головы к ушам.
//  Очки двигает тот же шейдер, что и голову, поэтому они не отстают
//  и не слетают ни в прыжке, ни во вращении на спине.
// =============================================================
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { V } from './geometry.js';

const PI = Math.PI, TAU = PI * 2;
export const SHAPES = [['none', 'Без очков'], ['classic', 'Классика'], ['round', 'Круглые'], ['heart', 'Сердечки'], ['star', 'Звёзды'], ['visor', 'Кибер‑визор'], ['pixel', 'Пиксельные']];
// f — оправа, l — стекло у края и в середине; metal — блеск металла; glow — светится сама
export const COLORS = [
  { id: 'dark', name: 'Тёмные', dot: '#1a1d23', f: '#14161b', l: ['#0a0c10', '#1b222c'] },
  { id: 'red', name: 'Красные', dot: '#ef3340', f: '#e32636', l: ['#22080c', '#5a1820'] },
  { id: 'lime', name: 'Неоновые', dot: '#b8ff3c', f: '#a9f52a', l: ['#0c2410', '#1f5a2a'], glow: 0.35 },
  { id: 'pink', name: 'Розовые', dot: '#ff6fb5', f: '#ff66ae', l: ['#4a1038', '#a83680'] },
  { id: 'gold', name: 'Золотые', dot: '#e8b84a', f: '#e6b13c', l: ['#3c1f08', '#8a5418'], metal: 0.85 },
  { id: 'ice', name: 'Ледяные', dot: '#8fd8ff', f: '#e8f6ff', l: ['#1b6fb0', '#8fdcff'], metal: 0.2 },
  { id: 'rainbow', name: 'Радужные', dot: 'linear-gradient(90deg,#ff4d6d,#ffd166,#4ade80,#4fc3f7,#c084fc)', f: 'rainbow', l: ['#3b1466', '#e0567a'] },
];
export const DEFAULT = { dog: { shape: 'classic', color: 'dark' }, cat: { shape: 'heart', color: 'pink' }, tommy: { shape: 'none', color: 'dark' } };

// ---------------- контуры стёкол: точки вокруг середины, u — наружу ----------------
const round = (n, f) => Array.from({ length: n }, (_, i) => f(i / n * TAU));
const pow = (x, p) => Math.sign(x) * Math.abs(x) ** p;
const OUT = {
  classic: round(44, (a) => { const u = pow(Math.cos(a), 0.62), v = pow(Math.sin(a), 0.7); return [u * (1 + 0.09 * v) + 0.02, v * (v > 0 ? 0.92 + 0.12 * u : 1.02 - 0.12 * Math.abs(u))]; }),
  round: round(40, (a) => [Math.cos(a) * 0.92, Math.sin(a) * 1.12]),
  heart: round(48, (a) => { const t = a, x = 16 * Math.sin(t) ** 3, y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t); return [-x / 16 * 1.04, (y + 1.5) / 13.5 * 1.18]; }),
  star: Array.from({ length: 50 }, (_, i) => { const k = i / 5, n = Math.floor(k), q = k - n, r = (m) => (m % 2 ? 0.66 : 1.36), a = (m) => PI / 2 + m * PI / 5, x = Math.cos(a(n)) * r(n) * (1 - q) + Math.cos(a(n + 1)) * r(n + 1) * q, y = Math.sin(a(n)) * r(n) * (1 - q) + Math.sin(a(n + 1)) * r(n + 1) * q; return [x * 0.9, y * 1.08 + 0.04]; }),
};
const PIX = [[-1, 0.8], [1.12, 0.8], [1.12, 0.05], [0.84, 0.05], [0.84, -0.4], [0.56, -0.4], [0.56, -0.85], [-0.56, -0.85], [-0.56, -0.4], [-0.84, -0.4], [-0.84, 0.05], [-1, 0.05]];

// маленький рисунок формы для кнопки
export function shapeIcon(kind) {
  const L = OUT[kind] || PIX, dot = (s) => 'M' + L.map(([u, v]) => `${(24 + s * (8.6 + u * 6.6)).toFixed(1)} ${(11 - v * 6).toFixed(1)}`).join('L') + 'Z';
  const d = kind === 'none' ? 'M12 4L36 18M36 4L12 18' : kind === 'visor' ? 'M5 5Q24 2 43 5L41 13Q34 18 28 15Q24 11 20 15Q14 18 7 13Z' : dot(1) + dot(-1) + (kind === 'pixel' ? '' : 'M21 8.5L27 8.5');
  return `<svg viewBox="0 0 48 22" aria-hidden="true"><path class="${kind === 'none' ? 'no' : ''}" d="${d}"/></svg>`;
}

// замкнутая трубочка по контуру; r — в плоскости лица, d — в глубину
function hoop(pts, r, d, sharp = false) {
  const n = pts.length, P = [], I = [], m = 8, t = V(0, 0, 0), b = V(0, 0, 0), o = V(0, 0, 1);
  for (let i = 0; i < n; i++) {
    const a = pts[(i + n - 1) % n], q = pts[i], c = pts[(i + 1) % n]; t.subVectors(c, a).normalize(); b.crossVectors(o, t).normalize();
    let k = 1; if (sharp) { const e = V(0, 0, 0).subVectors(c, q).normalize(); k = 1 / Math.max(0.5, Math.abs(e.dot(t))); }
    for (let j = 0; j < m; j++) { const f = (j + 0.5) / m * TAU; P.push(q.x + b.x * Math.cos(f) * r * k, q.y + b.y * Math.cos(f) * r * k, q.z + b.z * Math.cos(f) * r + Math.sin(f) * d); const u = i * m + j, w = i * m + (j + 1) % m, u2 = ((i + 1) % n) * m + j, w2 = ((i + 1) % n) * m + (j + 1) % m; I.push(u, w, u2, w, w2, u2); }
  }
  return shape(P, I);
}
function shape(P, I) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setIndex(I); g.computeVertexNormals(); return g; }
// открытая трубочка: дужка и переносица
function rod(pts, r, d = r) {
  const c = new THREE.CatmullRomCurve3(pts), n = Math.max(6, pts.length * 5), m = 8, P = [], I = [], up = V(0, 1, 0), b = V(0, 0, 0), q = V(0, 0, 0);
  for (let i = 0; i <= n; i++) {
    const p = c.getPointAt(i / n), t = c.getTangentAt(i / n); b.crossVectors(up, t).normalize(); q.crossVectors(t, b);
    const e = i === 0 || i === n ? 0.55 : 1; for (let j = 0; j < m; j++) { const f = j / m * TAU, x = Math.cos(f) * d * e, y = Math.sin(f) * r * e; P.push(p.x + b.x * x + q.x * y, p.y + b.y * x + q.y * y, p.z + b.z * x + q.z * y); }
    if (i) for (let j = 0; j < m; j++) { const u = (i - 1) * m + j, w = (i - 1) * m + (j + 1) % m; I.push(u, w, u + m, w, w + m, u + m); }
  }
  for (const [k, f] of [[0, 1], [n * m, 0]]) for (let j = 1; j < m - 1; j++) f ? I.push(k, k + j + 1, k + j) : I.push(k, k + j, k + j + 1);
  return shape(P, I);
}

// F — мерки мордочки: x, y — глаз, z — где стоит оправа, w — изгиб, a и b — полуширина и полувысота стекла, back — где кончается дужка
function build(kind, F, sdf) {
  const at = (x, y, dz = 0) => V(x, y, F.z - F.w * x * x + F.t * (F.y - y) + dz), frame = [], lens = [];
  const glass = (pts, cx, cy, dome) => { // стекло: кольца от края к середине, чуть выпуклое
    const n = pts.length, P = [], I = [], K = 5; for (let k = 0; k <= K; k++) for (const [x, y] of pts) { const q = 1 - k / K, X = cx + (x - cx) * q, Y = cy + (y - cy) * q, p = at(X, Y, dome * (1 - q * q) - 0.0004); P.push(p.x, p.y, p.z); }
    for (let k = 0; k < K; k++) for (let i = 0; i < n; i++) { const a = k * n + i, b = k * n + (i + 1) % n; I.push(a, b, a + n, b, b + n, a + n); } return shape(P, I);
  };
  let xo = F.x + F.a * 1.02, yo = F.y + F.b * 0.55; const r = F.r;
  if (kind === 'visor') {
    const pts = [], X = F.x + F.a * 1.12, n = 30, H = F.b * 0.98; for (let i = 0; i <= n; i++) { const x = X * (1 - 2 * i / n), e = Math.abs(x / X); pts.push([x, F.y + H * (0.86 - 0.3 * e ** 4)]); }
    for (let i = n; i >= 0; i--) { const x = X * (1 - 2 * i / n), e = Math.abs(x / X); pts.push([x, F.y - H * (0.78 - 0.5 * e ** 3) + H * 0.62 * Math.exp(-((x / (F.x * 0.42)) ** 2))]); }
    const P = [], I = [], m = n + 1, K = 6; for (let k = 0; k <= K; k++) for (let i = 0; i < m; i++) { const a = pts[i], b = pts[2 * m - 1 - i], q = k / K, p = at(a[0], a[1] + (b[1] - a[1]) * q, 0.0035 * Math.sin(q * PI)); P.push(p.x, p.y, p.z); }
    for (let k = 0; k < K; k++) for (let i = 0; i < n; i++) { const a = k * m + i; I.push(a, a + 1, a + m, a + 1, a + m + 1, a + m); } lens.push(shape(P, I));
    frame.push(hoop(pts.map(([x, y]) => at(x, y)), r * 0.85, r)); xo = X; yo = F.y + H * 0.3;
  } else if (kind === 'pixel') {
    for (const s of [1, -1]) { const pts = PIX.map(([u, v]) => [s * (F.x + u * F.a * 0.98), F.y + v * F.b * 1.02]), dense = []; pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; for (let k = 0; k < 4; k++) dense.push([p[0] + (q[0] - p[0]) * k / 4, p[1] + (q[1] - p[1]) * k / 4]); }); const L = s > 0 ? dense.reverse() : dense; lens.push(glass(L, s * F.x, F.y + F.b * 0.1, 0)); frame.push(hoop(L.map(([x, y]) => at(x, y)), r * 0.7, r * 0.8, true)); }
    frame.push(rod([at(F.x - F.a, F.y + F.b * 0.62), at(0, F.y + F.b * 0.62), at(-F.x + F.a, F.y + F.b * 0.62)], r * 1.7, r * 0.8)); xo = F.x + F.a * 1.1; yo = F.y + F.b * 0.5;
  } else {
    const k = { round: 1, heart: 1.12, star: 1.12 }[kind] || 1, cy = kind === 'heart' ? F.y - F.b * 0.05 : F.y;
    for (const s of [1, -1]) { let L = OUT[kind].map(([u, v]) => [s * (F.x + u * F.a * k), cy + v * F.b * k]); let area = 0; L.forEach((p, i) => { const q = L[(i + 1) % L.length]; area += p[0] * q[1] - q[0] * p[1]; }); if (area < 0) L = L.reverse(); lens.push(glass(L, s * F.x, cy, 0.0022)); frame.push(hoop(L.map(([x, y]) => at(x, y)), r, r * 1.15)); }
    const xi = F.x - F.a * k * (kind === 'star' ? 0.6 : 0.9), yb = F.y + F.b * (kind === 'round' ? 0.3 : kind === 'star' ? 0.42 : 0.42); frame.push(rod([at(xi, yb), at(xi * 0.4, yb + F.b * 0.16, 0.0012), at(-xi * 0.4, yb + F.b * 0.16, 0.0012), at(-xi, yb)], r * 0.95));
    if (kind === 'round') { xo = F.x + F.a * 0.93; yo = F.y + F.b * 0.2; } if (kind === 'star') { xo = F.x + F.a * 1.12; yo = F.y + F.b * 0.42; } if (kind === 'heart') xo = F.x + F.a * 1.05;
  }
  // дужка: прижата к голове на толщину шерсти
  const side = (y, z) => { let a = 0, b = 0.12; for (let i = 0; i < 18; i++) { const m = (a + b) / 2; if (sdf(m, y, z) < 0) a = m; else b = m; } return a; };
  const z0 = at(xo, yo).z, ye = F.y + F.b * 0.42;
  for (const s of [1, -1]) {
    const L = [at(s * xo, yo)]; for (let i = 1; i <= 5; i++) { const k = i / 5, z = z0 + (F.back - z0) * k, y = yo + (ye - yo) * Math.min(1, k * 2); L.push(V(s * Math.max(side(y, z) + F.gap, k < 0.35 ? xo * (1 - k * 0.1) : 0), y, z)); }
    frame.push(rod(L, r * 1.15, r * 0.75));
  }
  return [mergeGeometries(frame, false), mergeGeometries(lens, false)];
}

// цвет каждой точки: радуга идёт слева направо, стекло светлее к низу
const col = new THREE.Color(), c2 = new THREE.Color();
function tint(g, F, K, lens) {
  const p = g.attributes.position, a = new Float32Array(p.count * 3), W = (F.x + F.a) * 1.05;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), v = Math.max(0, Math.min(1, 0.5 - (y - F.y) / F.b * 0.5));
    if (lens) col.set(K.l[0]).lerp(c2.set(K.l[1]), v * v); else if (K.f === 'rainbow') col.setHSL(0.93 * (0.5 - x / W * 0.5 + 0.02), 0.92, 0.58); else col.set(K.f);
    a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
}

// надеть очки на зверя. pick — { shape, color }
export function makeSpecs(pet, S) {
  const F = S.face0, on = (m) => { m.defines = { ...m.defines, PET_SPEC: '' }; return m; };
  const fm = on(pet.mat('plain', { vertexColors: true, roughness: 0.28, envMapIntensity: 1.3 })), lm = on(pet.mat('plain', { vertexColors: true, roughness: 0.05, metalness: 0.35, envMapIntensity: 1.9, transparent: true, opacity: 0.93 }));
  const make = (m, o) => { const q = new THREE.Mesh(new THREE.BufferGeometry(), m); q.frustumCulled = false; q.userData.perf = q.userData.specs = true; q.renderOrder = o; q.raycast = () => {}; q.visible = false; pet.group.add(q); return q; };
  const frame = make(fm, 3), lens = make(lm, 4), done = {}; let now = { shape: 'none', color: 'dark' }, seen = true;
  const show = () => { frame.visible = lens.visible = seen && now.shape !== 'none'; };
  return {
    get now() { return now; }, frame, lens,
    show(v) { seen = v; show(); },
    set(pick) {
      now = { shape: SHAPES.some((q) => q[0] === pick.shape) ? pick.shape : 'classic', color: COLORS.some((q) => q.id === pick.color) ? pick.color : 'dark' };
      if (now.shape !== 'none') {
        const K = COLORS.find((q) => q.id === now.color), g = (done[now.shape] ||= build(now.shape, F, S.sdf)); tint(g[0], F, K, false); tint(g[1], F, K, true);
        frame.geometry = g[0]; lens.geometry = g[1]; fm.metalness = K.metal || 0.05; fm.roughness = K.metal > 0.5 ? 0.22 : 0.3; fm.emissive.set(K.glow ? K.f : '#000000'); fm.emissiveIntensity = K.glow || 0;
      }
      show();
    },
  };
}
