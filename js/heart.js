// =============================================================
//  heart.js — сердце по настоящей анатомической модели.
//  Форма лежит в heartmesh.js (BodyParts3D, © The Database Center for
//  Life Science), цвет, жировую прослойку и тени в складках добавляем здесь.
// =============================================================
import * as THREE from 'three';
import { paintNoise } from './geometry.js';
import { unpack } from './meshpack.js';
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

// add — регистрация меша из body.js
export function buildHeart(add, parent) {
  for (const { name, geo, fat, ao } of unpack(HEART)) {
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
