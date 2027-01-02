// =============================================================
//  early.js — ускорение первого кадра. Шейдеры (программы для
//  видеокарты) готовятся секундами, зато параллельно с нашим кодом.
//  Поэтому просим о них сразу: делаем такие же материалы, как у
//  модели, на крошечном треугольнике, а модель считается тем временем.
//  Когда она готова, её материалы получают уже готовые шейдеры.
//  Если здесь что-то разойдётся с настоящими материалами, картинка
//  не изменится — просто первый кадр придёт позже.
// =============================================================
import * as THREE from 'three';
import { makeMaterial, clothMaterial } from './body.js';
import { agePatch } from './age.js';
import { dress } from './look.js';
import { fabric } from './gear.js';
import { initPose } from './pose.js';

export function warmShaders({ renderer, scene, camera, perf }) {
  const root = new THREE.Group(), geo = new THREE.BufferGeometry(), val = () => ({ value: 0 });
  for (const [k, n] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3], ['aRest', 3], ['aLimb', 1], ['aPart', 1]]) geo.setAttribute(k, new THREE.BufferAttribute(new Float32Array(3 * n), n));
  const put = (m, kind) => { dress(m, kind); root.add(new THREE.Mesh(geo, m)); };
  const U = { uOld: val(), uBaby: val(), uFem: val(), uTint: { value: new THREE.Vector4() }, uTone: { value: new THREE.Vector3(1, 1, 1) }, uTrim: val() };
  for (const kind of ['skin', 'skinv', 'hair', 'eye']) {
    const m = makeMaterial(kind, '#ffffff', {});
    if (kind === 'eye') m.map = new THREE.Texture();
    agePatch(m, U);
    put(m, kind === 'skinv' ? 'skin' : kind);
  }
  const shirt = clothMaterial('#ffffff'); shirt.vertexColors = true; // футболка и шорты
  put(shirt, 'cloth'); put(clothMaterial('#ffffff'), 'cloth'); put(clothMaterial('#ffffff'), 'plain');
  const suit = new THREE.Mesh(geo, fabric({})); // костюм танцора: у него рисунок ткани накладывается после позы
  root.add(suit);
  initPose(root).patch(root);
  dress(suit.material, 'cloth');
  perf.dress(root);
  renderer.compile(root, camera, scene);
  renderer.compile(scene, camera);
}
