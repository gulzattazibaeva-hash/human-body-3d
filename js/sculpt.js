// =============================================================
//  sculpt.js — «лепка» цельного тела и одежды.
//  Тело задано как сплав мягко соединённых объёмов (функция расстояния
//  до поверхности), а сетка треугольников строится по ней методом
//  surface nets. Поэтому между шеей, плечами, руками и ногами нет швов.
//  Считается левая половина (x ≥ 0), правая — её отражение.
// =============================================================
import * as THREE from 'three';
import { interp, smoothstep } from './geometry.js';

export const smin = (a, b, k) => { const h = Math.max(0, k - Math.abs(a - b)) / k; return Math.min(a, b) - h * h * k * 0.25; };
export const smax = (a, b, k) => -smin(-a, -b, k);

export function ell(x, y, z, cx, cy, cz, rx, ry, rz) {
  const a = (x - cx) / rx, b = (y - cy) / ry, c = (z - cz) / rz;
  const k0 = Math.sqrt(a * a + b * b + c * c);
  if (k0 < 1e-4) return -Math.min(rx, ry, rz);
  const d = a / rx, e = b / ry, f = c / rz;
  return k0 * (k0 - 1) / Math.sqrt(d * d + e * e + f * f);
}
// цепочка точек [x, y, z, радиус]
export function chain(pts) {
  const n = pts.length - 1, S = [];
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
    S.push([a[0], a[1], a[2], dx, dy, dz, 1 / (dx * dx + dy * dy + dz * dz), a[3], b[3] - a[3]]);
  }
  return (x, y, z) => {
    let best = 1e9;
    for (let i = 0; i < n; i++) {
      const s = S[i], px = x - s[0], py = y - s[1], pz = z - s[2];
      let t = (px * s[3] + py * s[4] + pz * s[5]) * s[6];
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const qx = px - s[3] * t, qy = py - s[4] * t, qz = pz - s[5] * t;
      const d = Math.sqrt(qx * qx + qy * qy + qz * qz) - s[7] - s[8] * t;
      if (d < best) best = d;
    }
    return best;
  };
}
// рука и нога почти вертикальны: ось и радиус берём по высоте — поверхность гладкая, без изломов
function limb(pts, rf) {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), S = [];
  for (let i = 0; i <= 300; i++) { const p = c.getPointAt(i / 300); S.push([p.y, p.x, p.z, rf(i / 300)]); }
  S.sort((p, q) => p[0] - q[0]);
  const y0 = S[0][0], y1 = S[300][0], M = 400, X = new Float32Array(M + 2), Zz = new Float32Array(M + 2), R = new Float32Array(M + 2);
  for (let i = 0, j = 0; i <= M + 1; i++) {
    const y = y0 + (y1 - y0) * Math.min(1, i / M);
    while (j < 299 && S[j + 1][0] < y) j++;
    const t = Math.min(1, Math.max(0, (y - S[j][0]) / (S[j + 1][0] - S[j][0] || 1))), l = (k) => S[j][k] + (S[j + 1][k] - S[j][k]) * t;
    X[i] = l(1); Zz[i] = l(2); R[i] = l(3);
  }
  return (x, y, z) => {
    const q = Math.max(0, Math.min(M, (y - y0) / (y1 - y0) * M)), i = q | 0, t = q - i;
    const dx = x - X[i] - (X[i + 1] - X[i]) * t, dz = z - Zz[i] - (Zz[i + 1] - Zz[i]) * t, r = R[i] + (R[i + 1] - R[i]) * t, o = y < y0 ? y0 - y : y > y1 ? y - y1 : 0;
    return Math.sqrt(dx * dx + dz * dz + o * o) - r;
  };
}

// ---------------- сетка: surface nets на разреженной решётке ----------------
// box: [x0,y0,z0, x1,y1,z1]; cut — грани коробки, где поверхность обрывается ровно по плоскости
export function mesh(f, box, h, { cutX0 = false, cutY0 = false, cutY1 = false, stop = null, quick = false } = {}) {
  const nx = Math.round((box[3] - box[0]) / h), ny = Math.round((box[4] - box[1]) / h), nz = Math.round((box[5] - box[2]) / h);
  const X = nx + 1, Y = ny + 1, Z = nz + 1, F = new Float32Array(X * Y * Z).fill(NaN);
  const at = (i, j, k) => (k * Y + j) * X + i;
  const B = 6, b = 2, live = [];
  const val = (i, j, k) => { const q = at(i, j, k); let v = F[q]; if (v !== v) v = F[q] = f(box[0] + i * h, box[1] + j * h, box[2] + k * h); return v; };
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const c = B / 2, d = f(box[0] + (i + c) * h, box[1] + (j + c) * h, box[2] + (k + c) * h);
    if (Math.abs(d) < B * h * 1.9) live.push([i, j, k]);
  }
  // quick: внутри блока — кубики 2×2×2, далёкие от поверхности не считаем вовсе. Только для плавных форм человека:
  // у животных функция меняется резче, и так терялись бы точки поверхности
  const near = new Uint8Array(27).fill(1), sub = b * h * 1.9;
  const scan = (bi, bj, bk) => { for (let q = 0, k = 0; k < 3; k++) for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++, q++) near[q] = Math.abs(f(box[0] + (bi + i * b + 1) * h, box[1] + (bj + j * b + 1) * h, box[2] + (bk + k * b + 1) * h)) < sub ? 1 : 0; };
  const id = new Int32Array(nx * ny * nz).fill(-1), P = [], cells = [];
  const ci = (i, j, k) => (k * ny + j) * nx + i;
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], g = new Float64Array(8);
  for (const [bi, bj, bk] of live) { if (quick) scan(bi, bj, bk); for (let k = bk; k < Math.min(nz, bk + B); k++) for (let j = bj; j < Math.min(ny, bj + B); j++) for (let i = bi; i < Math.min(nx, bi + B); i++) {
    if (!near[((k - bk >> 1) * 3 + (j - bj >> 1)) * 3 + (i - bi >> 1)]) continue;
    if (stop && i >= stop[0] && j < stop[1]) continue; // дальше — другая сетка (кисть)
    let m = 0;
    for (let q = 0; q < 8; q++) { const v = g[q] = val(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2)); if (v < 0) m |= 1 << q; }
    if (!m || m === 255) continue;
    let x = 0, y = 0, z = 0, n = 0;
    for (const [a, b] of E) {
      if ((m >> a & 1) === (m >> b & 1)) continue;
      const t = g[a] / (g[a] - g[b]);
      x += (a & 1) + ((b & 1) - (a & 1)) * t; y += (a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t; z += (a >> 2) + ((b >> 2) - (a >> 2)) * t; n++;
    }
    id[ci(i, j, k)] = P.length / 3; cells.push([i, j, k]);
    P.push(box[0] + (i + x / n) * h, box[1] + (j + y / n) * h, box[2] + (k + z / n) * h);
  } }
  const idx = [], quad = (a, b, c, d, fl) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (fl) idx.push(a, b, c, a, c, d); else idx.push(a, c, b, a, d, c); };
  for (const [i, j, k] of cells) {
    const s = val(i, j, k) < 0, me = id[ci(i, j, k)];
    if (j && k && s !== (val(i + 1, j, k) < 0)) quad(me, id[ci(i, j - 1, k)], id[ci(i, j - 1, k - 1)], id[ci(i, j, k - 1)], s);
    if (i && k && s !== (val(i, j + 1, k) < 0)) quad(me, id[ci(i, j, k - 1)], id[ci(i - 1, j, k - 1)], id[ci(i - 1, j, k)], s);
    if (i && j && s !== (val(i, j, k + 1) < 0)) quad(me, id[ci(i - 1, j, k)], id[ci(i - 1, j - 1, k)], id[ci(i, j - 1, k)], s);
  }
  // точки — ровно на поверхность, нормали — из самой функции
  const N = new Float32Array(P.length), e = 0.0012;
  for (let q = 0; q < cells.length; q++) {
    const o = q * 3, [ii, jj] = cells[q];
    let x = P[o], y = P[o + 1], z = P[o + 2], a = 0, b = 0, c = 0;
    if (cutX0 && ii === 0) x = box[0];
    const edge = stop && ii >= stop[0] && jj === stop[1];
    if (edge) y = box[1] + jj * h;
    if (cutY0 && jj === 0) y = box[1];
    if (cutY1 && jj === ny - 1) y = box[4];
    { // четыре пробы по углам тетраэдра дают и высоту над поверхностью, и нормаль
      const p = f(x + e, y - e, z - e), q1 = f(x - e, y - e, z + e), q2 = f(x - e, y + e, z - e), q3 = f(x + e, y + e, z + e), flatY = edge || (cutY0 && jj === 0) || (cutY1 && jj === ny - 1);
      a = p - q1 - q2 + q3; b = -p - q1 + q2 + q3; c = -p + q1 - q2 + q3;
      if (cutX0 && ii === 0) a = 0;
      const l = Math.hypot(a, b, c) || 1; a /= l; b /= l; c /= l;
      const d = (p + q1 + q2 + q3) * e / l, st = Math.max(-h * 0.5, Math.min(h * 0.5, d));
      x -= a * st; if (!flatY) y -= b * st; z -= c * st;
    }
    P[o] = x; P[o + 1] = y; P[o + 2] = z; N[o] = a; N[o + 1] = b; N[o + 2] = c;
  }
  return { P, N, idx };
}

// половина → геометрия стороны s (s = 0 — обе половины вместе)
export function toGeo(m, s, faces = m.idx, extra = {}) {
  const used = new Map(), P = [], N = [], ex = Object.fromEntries(Object.keys(extra).map((k) => [k, []])), idx = [];
  const put = (sg) => {
    used.clear();
    const take = (v) => {
      let j = used.get(v);
      if (j === undefined) {
        j = P.length / 3; used.set(v, j);
        P.push(m.P[v * 3] * sg, m.P[v * 3 + 1], m.P[v * 3 + 2]); N.push(m.N[v * 3] * sg, m.N[v * 3 + 1], m.N[v * 3 + 2]);
        for (const k in ex) { const { a, n } = extra[k]; for (let q = 0; q < n; q++) ex[k].push(a[v * n + q]); }
      }
      return j;
    };
    for (let i = 0; i < faces.length; i += 3) {
      const a = take(faces[i]), b = take(faces[i + 1]), c = take(faces[i + 2]);
      if (sg > 0) idx.push(a, b, c); else idx.push(a, c, b);
    }
  };
  if (s >= 0) put(1);
  if (s <= 0) put(-1);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  for (const k in ex) g.setAttribute(k, new THREE.Float32BufferAttribute(ex[k], extra[k].n));
  g.setIndex(idx);
  return g;
}

// =============================================================
//  Форма тела. TW/TD/TZ — ширина, глубина и сдвиг туловища из body.js
// =============================================================
export function buildSculpt({ TW, TD, TZ, finger }) {
  const EXP = 2.41;
  const tab = (fn) => { const a = new Float32Array(1001); for (let i = 0; i <= 1000; i++) a[i] = fn(0.7 + i * 0.001); return (y) => { const q = Math.max(0, Math.min(999.999, (y - 0.7) * 1000)), i = q | 0; return a[i] + (a[i + 1] - a[i]) * (q - i); }; };
  // пояс ниже таза закруглён: дальше форму держат бёдра
  const hip = (y) => 1 - 0.075 * smoothstep(0.84, 0.9, y) * (1 - smoothstep(0.96, 1.04, y));
  const W = tab((y) => hip(y) * (y < 0.86 ? 0.163 * Math.sqrt(Math.max(0.02, 1 - ((0.86 - y) / 0.085) ** 2)) : TW(y)));
  const D = tab((y) => (y < 0.86 ? 0.1 * Math.sqrt(Math.max(0.05, 1 - ((0.86 - y) / 0.085) ** 2)) : TD(y))), ZC = tab(TZ);
  function torso(x, y, z) {
    const yy = Math.max(0.776, Math.min(1.62, y)), w = W(yy), d = D(yy);
    const ax = Math.abs(x) / w, dz = z - ZC(yy), az = Math.abs(dz) / d;
    const px = Math.pow(ax, EXP - 1), pz = Math.pow(az, EXP - 1), s = px * ax + pz * az;
    if (s < 1e-6) return -Math.min(w, d);
    const f = Math.pow(s, 1 / EXP), g = f / s;
    let q = (f - 1) / Math.max(1e-3, Math.hypot(g * px / w, g * pz / d));
    q = Math.max(q, -Math.min(w, d));
    if (dz < 0 && y > 0.98 && y < 1.44) q += 0.0065 * Math.exp(-((x / 0.017) ** 2)) * smoothstep(0.98, 1.06, y) * (1 - smoothstep(1.36, 1.44, y)); // борозда позвоночника
    if (dz > 0 && y > 0.98 && y < 1.3) { // белая линия и рёберная дуга
      q += 0.0028 * Math.exp(-((x / 0.009) ** 2)) * smoothstep(1.0, 1.06, y) * (1 - smoothstep(1.24, 1.3, y));
      q += 0.0022 * Math.exp(-(((Math.abs(x) - 0.066) / 0.013) ** 2)) * smoothstep(0.99, 1.05, y) * (1 - smoothstep(1.16, 1.22, y));
    }
    const over = y < 0.776 ? 0.776 - y : y > 1.62 ? y - 1.62 : 0;
    return over ? Math.max(q, over, q > 0 ? Math.hypot(q, over) : over) : q;
  }
  const armR = interp([[0, 0.052], [0.1, 0.05], [0.2, 0.043], [0.38, 0.0385], [0.5, 0.034], [0.6, 0.036], [0.75, 0.0295], [0.92, 0.0225], [1, 0.0222]]);
  const armR2 = (t) => armR(0.075 + 0.925 * t);
  const armC = limb([[0.186, 1.385, -0.01], [0.21, 1.32, -0.012], [0.225, 1.20, -0.018], [0.238, 1.10, -0.018], [0.255, 0.98, -0.004], [0.27, 0.875, 0.008], [0.274, 0.85, 0.01]], armR2);
  const ball = chain([[0.15, 1.40, -0.01, 0.05], [0.186, 1.385, -0.01, 0.05]]);
  const trap = chain([[0.027, 1.535, -0.03, 0.028], [0.09, 1.447, -0.024, 0.031], [0.155, 1.415, -0.016, 0.036]]);
  const clav = chain([[0.02, 1.421, 0.0605, 0.0085], [0.075, 1.428, 0.053, 0.0075], [0.125, 1.437, 0.026, 0.0075], [0.16, 1.44, 0.004, 0.008]]);
  const scm = chain([[0.018, 1.436, 0.044, 0.007], [0.034, 1.49, 0.034, 0.0095], [0.05, 1.56, 0.0, 0.011]]);
  function arm(x, y, z) {
    let d = armC(x, y, z);
    if (y > 1.28) d = smin(d, ball(x, y, z), 0.03);
    d = smin(d, ell(x, y, z, 0.184, 1.362, -0.012, 0.047, 0.075, 0.052), 0.03);     // дельтовидная
    d = smin(d, ell(x, y, z, 0.219, 1.225, 0.004, 0.032, 0.068, 0.034), 0.02);      // бицепс
    d = smin(d, ell(x, y, z, 0.226, 1.235, -0.034, 0.034, 0.075, 0.03), 0.02);      // трицепс
    d = smin(d, ell(x, y, z, 0.252, 1.045, -0.004, 0.031, 0.06, 0.034), 0.02);      // предплечье
    d = smin(d, ell(x, y, z, 0.238, 1.112, -0.045, 0.014, 0.018, 0.012), 0.022);    // локоть
    return smin(d, ell(x, y, z, 0.283, 0.888, -0.004, 0.0085, 0.01, 0.0095), 0.014); // косточка запястья
  }
  const legR = interp([[0, 0.084], [0.16, 0.08], [0.32, 0.067], [0.48, 0.0505], [0.575, 0.05], [0.66, 0.05], [0.8, 0.039], [0.92, 0.031], [1, 0.031]]);
  const legC = limb([[0.088, 0.94, -0.005], [0.093, 0.80, 0.002], [0.092, 0.66, 0.006], [0.089, 0.52, 0.004], [0.088, 0.44, -0.008], [0.087, 0.30, -0.012], [0.085, 0.17, -0.01], [0.084, 0.06, -0.014]], legR);
  const shin = chain([[0.084, 0.45, 0.032, 0.012], [0.084, 0.3, 0.021, 0.01], [0.083, 0.14, 0.012, 0.012]]);
  const footC = chain([[0.085, 0.045, -0.052, 0.027], [0.085, 0.052, -0.015, 0.033], [0.088, 0.045, 0.035, 0.029], [0.089, 0.034, 0.075, 0.023], [0.09, 0.024, 0.11, 0.0185]]);
  const toes = [[0.0665, 0.114, 0.0675, 0.166, 0.0135], [0.087, 0.12, 0.088, 0.168, 0.0098], [0.1035, 0.116, 0.1055, 0.16, 0.0092], [0.118, 0.108, 0.121, 0.149, 0.0088], [0.1305, 0.096, 0.1345, 0.135, 0.0085]];
  const toeC = toes.map(([x0, z0, x1, z1, r]) => chain([[x0, 0.02, z0, r * 1.05], [(x0 + x1) / 2, 0.021, (z0 + z1) / 2, r * 0.93], [x1, 0.0125, z1, r]]));
  function foot(x, y, z) {
    let d = footC(x, y, z);
    d = smin(d, ell(x, y, z, 0.0985, 0.02, 0.085, 0.043, 0.019, 0.05), 0.028); // передний отдел
    d = smin(d, ell(x, y, z, 0.103, 0.022, 0.01, 0.024, 0.02, 0.07), 0.025);  // наружный край
    d = smin(d, ell(x, y, z, 0.085, 0.024, -0.056, 0.03, 0.026, 0.03), 0.02); // пятка
    let t = 1e9;
    for (const c of toeC) t = Math.min(t, c(x, y, z));
    return smin(d, t, 0.012);
  }
  function leg(x, y, z) {
    let d = legC(x, y, z);
    if (y > 0.4) {
      d = smin(d, ell(x, y, z, 0.103, 0.7, 0.026, 0.062, 0.17, 0.057), 0.03);   // квадрицепс
      d = smin(d, ell(x, y, z, 0.066, 0.575, 0.024, 0.026, 0.05, 0.026), 0.022); // «капля» над коленом
      d = smin(d, ell(x, y, z, 0.092, 0.68, -0.038, 0.052, 0.14, 0.04), 0.03);  // задняя группа
      d = smin(d, ell(x, y, z, 0.089, 0.497, 0.036, 0.027, 0.036, 0.019), 0.03); // надколенник
    }
    if (y < 0.56) {
      d = smin(d, ell(x, y, z, 0.075, 0.36, -0.034, 0.033, 0.095, 0.034), 0.025); // икра внутренняя
      d = smin(d, ell(x, y, z, 0.106, 0.375, -0.031, 0.029, 0.085, 0.031), 0.025); // икра наружная
      d = smin(d, shin(x, y, z), 0.02);
      d = smin(d, chain0(x, y, z), 0.02);                                         // ахиллово сухожилие
      d = smin(d, ell(x, y, z, 0.0565, 0.082, -0.006, 0.0095, 0.013, 0.013), 0.018); // лодыжки
      d = smin(d, ell(x, y, z, 0.112, 0.072, -0.014, 0.009, 0.013, 0.012), 0.018);
      if (y < 0.16) d = smin(d, foot(x, y, z), 0.034);
    }
    return y < 0.03 ? smax(d, 0.004 - y, 0.004) : d;
  }
  const chain0 = chain([[0.086, 0.2, -0.034, 0.012], [0.085, 0.1, -0.044, 0.0105], [0.085, 0.045, -0.055, 0.016]]);
  function trunk(x, y, z) {
    let d = torso(x, y, z);
    if (y > 1.36) {
      d = smin(d, trap(x, y, z), 0.05);
      d = smin(d, clav(x, y, z), 0.016);
      d = smin(d, scm(x, y, z), 0.014);
      if (z > 0) { d = smin(d, ell(x, y, z, 0, 1.522, 0.043, 0.011, 0.013, 0.009), 0.014); d += 0.006 * Math.exp(-((x / 0.012) ** 2) - (((y - 1.434) / 0.011) ** 2)); } // кадык и яремная ямка
    }
    if (y > 1.18 && z > 0) {
      d = smin(d, ell(x, y, z, 0.079, 1.312, 0.062, 0.077, 0.058, 0.041), 0.026); // грудная мышца
    }
    if (y > 1.1 && z < 0) d = smin(d, ell(x, y, z, 0.085, 1.31, -0.076, 0.055, 0.075, 0.03), 0.045); // лопатка
    if (y < 1.0 && z < 0.03) d = smin(d, ell(x, y, z, 0.076, 0.875, -0.062, 0.073, 0.073, 0.058), 0.028); // ягодица
    if (z > 0) { const r2 = x * x + (y - 1.055) ** 2; if (r2 < 0.0008) d += 0.007 * Math.exp(-r2 / 0.00004); } // пупок
    return d;
  }
  const kArm = (y) => 0.012 + 0.05 * smoothstep(1.24, 1.37, y);
  function bodyF(x, y, z) {
    let d = 1e9;
    if (y > 0.72) d = trunk(x, y, z);
    if (y < 1.12) d = smin(d, leg(x, y, z), 0.012 + 0.04 * smoothstep(0.74, 0.86, y));
    if (y > 0.8 && x > 0.09) d = y > 1.2 ? smin(d, arm(x, y, z), kArm(y)) : Math.min(d, arm(x, y, z));
    return d;
  }
  // ---- кисть ----
  const fC = [0, 1, 2, 3].map((k) => { const f = finger(1, k), r = f.r; return chain([[f.base.x, f.base.y + 0.022, f.base.z, r * 1.02], [f.base.x, f.base.y - 0.004, f.base.z, r * 1.04], [f.mid.x, f.mid.y, f.mid.z, r * 0.97], [f.tip.x, f.tip.y + r * 0.4, f.tip.z, r * 0.84]]); });
  const thumb = chain([[0.284, 0.846, 0.012, 0.0125], [0.303, 0.817, 0.025, 0.0125], [0.3125, 0.793, 0.034, 0.0098], [0.3185, 0.768, 0.041, 0.0088]]);
  function hand(x, y, z) {
    let d = arm(x, y, z);
    // ладонь — скруглённая пластина, сужается к запястью
    const t = Math.max(0, Math.min(1, (0.862 - y) / 0.085)), hw = 0.0215 + 0.0125 * Math.sqrt(t), cx = 0.2755;
    const a = Math.max(0, Math.abs(x - cx) - hw + 0.0115), b = Math.max(0, Math.abs(y - 0.8175) - 0.0325), c = Math.max(0, Math.abs(z - 0.0125) - 0.0025);
    d = smin(d, Math.sqrt(a * a + b * b + c * c) - 0.0112, 0.022);
    d = smin(d, ell(x, y, z, 0.293, 0.828, 0.021, 0.014, 0.027, 0.012), 0.014); // возвышение большого пальца
    d = smin(d, ell(x, y, z, 0.2525, 0.822, 0.019, 0.0105, 0.027, 0.0095), 0.012);
    d += 0.0016 * Math.exp(-(((x - 0.274) / 0.012) ** 2) - (((y - 0.815) / 0.018) ** 2)) * (z > 0.012 ? 1 : 0);
    let q = 1e9;
    for (const f of fC) q = Math.min(q, f(x, y, z));
    d = smin(d, q, 0.009);
    return smin(d, thumb(x, y, z), 0.012);
  }

  // ---------------- кожа: части без швов ----------------
  const FCUT = 0.1, h = 0.0055, HROW = 145, HCUT = FCUT + HROW * h;
  // доля «руки» в точке — для сгибания в плече (pose.js)
  function armW(x, y, z) {
    const b = (y < 0.92 ? 0.195 : y > 1.2 ? 0.167 : 0.195 - 0.028 * smoothstep(0.92, 1.2, y)) - 0.25 * Math.max(0, y - 1.31), q = 0.008 + 0.022 * smoothstep(1.15, 1.36, y);
    const pos = y > 1.5 ? 0 : smoothstep(b - q, b + q, x);
    const k = smoothstep(1.25, 1.34, y);
    if (k >= 1) return pos;
    const lab = y > 0.72 && x > 0.12 && arm(x, y, z) < Math.min(trunk(x, y, z), y < 1 ? leg(x, y, z) : 1) ? 1 : 0;
    return lab + (pos - lab) * k;
  }
  const weights = (m, w = armW) => { const a = new Float32Array(m.P.length / 3); for (let i = 0; i < a.length; i++) a[i] = 4 + w(m.P[i * 3], m.P[i * 3 + 1], m.P[i * 3 + 2]); return a; };
  const parts = [];
  {
    const m = mesh(bodyF, [0, FCUT, -0.154, 0.33, FCUT + 278 * h, 0.154], h, { quick: true, cutX0: true, cutY0: true, stop: [Math.round(0.215 / h), HROW] });
    const w = weights(m), F = { torso: [], sh: [], arm: [], leg: [] };
    for (let i = 0; i < m.idx.length; i += 3) {
      const [a, b, c] = [m.idx[i], m.idx[i + 1], m.idx[i + 2]], x = (m.P[a * 3] + m.P[b * 3] + m.P[c * 3]) / 3, y = (m.P[a * 3 + 1] + m.P[b * 3 + 1] + m.P[c * 3 + 1]) / 3;
      const aw = (w[a] + w[b] + w[c]) / 3 - 4;
      (aw > 0.5 ? (y > 1.33 ? F.sh : F.arm) : y > 0.83 + 0.55 * Math.max(0, x - 0.02) ? F.torso : F.leg).push(a, b, c);
    }
    const ex = { aLimb: { a: w, n: 1 } };
    parts.push({ geo: toGeo(m, 0, F.torso, ex), part: 'Туловище и шея', anchor: true });
    for (const s of [-1, 1]) parts.push({ geo: toGeo(m, s, F.sh, ex), part: 'Плечо' }, { geo: toGeo(m, s, F.arm, ex), part: 'Рука' }, { geo: toGeo(m, s, F.leg, ex), part: 'Нога' });
    const fm = mesh(leg, [0.03, -0.004, -0.1, 0.165, FCUT, 0.19], 0.104 / 32, { quick: true, cutY1: true }), hm = mesh(hand, [0.225, 0.672, -0.035, 0.34, HCUT, 0.065], (HCUT - 0.672) / 94, { quick: true, cutY1: true });
    const fe = { aLimb: { a: weights(fm, () => 0), n: 1 } }, he = { aLimb: { a: weights(hm, () => 1), n: 1 } };
    for (const s of [-1, 1]) parts.push({ geo: toGeo(fm, s, fm.idx, fe), part: 'Стопа' }, { geo: toGeo(hm, s, hm.idx, he), part: 'Кисть' });
  }
  // ---- ногти ----
  {
    const nail = (cx, cy, cz, w, l, nrm, up) => {
      const g = new THREE.SphereGeometry(1, 14, 10), Zv = new THREE.Vector3(...nrm).normalize(), Yv = new THREE.Vector3(...up).normalize(), Xv = new THREE.Vector3().crossVectors(Yv, Zv).normalize();
      Yv.crossVectors(Zv, Xv);
      g.applyMatrix4(new THREE.Matrix4().makeBasis(Xv.multiplyScalar(w), Yv.multiplyScalar(l), Zv.multiplyScalar(0.0016)).setPosition(cx, cy, cz));
      g.deleteAttribute('uv');
      return g;
    };
    const L = [];
    for (let k = 0; k < 4; k++) { const f = finger(1, k), r = f.r * 0.84; L.push(nail(f.tip.x, f.tip.y + 0.003, f.tip.z - r * 0.93, r * 0.68, 0.0062, [0, -0.1, -1], [0, 1, 0])); }
    L.push(nail(0.3225, 0.7705, 0.0335, 0.0062, 0.0072, [0.55, 0.12, -0.8], [-0.2, 1, -0.2]));
    const T = toes.map(([, , x, z, r]) => nail(x, 0.0125 + r * 0.9, z + 0.001, r * 0.62, r * 0.62, [0, 1, 0.35], [0, 0, -1]));
    parts.push(...[-1, 1].flatMap((s) => [{ list: L, s, part: 'Ногти', limb: 5 }, { list: T, s, part: 'Ногти', limb: 4 }].map((q) => {
      const P = [], N = [], ix = [];
      for (const g of q.list) {
        const o = P.length / 3, p = g.attributes.position.array, n = g.attributes.normal.array, i0 = g.index.array;
        for (let i = 0; i < p.length; i += 3) { P.push(p[i] * s, p[i + 1], p[i + 2]); N.push(n[i] * s, n[i + 1], n[i + 2]); }
        for (let i = 0; i < i0.length; i += 3) ix.push(o + i0[i], o + i0[i + (s > 0 ? 1 : 2)], o + i0[i + (s > 0 ? 2 : 1)]);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(ix);
      g.setAttribute('aLimb', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3).fill(q.limb), 1));
      return { geo: g, part: q.part, nail: true };
    })));
  }

  // ---------------- одежда: сплошные формы чуть больше тела ----------------
  // цвет вершин — швы, манжеты, резинка (умножается на цвет ткани)
  const tint = (m, fn) => { const a = new Float32Array(m.P.length); for (let i = 0; i < a.length; i += 3) { const v = fn(m.P[i], m.P[i + 1], m.P[i + 2]); a[i] = a[i + 1] = a[i + 2] = v; } return a; };
  const ax0 = [0.2, 1.31, -0.012], ad = [0.105, -0.994, 0]; // ось плеча для рукава
  const along = (x, y) => (x - ax0[0]) * ad[0] + (y - ax0[1]) * ad[1];
  const wav = (x, y, z) => Math.sin(Math.atan2(z, x) * 5 + y * 9) * 0.55 + Math.sin(Math.atan2(z, x) * 11 + 1.7 - y * 14) * 0.45;
  const neckY = (x, z) => 1.461 - 0.36 * z + 2.2 * x * x; // вырез: наклонный срез, спереди ниже, сзади выше
  function shirtF(x, y, z, open) {
    let b = torso(x, y, z);
    if (y > 1.36) b = smin(b, trap(x, y, z), 0.05);
    if (y > 1.18 && z > 0) b = smin(b, ell(x, y, z, 0.079, 1.312, 0.062, 0.077, 0.058, 0.041), 0.05);
    if (y > 1.1 && z < 0) b = smin(b, ell(x, y, z, 0.085, 1.31, -0.076, 0.055, 0.075, 0.03), 0.06);
    if (y < 1.15) { b = smin(b, leg(x, y, z), 0.05); if (z < 0.03) b = smin(b, ell(x, y, z, 0.076, 0.875, -0.062, 0.073, 0.073, 0.058), 0.05); }
    const low = smoothstep(1.28, 1.0, y);
    b -= 0.0095 + 0.011 * low + 0.0026 * low * wav(x, y, z);
    let d = b;
    if (x > 0.08 && y > 1.1) {
      const sl = smoothstep(0.0, 0.13, along(x, y));
      const a = arm(x, y, z) - 0.009 - 0.009 * sl - 0.0016 * sl * Math.sin(Math.atan2(z + 0.012, x - 0.21) * 4 + y * 30);
      d = smin(b, open ? a : Math.max(a, along(x, y) - 0.135), 0.014 + 0.045 * smoothstep(1.24, 1.37, y));
    }
    if (open) return d;
    return Math.max(d, 0.945 - y, (y - neckY(x, z)) * 0.9);
  }
  // край ткани: точки поверхности f = 0 вдоль кривой at(угол, радиус)
  const edge = (f, at, r0, r1, n, up) => {
    const out = [];
    for (let i = 0; i < n; i++) {
      const t = (i / n) * Math.PI * 2; let a = r0, b = r1;
      for (let k = 0; k < 18; k++) { const c = (a + b) / 2, p = at(t, c); if (f(Math.abs(p[0]), p[1], p[2]) < 0) a = c; else b = c; }
      out.push(new THREE.Vector3(...at(t, a - up)));
    }
    return out;
  };
  function shirtB(x, y, z) { return shirtF(x, y, z, true); }
  function shortsF(x, y, z) {
    let d = y > 0.72 ? smin(torso(x, y, z), y < 1 && z < 0.03 ? ell(x, y, z, 0.076, 0.875, -0.062, 0.073, 0.073, 0.058) : 1, 0.05) : 1e9;
    const lo = smoothstep(0.86, 0.56, y);
    d = smin(d, leg(x, y, z) - 0.003 - 0.011 * lo - 0.0024 * lo * Math.sin(Math.atan2(z, x - 0.092) * 5 + y * 12), 0.012 + 0.04 * smoothstep(0.74, 0.86, y)) - 0.008;
    d = Math.max(d, 0.555 - y, y - 0.985);
    return y < 0.775 ? smax(d, 0.0036 * smoothstep(0.775, 0.75, y) - x - 0.004 * smoothstep(0.75, 0.775, y), 0.003) : d;
  }
  const cloth = {};
  { // резинка горловины и подгибы: ровный край, который не зависит от сетки
    cloth.collar = edge(shirtB, (t, r) => { const x = r * Math.sin(t), z = -0.006 + r * Math.cos(t); return [x, neckY(x, z), z]; }, 0.03, 0.16, 80, 0.0012);
    const c0 = [ax0[0] + ad[0] * 0.131, ax0[1] + ad[1] * 0.131, -0.0135];
    cloth.cuff = edge(shirtB, (t, r) => [c0[0] + 0.994 * r * Math.cos(t), c0[1] + 0.105 * r * Math.cos(t), c0[2] + r * Math.sin(t)], 0.005, 0.09, 36, 0.0015);
    cloth.hem = edge(shirtB, (t, r) => [r * Math.sin(t), 0.949, -0.008 + r * Math.cos(t)], 0.03, 0.3, 64, 0.0015);
  }
  {
    const m = mesh(shirtF, [0, 0.93, -0.16, 0.32, 0.93 + 90 * 0.007, 0.16], 0.007, { quick: true, cutX0: true });
    const col = tint(m, (x, y, z) => {
      const a = along(x, y), sleeve = x > 0.15 && a > 0;
      let v = 1;
      if (y < 0.968 && y > 0.961) v *= 0.75;
      if (sleeve && a > 0.111 && a < 0.119) v *= 0.75;
      return v;
    });
    cloth.shirt = toGeo(m, 0, m.idx, { aLimb: { a: weights(m), n: 1 }, color: { a: col, n: 3 } });
  }
  {
    const m = mesh(shortsF, [0, 0.545, -0.154, 0.21, 0.545 + 64 * 0.007, 0.154], 0.007, { quick: true, cutX0: true });
    const col = tint(m, (x, y, z) => ((y < 0.578 && y > 0.571) ? 0.6 : Math.abs(z + 0.004) < 0.007 && x > 0.12 ? 2.6 : 1));
    cloth.shorts = toGeo(m, 0, m.idx, { aLimb: { a: weights(m, () => 0), n: 1 }, color: { a: col, n: 3 } });
  }
  { // кеды: мягкий верх, резиновая подошва, шнурки
    const up = (x, y, z) => {
      let d = smin(footC(x, y, z), ell(x, y, z, 0.1, 0.024, 0.098, 0.045, 0.0285, 0.088), 0.04);
      d = smin(d, ell(x, y, z, 0.085, 0.036, -0.05, 0.031, 0.045, 0.034), 0.03);
      d = smin(d, chain([[0.085, 0.09, -0.018, 0.036], [0.086, 0.05, 0.0, 0.034]])(x, y, z), 0.03);
      if (z > 0.08) for (const c of toeC) d = smin(d, c(x, y, z) - 0.001, 0.025);
      d -= 0.0075;
      return smax(Math.max(d, 0.014 - y), y - 0.088 - 0.25 * Math.abs(z + 0.012) * (z < -0.012 ? 0.5 : 0.1), 0.006);
    };
    const so = (x, y, z) => {
      const q = Math.min(ell(x, 0.02, z, 0.1, 0.02, 0.097, 0.0535, 0.05, 0.0975), smin(ell(x, 0.02, z, 0.0865, 0.02, -0.045, 0.0385, 0.05, 0.05), ell(x, 0.02, z, 0.095, 0.02, 0.02, 0.041, 0.05, 0.075), 0.03), ell(x, 0.02, z, 0.076, 0.02, 0.146, 0.034, 0.05, 0.0475));
      return smax(q, Math.abs(y - 0.0115) - 0.0115 - 0.004 * smoothstep(0.1, 0.18, z), 0.006);
    };
    const mu = mesh(up, [0.03, 0.006, -0.1, 0.165, 0.112, 0.205], 0.0048, { quick: true }), ms = mesh((x, y, z) => smin(so(x, y, z), 1, 0.02), [0.03, -0.004, -0.108, 0.165, 0.036, 0.205], 0.0045, { quick: true });
    cloth.shoes = [-1, 1].map((s) => toGeo(mu, s, mu.idx, { aLimb: { a: weights(mu, () => 0), n: 1 } }));
    cloth.soles = [-1, 1].map((s) => toGeo(ms, s, ms.idx, { aLimb: { a: weights(ms, () => 0), n: 1 } }));
    // носок обтягивает щиколотку
    cloth.sock = [0.07, 0.08, 0.09, 0.1, 0.11, 0.116].map((y) => edge((x, _, z) => leg(x, y, z) - 0.0028, (t, r) => [0.085 + r * Math.sin(t), y, -0.012 + r * Math.cos(t)], 0.005, 0.09, 40, 0));
    // высота верха кеда — чтобы положить шнурки ровно на него
    cloth.top = (x, z) => { let a = 0.02, b = 0.13; for (let i = 0; i < 16; i++) { const c = (a + b) / 2; if (up(x, c, z) < 0) a = c; else b = c; } return a; };
  }
  return { parts, cloth };
}
