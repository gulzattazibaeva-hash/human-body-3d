// =============================================================
//  organs.js — внутренние органы по настоящей анатомической модели.
//  Формы лежат в organmesh.js (BodyParts3D, © The Database Center for
//  Life Science), цвет и тени в складках добавляем здесь.
// =============================================================
import * as THREE from 'three';
import { paintNoise } from './geometry.js';
import { unpack } from './meshpack.js';
import { ORGANS } from './organmesh.js';

// часть → [структура, цвет, подпись, насколько темнеют складки]
const LOOK = {
  brainR: ['brain', '#eab3a6', 'Правое полушарие большого мозга', 1],
  brainL: ['brain', '#eab3a6', 'Левое полушарие большого мозга', 1],
  cerebellum: ['brain', '#d3948f', 'Мозжечок', 1],
  stem: ['brain', '#e2c0a8', 'Ствол мозга (средний мозг, мост, продолговатый мозг)', 0.6],
  lungRU: ['lungR', '#ee8f97', 'Правое лёгкое, верхняя доля', 0.7],
  lungRM: ['lungR', '#e88890', 'Правое лёгкое, средняя доля', 0.7],
  lungRL: ['lungR', '#e5838c', 'Правое лёгкое, нижняя доля', 0.7],
  lungLU: ['lungL', '#ee8f97', 'Левое лёгкое, верхняя доля', 0.7],
  lungLL: ['lungL', '#e5838c', 'Левое лёгкое, нижняя доля', 0.7],
  diaphragm: ['diaphragm', '#b44c40', 'Купол диафрагмы', 0.4],
  liver: ['liver', '#8f3222', 'Печень: правая и левая доли', 0.6],
  gallbladder: ['gallbladder', '#5c9a3a', 'Желчный пузырь', 0.5],
  stomach: ['stomach', '#e08f72', 'Желудок: кардия, дно, тело, привратник', 0.6],
  duodenum: ['smallIntestine', '#eeb08e', 'Двенадцатиперстная кишка', 0.7],
  jejunum: ['smallIntestine', '#eda293', 'Тощая кишка', 0.8],
  ileum: ['smallIntestine', '#e7988f', 'Подвздошная кишка', 0.8],
  colon: ['largeIntestine', '#c98a5c', 'Ободочная кишка', 0.8],
  rectum: ['largeIntestine', '#bd7850', 'Прямая кишка', 0.6],
  appendix: ['largeIntestine', '#c98a5c', 'Червеобразный отросток (аппендикс)', 0.6],
  pancreas: ['pancreas', '#e3bb68', 'Поджелудочная железа: головка, тело, хвост', 0.9],
  spleen: ['spleen', '#7d3050', 'Селезёнка', 0.6],
  kidneyR: ['kidneyR', '#a03a2c', 'Правая почка', 0.6],
  kidneyL: ['kidneyL', '#a03a2c', 'Левая почка', 0.6],
  adrenalR: ['adrenals', '#e6b145', 'Правый надпочечник', 0.7],
  adrenalL: ['adrenals', '#e6b145', 'Левый надпочечник', 0.7],
  ureterR: ['ureters', '#d8b090', 'Правый мочеточник', 0.4],
  ureterL: ['ureters', '#d8b090', 'Левый мочеточник', 0.4],
  bladder: ['bladder', '#e3cb72', 'Мочевой пузырь', 0.5],
};
const ANCHOR = new Set(['brainR', 'jejunum', 'colon', 'adrenalR', 'ureterR']); // к ним идёт линия подписи
const OPACITY = { lungR: 0.9, lungL: 0.9, diaphragm: 0.88 };
const FINE = { pancreas: 220, brain: 60, liver: 50 };

// add — регистрация меша из body.js; place(id) — [родитель, его положение] для органов, которые дышат
export function buildOrgans(add, place) {
  const made = {};
  for (const { name, geo, ao } of unpack(ORGANS)) {
    const [id, color, part, fold] = LOOK[name], [parent, at] = place(id);
    if (at) geo.translate(-at.x, -at.y, -at.z);
    paintNoise(geo, color, { amp: 0.07, freq: FINE[id] || 80, extra: (c, x, y, z, i) => c.multiplyScalar(1 - 0.72 * fold * (1 - ao[i])) });
    const o = { part, anchor: ANCHOR.has(name), opacity: OPACITY[id] ?? 1 };
    if (parent) o.parent = parent; else if (at) o.pos = at.clone();
    if (id === 'diaphragm') o.side = THREE.DoubleSide;
    (made[id] ||= []).push(add(id, geo, 'organ', color, o));
  }
  return made;
}
