// =============================================================
//  fit.js — ничего не должно торчать из тела.
//  Точки костей, мышц, сосудов и нервов, оказавшиеся снаружи кожи
//  (или слишком близко к ней), мягко уводятся под её поверхность.
// =============================================================
import * as THREE from 'three';
import { worldOf } from './geometry.js';

const CELL = 0.006, NEAR = 0.03, TOP = 1.6; // выше — голова: там всё помещается и так

// skins — меши кожи, jobs — [{ mesh, gap }], tables — [{ pts, gap }] (пути частиц крови)
export function fitInside(skins, jobs, tables) {
  const NECK = 1.44, rows = new Map(); // проверка «внутри соседней части» нужна только выше ворота
  const v = new THREE.Vector3();
  const rk = (y, z) => Math.floor(y / CELL) * 10000 + Math.floor(z / CELL);

  const shells = skins.map((m) => {
    m.updateWorldMatrix(true, false);
    const { P, N } = worldOf(m), ix = m.geometry.index ? m.geometry.index.array : null, count = ix ? ix.length : P.length / 3, low = Math.floor((NECK - 0.01) / CELL);
    for (let i = 0; i < count; i += 3) {
      const a = (ix ? ix[i] : i) * 3, b = (ix ? ix[i + 1] : i + 1) * 3, c = (ix ? ix[i + 2] : i + 2) * 3;
      const y0 = Math.min(P[a + 1], P[b + 1], P[c + 1]), y1 = Math.max(P[a + 1], P[b + 1], P[c + 1]);
      if (y0 > TOP || y1 / CELL < low) continue;
      const z0 = Math.min(P[a + 2], P[b + 2], P[c + 2]), z1 = Math.max(P[a + 2], P[b + 2], P[c + 2]);
      const t = [P[a], P[a + 1], P[a + 2], P[b], P[b + 1], P[b + 2], P[c], P[c + 1], P[c + 2]];
      for (let y = Math.floor(y0 / CELL); y <= Math.floor(y1 / CELL); y++) for (let z = Math.floor(z0 / CELL); z <= Math.floor(z1 / CELL); z++) { const k = y * 10000 + z, l = rows.get(k); if (l) l.push(t); else rows.set(k, [t]); }
    }
    return { P, N };
  });

  // внутри ли точка: считаем пересечения с кожей вдоль оси X в обе стороны
  function inside(x, y, z) {
    x += 1.1e-5; y += 1.3e-5; z += 1.7e-5;
    let r = 0, l = 0;
    for (const t of rows.get(rk(y, z)) || []) {
      const d = (t[4] - t[1]) * (t[8] - t[2]) - (t[7] - t[1]) * (t[5] - t[2]);
      if (Math.abs(d) < 1e-14) continue;
      const a = ((y - t[1]) * (t[8] - t[2]) - (t[7] - t[1]) * (z - t[2])) / d, b = ((t[4] - t[1]) * (z - t[2]) - (y - t[1]) * (t[5] - t[2])) / d;
      if (a < 0 || b < 0 || a + b > 1) continue;
      if (t[0] + a * (t[3] - t[0]) + b * (t[6] - t[0]) > x) r += Math.sign(d); else l += Math.sign(d);
    }
    return r !== 0 && l !== 0;
  }

  // настоящая наружная поверхность: без участков, утопленных в соседнюю часть тела.
  // Точки разложены по кубикам 3 см: S — координаты и нормали подряд, from — где начинается кубик
  const list = []; // [оболочка, точка]
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  shells.forEach(({ P, N }, s) => {
    for (let i = 0; i < P.length; i += 3) {
      if (P[i + 1] > TOP || P[i + 1] > NECK && inside(P[i] + N[i] * 0.002, P[i + 1] + N[i + 1] * 0.002, P[i + 2] + N[i + 2] * 0.002)) continue;
      list.push(s, i);
      for (let q = 0; q < 3; q++) { const k = Math.floor(P[i + q] / NEAR); if (k < lo[q]) lo[q] = k; if (k > hi[q]) hi[q] = k; }
    }
  });
  const nx = hi[0] - lo[0] + 1, ny = hi[1] - lo[1] + 1, nz = hi[2] - lo[2] + 1;
  const from = new Uint32Array(nx * ny * nz + 1), S = new Float32Array(list.length * 3);
  const cell = (P, i) => ((Math.floor(P[i] / NEAR) - lo[0]) * ny + Math.floor(P[i + 1] / NEAR) - lo[1]) * nz + Math.floor(P[i + 2] / NEAR) - lo[2];
  for (let q = 0; q < list.length; q += 2) from[cell(shells[list[q]].P, list[q + 1]) + 1]++;
  for (let k = 1; k < from.length; k++) from[k] += from[k - 1];
  const next = from.slice();
  for (let q = 0; q < list.length; q += 2) {
    const { P, N } = shells[list[q]], i = list[q + 1], o = next[cell(P, i)]++ * 6;
    S[o] = P[i]; S[o + 1] = P[i + 1]; S[o + 2] = P[i + 2]; S[o + 3] = N[i]; S[o + 4] = N[i + 1]; S[o + 5] = N[i + 2];
  }

  // ближайшая точка кожи в кубиках вокруг; кубики, которые дальше уже найденной точки, не смотрим
  let best = 1;
  const gap2 = (u, k) => { const a = k * NEAR - u, b = u - (k + 1) * NEAR, d = a > b ? a : b; return d > 0 ? d * d : 0; };
  function scan(c, x, y, z, s) {
    for (let o = from[c] * 6, e = from[c + 1] * 6; o < e; o += 6) {
      const d = (S[o] - x) ** 2 + (S[o + 1] - y) ** 2 + (S[o + 2] - z) ** 2;
      if (d < best) { best = d; s = o; }
    }
    return s;
  }
  function closest(x, y, z) {
    const i = Math.floor(x / NEAR), j = Math.floor(y / NEAR), k = Math.floor(z / NEAR);
    const inX = (a) => a >= lo[0] && a <= hi[0], inY = (a) => a >= lo[1] && a <= hi[1], inZ = (a) => a >= lo[2] && a <= hi[2];
    best = 1;
    if (inX(i) && inY(j) && inZ(k)) scan(((i - lo[0]) * ny + j - lo[1]) * nz + k - lo[2], x, y, z, -1);
    const lim = best * 1.000001 + 1e-12;
    let s = -1;
    best = 1;
    for (let a = i - 1; a < i + 2; a++) if (inX(a)) for (let b = j - 1; b < j + 2; b++) if (inY(b)) for (let c = k - 1; c < k + 2; c++) {
      if (!inZ(c)) continue;
      const m = gap2(x, a) + gap2(y, b) + gap2(z, c);
      if (m > lim || m > best * 1.000001 + 1e-12) continue;
      s = scan(((a - lo[0]) * ny + b - lo[1]) * nz + c - lo[2], x, y, z, s);
    }
    return s;
  }

  // сдвигает точку q под кожу не ближе gap; true — если пришлось двигать
  function pull(q, gap) {
    if (q.y > TOP - 0.02) return false;
    let moved = false;
    for (let pass = 0; pass < 3; pass++) {
      const s = closest(q.x, q.y, q.z);
      if (s < 0) return moved;
      const h = (q.x - S[s]) * S[s + 3] + (q.y - S[s + 1]) * S[s + 4] + (q.z - S[s + 2]) * S[s + 5]; // высота над кожей
      if (h <= -gap + 1e-5) return moved;
      const m = h + gap;
      q.x -= S[s + 3] * m; q.y -= S[s + 4] * m; q.z -= S[s + 5] * m;
      moved = true;
    }
    return moved;
  }

  const inv = new THREE.Matrix4();
  for (const { mesh, gap } of jobs) {
    mesh.updateWorldMatrix(true, false);
    inv.copy(mesh.matrixWorld).invert();
    const p = mesh.geometry.attributes.position;
    let any = false;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld);
      if (pull(v, gap)) { v.applyMatrix4(inv); p.setXYZ(i, v.x, v.y, v.z); any = true; }
    }
    if (any) { p.needsUpdate = true; mesh.geometry.boundingBox = mesh.geometry.boundingSphere = null; }
  }
  for (const { pts, gap } of tables) for (let i = 0; i < pts.length; i += 3) { v.fromArray(pts, i); if (pull(v, gap)) v.toArray(pts, i); }
}
