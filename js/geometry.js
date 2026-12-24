// =============================================================
//  geometry.js — процедурные геометрические примитивы для анатомии
//  Все размеры — в метрах (рост модели ≈ 1,75 м), ось Y — вверх,
//  +Z — вперёд (лицо модели), правая сторона тела — отрицательный X.
// =============================================================
import * as THREE from 'three';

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

// ---------- Нормали: то же, что computeVertexNormals(), но без промежуточных объектов ----------
export function normals(g) {
  const P = g.attributes.position.array, ix = g.index.array, N = new Float32Array(P.length);
  for (let i = 0; i < ix.length; i += 3) {
    const a = ix[i] * 3, b = ix[i + 1] * 3, c = ix[i + 2] * 3, bx = P[b], by = P[b + 1], bz = P[b + 2];
    const cx = P[c] - bx, cy = P[c + 1] - by, cz = P[c + 2] - bz, ax = P[a] - bx, ay = P[a + 1] - by, az = P[a + 2] - bz;
    const x = cy * az - cz * ay, y = cz * ax - cx * az, z = cx * ay - cy * ax;
    N[a] += x; N[a + 1] += y; N[a + 2] += z; N[b] += x; N[b + 1] += y; N[b + 2] += z; N[c] += x; N[c + 1] += y; N[c + 2] += z;
  }
  for (let i = 0; i < N.length; i += 3) {
    const x = N[i], y = N[i + 1], z = N[i + 2], l = 1 / (Math.sqrt(x * x + y * y + z * z) || 1);
    N[i] = x * l; N[i + 1] = y * l; N[i + 2] = z * l;
  }
  g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  return g;
}

// ---------- Точки и нормали меша в мировых координатах ----------
export function worldOf(mesh) {
  const p = mesh.geometry.attributes.position.array, n = mesh.geometry.attributes.normal ? mesh.geometry.attributes.normal.array : null;
  const m = mesh.matrixWorld.elements, k = new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld).elements;
  const P = new Float32Array(p.length), N = n ? new Float32Array(p.length) : null;
  for (let i = 0; i < p.length; i += 3) {
    const x = p[i], y = p[i + 1], z = p[i + 2];
    P[i] = m[0] * x + m[4] * y + m[8] * z + m[12]; P[i + 1] = m[1] * x + m[5] * y + m[9] * z + m[13]; P[i + 2] = m[2] * x + m[6] * y + m[10] * z + m[14];
    if (!n) continue;
    const a = n[i], b = n[i + 1], c = n[i + 2], u = k[0] * a + k[3] * b + k[6] * c, v = k[1] * a + k[4] * b + k[7] * c, w = k[2] * a + k[5] * b + k[8] * c, l = 1 / (Math.sqrt(u * u + v * v + w * w) || 1);
    N[i] = u * l; N[i + 1] = v * l; N[i + 2] = w * l;
  }
  return { P, N };
}

// ---------- Сфера из 20 разбитых треугольников с общими вершинами ----------
// Те же точки и тот же порядок, что у IcosahedronGeometry после слияния вершин. Каждая
// подробность считается один раз: ею пользуются десятки костей и органов.
const spheres = new Map();
export function icoSphere(detail) {
  let S = spheres.get(detail);
  if (!S) {
    const t = (1 + Math.sqrt(5)) / 2, n = detail + 1;
    const A = [-1, t, 0, 1, t, 0, -1, -t, 0, 1, -t, 0, 0, -1, t, 0, 1, t, 0, -1, -t, 0, 1, -t, t, 0, -1, t, 0, 1, -t, 0, -1, -t, 0, 1];
    const F = [0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8, 3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1];
    const count = 10 * n * n + 2, pos = new Float32Array(count * 3), idx = new (count > 65535 ? Uint32Array : Uint16Array)(60 * n * n);
    const rim = new Map(), id = new Int32Array((n + 1) * (n + 1)), f = Math.fround;
    let nv = 0, ni = 0;
    for (let e = 0; e < 60; e += 3) {
      const a = F[e] * 3, b = F[e + 1] * 3, c = F[e + 2] * 3;
      id.fill(-1);
      const at = (i, j) => { // i — к третьей вершине, j — вдоль ряда
        const k = i * (n + 1) + j;
        if (id[k] >= 0) return id[k];
        const rows = n - i, u = i / n, w = rows ? j / rows : 0;
        const x0 = A[a] + (A[c] - A[a]) * u, y0 = A[a + 1] + (A[c + 1] - A[a + 1]) * u, z0 = A[a + 2] + (A[c + 2] - A[a + 2]) * u;
        let x = x0, y = y0, z = z0;
        if (rows) { x += (A[b] + (A[c] - A[b]) * u - x0) * w; y += (A[b + 1] + (A[c + 1] - A[b + 1]) * u - y0) * w; z += (A[b + 2] + (A[c + 2] - A[b + 2]) * u - z0) * w; }
        const l = 1 / Math.sqrt(x * x + y * y + z * z);
        x = f(x * l); y = f(y * l); z = f(z * l);
        let v = -1, key = 0;
        const edge = i === 0 || j === 0 || j === rows; // только такие точки общие у соседних граней
        if (edge) { key = ((Math.round(x * 9e4) + 1e5) * 2e5 + Math.round(y * 9e4) + 1e5) * 2e5 + Math.round(z * 9e4) + 1e5; v = rim.get(key) ?? -1; }
        if (v < 0) { v = nv++; pos[v * 3] = x; pos[v * 3 + 1] = y; pos[v * 3 + 2] = z; if (edge) rim.set(key, v); }
        return (id[k] = v);
      };
      for (let i = 0; i < n; i++) for (let j = 0; j < 2 * (n - i) - 1; j++) {
        const k = j >> 1;
        idx[ni++] = at(i, k + 1);
        if (j & 1) { idx[ni++] = at(i + 1, k + 1); idx[ni++] = at(i + 1, k); } else { idx[ni++] = at(i + 1, k); idx[ni++] = at(i, k); }
      }
    }
    if (nv !== count) throw new Error('icoSphere: ' + nv + ' ≠ ' + count);
    spheres.set(detail, S = { pos, idx });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(S.pos.slice(), 3));
  g.setIndex(new THREE.BufferAttribute(S.idx.slice(), 1));
  return g;
}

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
  normals(g);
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
  const g = icoSphere(detail), p = g.attributes.position;
  const v = new THREE.Vector3(), out = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    out.set(v.x * rx, v.y * ry, v.z * rz);
    if (deform) deform(v, out);
    p.setXYZ(i, out.x, out.y, out.z);
  }
  normals(g);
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
  normals(g);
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
  normals(g);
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
