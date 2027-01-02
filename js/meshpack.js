// =============================================================
//  meshpack.js — распаковка готовых форм органов (heartmesh.js, organmesh.js).
//  Порядок байтов описан в tools/mesh_tools.py, функция save().
//  Возвращает части: геометрия, жир (fat) и тень в складках (ao) для каждой точки.
// =============================================================
import * as THREE from 'three';

export function unpack(pack) {
  const s = atob(pack.data);
  let at = 0;
  const num = () => { let v = 0, k = 1, b; do { b = s.charCodeAt(at++); v += (b & 127) * k; k *= 128; } while (b > 127); return v % 2 ? -(v + 1) / 2 : v / 2; };
  const i8 = () => { const b = s.charCodeAt(at++); return (b > 127 ? b - 256 : b) / 127; };
  return pack.parts.map(([name, points, faces, x0, y0, z0, size]) => {
    const index = new Uint16Array(faces * 3), P = new Float32Array(points * 3), N = new Float32Array(points * 3), fat = new Float32Array(points), ao = new Float32Array(points);
    for (let i = 0, top = 0; i < index.length; i++) { index[i] = top - num(); if (index[i] === top) top++; }
    const g = [0, 0, 0], lo = [x0, y0, z0];
    for (let i = 0; i < P.length; i++) { const k = i % 3; g[k] += num(); P[i] = lo[k] + g[k] / pack.top * size; }
    for (let i = 0; i < points; i++) {
      let x = i8(), y = i8();
      const z = 1 - Math.abs(x) - Math.abs(y);
      if (z < 0) { const q = x; x = (1 - Math.abs(y)) * (q < 0 ? -1 : 1); y = (1 - Math.abs(q)) * (y < 0 ? -1 : 1); }
      const l = Math.hypot(x, y, z); N[i * 3] = x / l; N[i * 3 + 1] = y / l; N[i * 3 + 2] = z / l;
    }
    for (let i = 0; i < points; i++) { const b = s.charCodeAt(at++); fat[i] = (b >> 4) / 15; ao[i] = (b & 15) / 15; }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(P, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(N, 3));
    geo.setIndex(new THREE.BufferAttribute(index, 1));
    return { name, geo, fat, ao };
  });
}
