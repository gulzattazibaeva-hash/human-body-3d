// =============================================================
//  geometry.js — процедурные геометрические примитивы для анатомии
//  Все размеры — в метрах (рост модели ≈ 1,75 м), ось Y — вверх,
//  +Z — вперёд (лицо модели), правая сторона тела — отрицательный X.
// =============================================================
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

export const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------- Детерминированный генератор случайных чисел ----------
export function rng(seed = 1) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- 3D value noise (для «текстуры» тканей через цвет вершин) ----------
function hash3(x, y, z) {
  let h = x * 374761393 + y * 668265263 + z * 2147483647;
  h = (h ^ (h >>> 13)) * 1274126177;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const fade = (t) => t * t * (3 - 2 * t);
export function noise3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = fade(x - xi), yf = fade(y - yi), zf = fade(z - zi);
  const l = (a, b, t) => a + (b - a) * t;
  const c = (dx, dy, dz) => hash3(xi + dx, yi + dy, zi + dz);
  return l(
    l(l(c(0, 0, 0), c(1, 0, 0), xf), l(c(0, 1, 0), c(1, 1, 0), xf), yf),
    l(l(c(0, 0, 1), c(1, 0, 1), xf), l(c(0, 1, 1), c(1, 1, 1), xf), yf),
    zf
  );
}
export function fbm(x, y, z, oct = 3) {
  let a = 0.5, f = 1, s = 0;
  for (let i = 0; i < oct; i++) { s += a * noise3(x * f, y * f, z * f); f *= 2.03; a *= 0.5; }
  return s; // ~0..1
}

// ---------- Гладкая интерполяция по ключам [[t, value], ...] ----------
export function interp(keys) {
  return function (t) {
    const n = keys.length;
    if (t <= keys[0][0]) return keys[0][1];
    if (t >= keys[n - 1][0]) return keys[n - 1][1];
    let i = 0;
    while (t > keys[i + 1][0]) i++;
    const [t0, v0] = keys[i], [t1, v1] = keys[i + 1];
    const km = keys[i - 1] || [t0 - (t1 - t0), v0];
    const kp = keys[i + 2] || [t1 + (t1 - t0), v1];
    const s = (t - t0) / (t1 - t0);
    const m0 = ((v1 - km[1]) / (t1 - km[0])) * (t1 - t0);
    const m1 = ((kp[1] - v0) / (kp[0] - t0)) * (t1 - t0);
    const s2 = s * s, s3 = s2 * s;
    return (2 * s3 - 3 * s2 + 1) * v0 + (s3 - 2 * s2 + s) * m0 + (-2 * s3 + 3 * s2) * v1 + (s3 - s2) * m1;
  };
}

export const smoothstep = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// ---------- Трубка переменного (в т.ч. эллиптического) сечения ----------
// points: массив [x,y,z] или Vector3, либо THREE.Curve
// radius: число | функция t→r | функция t→[ra, rb] (эллипс)
// opts.ref — опорный вектор, задающий ориентацию эллипса (ra — вдоль ref)
export function varTube(points, radius, opts = {}) {
  const {
    tubular = 48, radial = 14, closed = false, tension = 0.5,
    caps = true, capBulge = 0.7, ref = null,
  } = opts;
  const curve = points instanceof THREE.Curve
    ? points
    : new THREE.CatmullRomCurve3(points.map((p) => (p.isVector3 ? p : V(...p))), closed, 'catmullrom', tension);
  const rf = typeof radius === 'function' ? radius : () => radius;
  const frames = ref ? null : curve.computeFrenetFrames(tubular, closed);
  const pos = [], uv = [], idx = [];
  const P = new THREE.Vector3(), T = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3();
  const refV = ref ? (ref.isVector3 ? ref.clone() : V(...ref)) : null;
  const ringInfo = [];
  for (let i = 0; i <= tubular; i++) {
    const t = i / tubular;
    curve.getPointAt(t, P);
    if (refV) {
      curve.getTangentAt(t, T);
      X.copy(refV).addScaledVector(T, -refV.dot(T));
      if (X.lengthSq() < 1e-8) X.set(1, 0, 0);
      X.normalize();
      Y.crossVectors(T, X).normalize();
    } else {
      X.copy(frames.normals[i]); Y.copy(frames.binormals[i]); T.copy(frames.tangents[i]);
    }
    let r = rf(t), ra = r, rb = r;
    if (Array.isArray(r)) { ra = r[0]; rb = r[1]; }
    ringInfo.push({ P: P.clone(), T: T.clone(), ra, rb });
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * Math.PI * 2;
      const c = Math.cos(a), s = Math.sin(a);
      pos.push(P.x + X.x * c * ra + Y.x * s * rb, P.y + X.y * c * ra + Y.y * s * rb, P.z + X.z * c * ra + Y.z * s * rb);
      uv.push(t, j / radial);
    }
  }
  const row = radial + 1;
  for (let i = 0; i < tubular; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * row + j, b = (i + 1) * row + j, c = (i + 1) * row + j + 1, d = i * row + j + 1;
      idx.push(a, d, b, b, d, c);
    }
  }
  if (caps && !closed) {
    const addCap = (ringIndex, dir) => {
      const info = ringInfo[ringIndex];
      const center = info.P.clone().addScaledVector(info.T, dir * Math.max(info.ra, info.rb) * capBulge);
      const ci = pos.length / 3;
      pos.push(center.x, center.y, center.z);
      uv.push(ringIndex / tubular, 0.5);
      for (let j = 0; j < radial; j++) {
        const a = ringIndex * row + j, b = ringIndex * row + j + 1;
        if (dir > 0) idx.push(a, b, ci); else idx.push(a, ci, b);
      }
    };
    addCap(0, -1);
    addCap(tubular, 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  // сглаживаем шов (j=0 и j=radial — дубликаты вершин)
  const n = g.attributes.normal;
  for (let i = 0; i <= tubular; i++) {
    const a = i * row, b = i * row + radial;
    const x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b);
    const l = Math.hypot(x, y, z) || 1;
    n.setXYZ(a, x / l, y / l, z / l); n.setXYZ(b, x / l, y / l, z / l);
  }
  g.userData.curve = curve;
  return g;
}

// ---------- Эллипсоид с функцией деформации ----------
// deform(v: единичный вектор, p: Vector3 результата, уже масштабированный) — изменяет p
export function blob(rx, ry, rz, deform = null, detail = 5) {
  let g = new THREE.IcosahedronGeometry(1, detail);
  g.deleteAttribute('normal');
  g.deleteAttribute('uv');
  g = mergeVertices(g);
  const p = g.attributes.position;
  const v = new THREE.Vector3(), out = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    out.set(v.x * rx, v.y * ry, v.z * rz);
    if (deform) deform(v, out);
    p.setXYZ(i, out.x, out.y, out.z);
  }
  g.computeVertexNormals();
  return g;
}

// ---------- Поверхность из колец точек (замкнутая по окружности) ----------
// rings: массив массивов Vector3 одинаковой длины; caps: закрыть концы
export function ringSurface(rings, { capStart = true, capEnd = true } = {}) {
  const n = rings[0].length;
  const pos = [], idx = [];
  rings.forEach((r) => r.forEach((p) => pos.push(p.x, p.y, p.z)));
  for (let i = 0; i < rings.length - 1; i++) {
    for (let j = 0; j < n; j++) {
      const j2 = (j + 1) % n;
      const a = i * n + j, b = (i + 1) * n + j, c = (i + 1) * n + j2, d = i * n + j2;
      idx.push(a, d, b, b, d, c);
    }
  }
  const addCap = (ri, flip) => {
    const ring = rings[ri];
    const c = new THREE.Vector3();
    ring.forEach((p) => c.add(p));
    c.divideScalar(n);
    const ci = pos.length / 3;
    pos.push(c.x, c.y, c.z);
    for (let j = 0; j < n; j++) {
      const a = ri * n + j, b = ri * n + ((j + 1) % n);
      if (flip) idx.push(a, b, ci); else idx.push(a, ci, b);
    }
  };
  if (capStart) addCap(0, false);
  if (capEnd) addCap(rings.length - 1, true);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// ---------- «Подушка» — объёмная пластина (две поверхности, сходящиеся по краям) ----------
// surf(u, v, h) → Vector3, где h — нормированная «высота» над базой (0 = внутренняя поверхность)
// thick(u, v) → толщина в единицах h на внешней стороне
export function pillow(surf, thick, nu = 24, nv = 32) {
  const pos = [], uv = [], idx = [];
  const row = nu + 1;
  for (let side = 0; side < 2; side++) {
    for (let j = 0; j <= nv; j++) {
      for (let i = 0; i <= nu; i++) {
        const u = i / nu, v = j / nv;
        const h = side === 0 ? thick(u, v) : 0;
        const p = surf(u, v, h);
        pos.push(p.x, p.y, p.z);
        uv.push(u, v);
      }
    }
  }
  const off = row * (nv + 1);
  for (let j = 0; j < nv; j++) {
    for (let i = 0; i < nu; i++) {
      const a = j * row + i, b = j * row + i + 1, c = (j + 1) * row + i + 1, d = (j + 1) * row + i;
      idx.push(a, b, d, b, c, d);
      idx.push(off + a, off + d, off + b, off + b, off + d, off + c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// ---------- Цвет вершин с шумом (имитация структуры ткани) ----------
export function paintNoise(geo, base, { amp = 0.15, freq = 60, extra = null } = {}) {
  const p = geo.attributes.position;
  const col = new Float32Array(p.count * 3);
  const c = new THREE.Color(base);
  const tmp = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const n = fbm(x * freq, y * freq, z * freq, 3) - 0.5;
    tmp.copy(c).multiplyScalar(1 + n * amp * 2);
    if (extra) extra(tmp, x, y, z, i);
    col[i * 3] = tmp.r; col[i * 3 + 1] = tmp.g; col[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}

// ---------- Текстура мышечных волокон ----------
let fiberTex = null;
export function fiberTexture() {
  if (fiberTex) return fiberTex;
  const cv = document.createElement('canvas');
  cv.width = 64; cv.height = 256;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, 64, 256);
  const r = rng(7);
  for (let y = 0; y < 256; y += 2) {
    const v = 200 + Math.floor(r() * 55);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(0, y, 64, 1 + (r() > 0.6 ? 1 : 0));
  }
  fiberTex = new THREE.CanvasTexture(cv);
  fiberTex.wrapS = fiberTex.wrapT = THREE.RepeatWrapping;
  fiberTex.repeat.set(1, 3);
  fiberTex.colorSpace = THREE.SRGBColorSpace;
  return fiberTex;
}

// ---------- Ориентировать меш вдоль отрезка a→b (для цилиндров по оси Y) ----------
export function alignBetween(mesh, a, b) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  mesh.position.copy(a).addScaledVector(dir, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return len;
}

// Таблица точек кривой для быстрой анимации частиц
export function sampleCurve(curve, n = 160) {
  const pts = new Float32Array((n + 1) * 3);
  const p = new THREE.Vector3();
  for (let i = 0; i <= n; i++) {
    curve.getPointAt(i / n, p);
    pts[i * 3] = p.x; pts[i * 3 + 1] = p.y; pts[i * 3 + 2] = p.z;
  }
  return { pts, n, length: curve.getLength() };
}
