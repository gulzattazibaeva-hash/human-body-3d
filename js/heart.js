// =============================================================
//  heart.js — сердце по настоящей анатомической модели.
//  Форма лежит в heartmesh.js (BodyParts3D, © The Database Center for
//  Life Science), цвет, жировую прослойку и тени в складках добавляем здесь.
// =============================================================
import * as THREE from 'three';
import { paintNoise } from './geometry.js';
import { HEART } from './heartmesh.js';

// часть → [материал, цвет, подпись]
const LOOK = {
  ventricles: ['organ', '#a4332f', 'Желудочки сердца (правый и левый)'],
  atriumR: ['organ', '#9a2c34', 'Правое предсердие'],
  atriumL: ['organ', '#9c3038', 'Левое предсердие'],
  auricleR: ['organ', '#93282f', 'Ушко правого предсердия'],
  auricleL: ['organ', '#93282f', 'Ушко левого предсердия'],
  aorta: ['organ', '#d0453f', 'Начало аорты'],
  trunk: ['organ', '#4a68c4', 'Начало лёгочного ствола'],
  svc: ['organ', '#3f5cb8', 'Устье верхней полой вены'],
  ivc: ['organ', '#3f5cb8', 'Устье нижней полой вены'],
  rca: ['artery', '#c8202a', 'Правая коронарная артерия'],
  lad: ['artery', '#c8202a', 'Передняя межжелудочковая (коронарная) артерия'],
  cx: ['artery', '#c8202a', 'Огибающая ветвь левой коронарной артерии'],
  veins: ['vein', '#3a55b0', 'Вены сердца'],
};
const WALL = new Set(['ventricles', 'atriumR', 'atriumL', 'auricleR', 'auricleL']);
const FAT = new THREE.Color('#cfa878');

// распаковка: порядок байтов описан в tools/heart_mesh.py
function unpack() {
  const s = atob(HEART.data);
  let at = 0;
  const num = () => { let v = 0, k = 1, b; do { b = s.charCodeAt(at++); v += (b & 127) * k; k *= 128; } while (b > 127); return v % 2 ? -(v + 1) / 2 : v / 2; };
  const i8 = () => { const b = s.charCodeAt(at++); return (b > 127 ? b - 256 : b) / 127; };
  return HEART.parts.map(([name, points, faces]) => {
    const index = new Uint16Array(faces * 3), P = new Float32Array(points * 3), N = new Float32Array(points * 3), fat = new Float32Array(points), ao = new Float32Array(points);
    for (let i = 0, top = 0; i < index.length; i++) { index[i] = top - num(); if (index[i] === top) top++; }
    const g = [0, 0, 0];
    for (let i = 0; i < P.length; i++) { const k = i % 3; g[k] += num(); P[i] = HEART.lo[k] + g[k] / 8191 * HEART.size; }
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

// add — регистрация меша из body.js
export function buildHeart(add, parent) {
  for (const { name, geo, fat, ao } of unpack()) {
    const [kind, color, part] = LOOK[name], wall = WALL.has(name);
    if (kind === 'organ') paintNoise(geo, color, {
      amp: wall ? 0.1 : 0.06, freq: 90,
      extra: (c, x, y, z, i) => {
        if (wall) { // жир лежит вдоль крупных сосудов неровными островками
          const edge = fat[i] + 0.22 * Math.sin(x * 410 + y * 230) * Math.sin(y * 370 - z * 290);
          c.lerp(FAT, 0.62 * THREE.MathUtils.smoothstep(edge, 0.3, 0.85));
        }
        c.multiplyScalar(0.34 + 0.66 * ao[i]);
      },
    });
    // perf: сетку не упрощать — от тонких сосудов ничего бы не осталось, а сердце и так лёгкое
    add('heart', geo, kind, color, { parent, part, anchor: name === 'ventricles' }).userData.perf = true;
  }
}
