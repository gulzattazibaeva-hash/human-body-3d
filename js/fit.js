// =============================================================
//  fit.js — ничего не должно торчать из тела.
//  Точки костей, мышц, сосудов и нервов, оказавшиеся снаружи кожи
//  (или слишком близко к ней), мягко уводятся под её поверхность.
// =============================================================
import * as THREE from 'three';

const CELL = 0.006, NEAR = 0.03, TOP = 1.6; // выше — голова: там всё помещается и так

// skins — меши кожи, jobs — [{ mesh, gap }], tables — [{ pts, gap }] (пути частиц крови)
export function fitInside(skins, jobs, tables) {
  const rows = new Map(), near = new Map();
  const v = new THREE.Vector3(), nm = new THREE.Matrix3();
  const rk = (y, z) => Math.floor(y / CELL) * 10000 + Math.floor(z / CELL);
  const nk = (i, j, k) => (i + 500) * 1e6 + (j + 500) * 1e3 + (k + 500);
  const put = (map, k, x) => { const a = map.get(k); if (a) a.push(x); else map.set(k, [x]); };

  const shells = skins.map((m) => {
    m.updateWorldMatrix(true, false);
    nm.getNormalMatrix(m.matrixWorld);
    const p = m.geometry.attributes.position, n = m.geometry.attributes.normal;
    const P = new Float32Array(p.count * 3), N = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld).toArray(P, i * 3);
      v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize().toArray(N, i * 3);
    }
    const ix = m.geometry.index ? m.geometry.index.array : null, count = ix ? ix.length : p.count;
    for (let i = 0; i < count; i += 3) {
      const a = (ix ? ix[i] : i) * 3, b = (ix ? ix[i + 1] : i + 1) * 3, c = (ix ? ix[i + 2] : i + 2) * 3;
      const y0 = Math.min(P[a + 1], P[b + 1], P[c + 1]);
      if (y0 > TOP) continue;
      const y1 = Math.max(P[a + 1], P[b + 1], P[c + 1]), z0 = Math.min(P[a + 2], P[b + 2], P[c + 2]), z1 = Math.max(P[a + 2], P[b + 2], P[c + 2]);
      const t = [P[a], P[a + 1], P[a + 2], P[b], P[b + 1], P[b + 2], P[c], P[c + 1], P[c + 2]];
      for (let y = Math.floor(y0 / CELL); y <= Math.floor(y1 / CELL); y++) for (let z = Math.floor(z0 / CELL); z <= Math.floor(z1 / CELL); z++) put(rows, y * 10000 + z, t);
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

  // настоящая наружная поверхность: без участков, утопленных в соседнюю часть тела
  for (const { P, N } of shells) for (let i = 0; i < P.length; i += 3) {
    if (P[i + 1] > TOP || P[i + 1] > 1.44 && inside(P[i] + N[i] * 0.002, P[i + 1] + N[i + 1] * 0.002, P[i + 2] + N[i + 2] * 0.002)) continue;
    put(near, nk(Math.floor(P[i] / NEAR), Math.floor(P[i + 1] / NEAR), Math.floor(P[i + 2] / NEAR)), [P[i], P[i + 1], P[i + 2], N[i], N[i + 1], N[i + 2]]);
  }

  // сдвигает точку q под кожу не ближе gap; true — если пришлось двигать
  function pull(q, gap) {
    if (q.y > TOP - 0.02) return false;
    let moved = false;
    for (let pass = 0; pass < 3; pass++) {
      const i = Math.floor(q.x / NEAR), j = Math.floor(q.y / NEAR), k = Math.floor(q.z / NEAR);
      let best = 1, s = null;
      for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) for (const e of near.get(nk(i + a, j + b, k + c)) || []) {
        const d = (e[0] - q.x) ** 2 + (e[1] - q.y) ** 2 + (e[2] - q.z) ** 2;
        if (d < best) { best = d; s = e; }
      }
      if (!s) return moved;
      const h = (q.x - s[0]) * s[3] + (q.y - s[1]) * s[4] + (q.z - s[2]) * s[5]; // высота над кожей
      if (h <= -gap + 1e-5) return moved;
      const m = h + gap;
      q.x -= s[3] * m; q.y -= s[4] * m; q.z -= s[5] * m;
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
