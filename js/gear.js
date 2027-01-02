// =============================================================
//  gear.js — рабочая форма и снаряжение для раздела «Работа».
//  Форма — это копия кожи, раздвинутая на сантиметр и раскрашенная
//  по зонам (верх, низ, полосы, жилет, фартук). Головные уборы
//  подгоняются по размеру головы модели.
// =============================================================
import * as THREE from 'three';
import { WORN } from './age.js';
import { initRegalia } from './regalia.js';

const PAD = 0.011;

// ткань формы: цвета зон задаются в u
export function fabric(u) {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82, envMapIntensity: 0.4, side: THREE.DoubleSide, transparent: true });
  mat.userData.fabric = true;
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aPart;\nuniform float uBelly;\nvarying float vPart;\nvarying vec3 vP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position; vPart = aPart;\nif (uBelly > 0.0 && aPart < 0.5 && position.z > 0.0) transformed.z += uBelly * smoothstep(0.0, 0.07, position.z) * exp(-pow((position.y - 1.07) / 0.12, 2.0) - pow(position.x / 0.15, 2.0));');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
varying float vPart; varying vec3 vP;
uniform vec3 uTop, uBottom, uStripe, uVest, uApron, uTie, uGlove; uniform float uHem; uniform vec4 uOn, uFx, uOpen, uBoot, uCollar, uCuff, uSash, uSleeve, uKit, uNum, uSock; uniform sampler2D uNumTex;
float band(float y, float c, float w) { return step(abs(y - c), w); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  bool torso = vPart < 0.5, arm = vPart > 0.5 && vPart < 1.5, leg = vPart > 1.5 && vPart < 2.5, hand = vPart > 2.5;
  if (hand && uGlove.x < 0.0) discard;
  if (vP.y > (uFx.x > 0.0 ? uFx.x : 1.478) || (arm && vP.y < 0.885) || (leg && vP.y < 0.07)) discard;
  if (uFx.y > 0.0 && ((arm && vP.y < uFx.y) || (leg && vP.y < uFx.z && vP.y > uSock.w))) discard;
  if (uHem > 0.0 && !arm && !hand && vP.y < 0.955 && vP.y > uHem + 0.015) discard; // под юбкой и халатом форма не нужна
  vec3 c = (arm || vP.y > 0.965) ? uTop : uBottom;
  if (hand) c = uGlove;
  // футбольная форма: полосы (1) или клетка (2), номер и фамилия на спине, номер на груди
  if (uKit.w > 0.5 && vP.y > 0.985 && !hand && !leg) {
    vec2 k = floor(vec2(vP.x / 0.046 + 0.5, vP.y / 0.05));
    if (mod(uKit.w > 1.5 ? k.x + k.y : k.x, 2.0) > 0.5) c = uKit.rgb;
  }
  vec2 nq = vP.z < 0.0 ? vec2(0.5 - vP.x / 0.27, (vP.y - 1.1) / 0.3) : vec2(0.5 + vP.x / 0.125, (vP.y - 1.19) / 0.18);
  float na = texture2D(uNumTex, nq).a;
  if (uNum.w > 0.5 && torso && !(uKit.w > 1.5 && vP.z >= 0.0) && abs(nq.x - 0.5) < 0.5 && nq.y > 0.0 && nq.y < (vP.z < 0.0 ? 1.0 : 0.74)) {
    if (uKit.w > 1.5 && vP.z < 0.0) c = uTop; // на клетке номер не прочитать
    c = mix(c, uNum.rgb, na);
  }
  if (uOn.y > 0.5 && torso && vP.y > 1.0) c = uVest;
  if (uNum.w < 0.5 && torso && vP.z > 0.0 && abs(vP.x) < 0.0022 && vP.y > 0.98) c *= 0.6;             // застёжка
  if (uNum.w < 0.5 && vP.y > 0.955 && vP.y < 0.982 && !arm && !hand) c = uBottom * 0.45;                        // ремень
  if (uOn.x > 0.5 && !hand) {
    float s = torso ? band(vP.y, 1.09, 0.013) + band(vP.y, 1.21, 0.013) : arm ? band(vP.y, 1.17, 0.013) : band(vP.y, 0.33, 0.014) + band(vP.y, 0.25, 0.014);
    c = mix(c, uStripe, min(s, 1.0));
  }
  if (uOn.z > 0.5 && torso && vP.z > 0.0 && vP.y > 0.96 && vP.y < 1.3) {
    float w = mix(0.13, 0.075, (vP.y - 0.96) / 0.34);
    if (abs(vP.x) < w) c = uApron;
  }
  if (uOn.w > 0.5 && torso && vP.z > 0.0 && vP.y > 1.1 && vP.y < 1.45) {
    float w = vP.y > 1.425 ? 0.014 : 0.009 + 0.012 * (1.425 - vP.y) / 0.325;
    if (vP.y < 1.13) w *= (vP.y - 1.1) / 0.03;
    if (abs(vP.x) < w) c = uTie;
  }
  if (uOpen.w > 0.0 && torso && vP.z > 0.0 && vP.y > 0.985 && abs(vP.x) < uOpen.w + 0.02 * smoothstep(1.1, 1.4, vP.y)) c = uOpen.rgb * (abs(vP.x) < 0.0014 ? 0.65 : 1.0);
  if (uCollar.w > 0.0 && !arm && !hand && vP.y > 1.462 && abs(vP.x) < 0.1) c = uCollar.rgb;
  if (uCuff.w > 0.0 && arm && vP.y < 0.95) c = uCuff.rgb;
  if (uSleeve.w > 0.0 && arm) c = uSleeve.rgb;
  if (uSash.w > 0.0 && torso && vP.y > 0.98) { float d = vP.x - (1.2 - vP.y) * 0.62; if (vP.z < 0.0) d = vP.x - (1.2 - vP.y) * 0.5; if (abs(d) < 0.026) c = uSash.rgb * (abs(d) > 0.022 ? 0.8 : 1.0); }
  if (uBoot.w > 0.0 && leg && vP.y < uBoot.w) c = uBoot.rgb;
  if (uSock.w > 0.0 && leg && vP.y < uSock.w) c = uSock.rgb * (vP.y > uSock.w - 0.012 ? 0.86 : 1.0);
  diffuseColor.rgb = c;
}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
if (uBoot.w > 0.0 && vPart > 1.5 && vPart < 2.5 && vP.y < uBoot.w) roughnessFactor = 0.32;
if (uFx.w > 0.0 && vPart < 0.5) roughnessFactor = 0.34;`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
if (uFx.w > 0.0 && vPart < 0.5) metalnessFactor = uFx.w;`);
  };
  return mat;
}

export function initGear({ scene, structures, body, state, hatY }) {
  let kit = null, look = null, head = null;
  const bare = structures.get('skin').meshes.filter((m) => m.userData.part !== 'Волосы');
  const group = new THREE.Group(); group.name = 'gear'; scene.add(group);
  const hats = new THREE.Group(); group.add(hats);
  const u = {};
  for (const k of ['Top', 'Bottom', 'Stripe', 'Vest', 'Apron', 'Tie']) u['u' + k] = { value: new THREE.Color() };
  u.uGlove = { value: new THREE.Vector3() };
  u.uOn = { value: new THREE.Vector4() }; // полосы, жилет, фартук, галстук
  // исторический костюм: сапоги (высота), голые руки и ноги (высота обреза), блеск доспеха
  u.uFx = { value: new THREE.Vector4() }; u.uOpen = { value: new THREE.Vector4() }; u.uBelly = { value: 0 }; u.uHem = { value: 0 };
  for (const k of ['Boot', 'Collar', 'Cuff', 'Sash', 'Sleeve', 'Kit', 'Num', 'Sock']) u['u' + k] = { value: new THREE.Vector4() };

  // номер и фамилия рисуются на холсте, шейдер формы берёт оттуда только очертания букв
  const numCv = document.createElement('canvas'); numCv.width = numCv.height = 512;
  const numTex = new THREE.CanvasTexture(numCv); u.uNumTex = { value: numTex };
  function drawNumber(num, label) {
    const x = numCv.getContext('2d'); x.clearRect(0, 0, 512, 512);
    x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
    x.font = '800 400px Inter, Arial, sans-serif'; x.fillText(num, 256, 470, 480);
    if (label) { x.font = '800 88px Inter, Arial, sans-serif'; x.fillText(label, 256, 108, 490); }
    numTex.needsUpdate = true;
  }

  // ---------------- форма ----------------
  function buildUniform() {
    const mat = fabric(u);
    const SEWN = { ['Туловище и шея']: 0, ['Плечо']: 1, ['Рука']: 1, ['Нога']: 2, ['Кисть']: 3, ['Ногти']: 3 }; // к чему шить костюм: названия из sculpt.js
    const meshes = [];
    for (const src of structures.get('skin').meshes) {
      const part = SEWN[src.userData.part];
      if (part === undefined) continue;
      src.updateWorldMatrix(true, false);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', src.geometry.attributes.position.clone());
      g.setAttribute('normal', src.geometry.attributes.normal.clone());
      if (src.geometry.attributes.aLimb) g.setAttribute('aLimb', src.geometry.attributes.aLimb);
      if (src.geometry.index) g.setIndex((src.geometry.userData.fullIndex || src.geometry.index).clone());
      g.applyMatrix4(src.matrixWorld);
      const a = g.attributes.position.array, n = g.attributes.normal.array;
      for (let i = 0; i < a.length; i++) a[i] += n[i] * (part === 3 ? 0.0035 : PAD);
      g.setAttribute('aPart', new THREE.BufferAttribute(new Float32Array(a.length / 3).fill(part), 1));
      const m = new THREE.Mesh(g, mat); m.renderOrder = 6; m.userData.part = part;
      group.add(m); meshes.push(m);
    }
    return { mat, meshes, torso: meshes.filter((m) => m.userData.part === 0) };
  }

  // ---------------- размеры головы и поверхность тела ----------------
  function measure() {
    let hw = 0, z0 = 9, z1 = -9, top = 0;
    const v = new THREE.Vector3();
    for (const m of bare) {
      const p = m.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld);
        if (v.y < 1.69) continue;
        hw = Math.max(hw, Math.abs(v.x)); z0 = Math.min(z0, v.z); z1 = Math.max(z1, v.z); top = Math.max(top, v.y);
      }
    }
    return { hw, hd: (z1 - z0) / 2, cz: (z0 + z1) / 2, top };
  }
  const ray = new THREE.Raycaster();
  function surf(x, y, dir = 1, list = bare) {
    ray.set(new THREE.Vector3(x, y, dir), new THREE.Vector3(0, 0, -dir)); ray.far = 1;
    const h = ray.intersectObjects(list, false)[0];
    return h ? h.point.z : 0.08 * dir;
  }

  const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.45, envMapIntensity: 0.5, side: THREE.DoubleSide, ...o });
  const put = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.renderOrder = 7; hats.add(m); return m; };
  const Y0 = 1.694;
  // тело вращения, растянутое по форме головы; радиусы — в долях головы, высоты — в метрах
  function lathe(pts, mat, y = Y0) {
    const m = put(new THREE.LatheGeometry(pts.map(([r, h]) => new THREE.Vector2(r, h)), 56), mat, 0, y, head.cz);
    m.scale.set(head.hw, 1, head.hd);
    return m;
  }
  const visor = (color, y, w = 0.9, len = 0.05) => {
    const g = new THREE.SphereGeometry(1, 32, 12);
    const m = put(g, std(color, { roughness: 0.3 }), 0, y, head.cz + head.hd + len * 0.35);
    m.scale.set(head.hw * w, 0.004, len); m.rotation.x = 0.22;
  };
  const H = () => head.top - Y0;
  const DOME = (h, b = 1.14) => [[b, 0], [b, h * 0.2], [b * 0.96, h * 0.45], [b * 0.82, h * 0.72], [b * 0.55, h * 0.92], [b * 0.25, h], [0, h * 1.01]];

  const HATS = {
    none() {},
    helmet(l) {
      const h = H() + 0.028, m = std(l.hatColor);
      lathe(DOME(h), m);
      lathe([[1.1, 0.008], [1.3, 0.002], [1.31, -0.002], [1.1, 0.002]], m);
      visor(l.hatColor, Y0 + 0.002, 0.95, 0.045);
      for (const x of [-0.02, 0, 0.02]) { const r = put(new THREE.TorusGeometry(1, 0.035, 6, 30, Math.PI), m, x, Y0 + h * 0.25, head.cz); r.rotation.y = Math.PI / 2; r.scale.set(head.hd * 1.0, h * 0.77, 0.1); }
    },
    fire() {
      const h = H() + 0.032, red = std('#c81e1e', { roughness: 0.25 }), gold = std('#e8c22e', { metalness: 0.5, roughness: 0.3 });
      lathe(DOME(h, 1.16), red);
      const b = lathe([[1.12, 0.01], [1.36, -0.004], [1.37, -0.009], [1.12, 0.003]], red); b.position.z -= 0.008;
      const c = put(new THREE.TorusGeometry(1, 0.06, 8, 40, Math.PI), gold, 0, Y0 + h * 0.2, head.cz); c.rotation.y = Math.PI / 2; c.scale.set(head.hd * 1.12, h * 0.86, 0.09);
      const s = put(new THREE.CylinderGeometry(0.021, 0.017, 0.006, 6), gold, 0, Y0 + h * 0.42, head.cz + head.hd * 1.13); s.rotation.x = Math.PI / 2 - 0.2;
    },
    police() {
      const navy = std('#16264a', { roughness: 0.8 }), gold = std('#e0b83a', { metalness: 0.6, roughness: 0.3 });
      const h = H() + 0.016;
      lathe([[1.08, 0], [1.09, h * 0.45]], std('#0c1226', { roughness: 0.8 }));
      lathe([[1.09, h * 0.45], [1.42, h * 0.8], [1.43, h * 0.9], [1.2, h * 1.02], [0, h * 1.12]], navy);
      lathe([[1.1, h * 0.42], [1.105, h * 0.5]], gold);
      visor('#0b0d12', Y0 + 0.002, 0.9, 0.05);
      put(new THREE.SphereGeometry(0.011, 16, 12), gold, 0, Y0 + h * 0.62, head.cz + head.hd * 1.22).scale.z = 0.4;
    },
    cap(l) {
      lathe(DOME(H() + 0.014, 1.09), std(l.hatColor, { roughness: 0.85 }));
      visor(l.hatColor, Y0 + 0.004, 0.85, 0.065);
      put(new THREE.SphereGeometry(0.005, 12, 8), std(l.hatColor), 0, head.top + 0.015, head.cz);
    },
    toque() {
      const w = std('#f7f7f5', { roughness: 0.9 });
      lathe([[1.08, 0], [1.08, 0.062]], w);
      lathe([[1.08, 0.06], [1.32, 0.085], [1.42, 0.115], [1.32, 0.145], [0.95, 0.162], [0.4, 0.168], [0, 0.168]], w);
    },
    fedora(l) {
      const m = std(l.hatColor, { roughness: 0.85 }), h = H() + 0.035;
      lathe([[1.1, 0], [1.12, h * 0.3], [1.02, h * 0.8], [0.85, h], [0.5, h * 0.97], [0, h * 0.9]], m);
      lathe([[1.1, 0.008], [1.62, 0.004], [1.66, 0.008], [1.1, 0.002]], m);
      lathe([[1.115, 0.006], [1.135, h * 0.24]], std('#f4f1ea'));
    },
    santa() {
      const m = std('#c3201f', { roughness: 0.9 }), w = std('#ffffff', { roughness: 1 }), h = H();
      lathe([[1.12, 0.004], [1.14, h * 0.5], [1.0, h * 0.95], [0.72, h * 1.3], [0.42, h * 1.6], [0.16, h * 1.8], [0, h * 1.84]], m);
      lathe([[1.1, -0.006], [1.25, 0.002], [1.29, 0.016], [1.25, 0.03], [1.1, 0.036]], w);
      put(new THREE.SphereGeometry(0.024, 20, 14), w, 0, Y0 + h * 1.88, head.cz);
    },
    papakha() {
      const m = std('#2a2522', { roughness: 1 }), h = H() + 0.05;
      lathe([[1.14, -0.004], [1.24, h * 0.1], [1.26, h * 0.5], [1.22, h * 0.9], [1.0, h], [0, h * 0.97]], m);
    },
    takiya(l) {
      const h = H() + 0.016, gold = std('#e0b83a', { metalness: 0.4, roughness: 0.4 });
      lathe([[1.1, 0.004], [1.11, h * 0.6], [1.0, h * 0.9], [0.6, h], [0, h * 1.03]], std(l.hatColor, { roughness: 0.8 }));
      lathe([[1.115, 0.008], [1.12, h * 0.16]], gold); lathe([[1.12, h * 0.46], [1.12, h * 0.54]], gold);
    },
    phones() {
      const d = std('#1f2430'), a = std('#8b5cf6'), r = head.hw + 0.016;
      const band = put(new THREE.TorusGeometry(1, 0.06, 10, 40, Math.PI), d, 0, 1.65, head.cz - 0.005); band.scale.set(r, head.top - 1.65 + 0.022, 0.12);
      for (const s of [-1, 1]) {
        put(new THREE.CylinderGeometry(0.03, 0.034, 0.022, 28), d, s * r, 1.645, head.cz - 0.005).rotation.z = Math.PI / 2;
        put(new THREE.CylinderGeometry(0.022, 0.022, 0.004, 24), a, s * (r + 0.013), 1.645, head.cz - 0.005).rotation.z = Math.PI / 2;
      }
    },
    space(l) {
      const w = std('#eef1f5');
      const g = put(new THREE.SphereGeometry(0.162, 48, 32), new THREE.MeshPhysicalMaterial({ color: '#bfe3ff', transparent: true, opacity: 0.2, roughness: 0.05, clearcoat: 1, depthWrite: false }), 0, 1.645, 0); g.renderOrder = 20;
      const c = put(new THREE.TorusGeometry(0.118, 0.016, 14, 48), w, 0, 1.5, -0.01); c.rotation.x = Math.PI / 2; c.scale.y = 0.95;
      const z = surf(0, 1.2, -1) - 0.075, p = put(new THREE.BoxGeometry(0.27, 0.42, 0.12), std(l.pack), 0, 1.23, z);
      for (const y of [-0.1, 0.02]) put(new THREE.BoxGeometry(0.2, 0.012, 0.004), std('#8d97a5'), 0, 1.23 + y, z - 0.062);
      return p;
    },
    diver() {
      lathe(DOME(H() + 0.01, 1.07), std('#15181d', { roughness: 0.9 }));
      const z = surf(0, 1.67), m = put(new THREE.TorusGeometry(1, 0.13, 12, 48), std('#14b8a6'), 0, 1.655, z + 0.004); m.scale.set(0.054, 0.032, 0.09);
      const g = put(new THREE.SphereGeometry(1, 32, 16), new THREE.MeshPhysicalMaterial({ color: '#9be7ff', transparent: true, opacity: 0.3, roughness: 0.05, depthWrite: false }), 0, 1.655, z + 0.006); g.scale.set(0.05, 0.029, 0.01);
      const r = put(new THREE.CylinderGeometry(0.023, 0.023, 0.026, 28), std('#22262d'), 0, 1.588, surf(0, 1.588) + 0.012); r.rotation.x = Math.PI / 2;
      hose([[0.015, 1.585, surf(0, 1.588) + 0.015], [0.11, 1.56, 0.07], [0.14, 1.5, -0.04], [0.05, 1.46, -0.15]], 0.006, '#22262d');
    },
  };
  function hose(pts, r, color) {
    return put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 48, r, 10), std(color));
  }
  function tank(color) {
    const z = surf(0, 1.2, -1) - 0.072;
    put(new THREE.CapsuleGeometry(0.058, 0.34, 10, 28), std(color, { roughness: 0.3 }), 0, 1.2, z);
    put(new THREE.CylinderGeometry(0.016, 0.02, 0.05, 16), std('#4b5563', { metalness: 0.6 }), 0, 1.455, z);
    for (const s of [-1, 1]) hose([[s * 0.045, 1.08, z + 0.03], [s * 0.1, 1.42, surf(s * 0.1, 1.4, -1) - 0.018], [s * 0.1, 1.458, -0.02], [s * 0.1, 1.36, surf(s * 0.1, 1.36) + 0.016], [s * 0.1, 1.2, surf(s * 0.1, 1.2) + 0.016], [s * 0.13, 1.06, surf(s * 0.13, 1.06) + 0.012]], 0.01, '#1b1d22');
  }
  // фартук ниже пояса — полотно, а не вторая кожа
  function apron(color) {
    const g = new THREE.CylinderGeometry(1, 1.12, 0.36, 40, 6, true, -1.05, 2.1);
    const m = put(g, std(color, { roughness: 0.9 }), 0, 0.805, 0);
    m.scale.set(0.175, 1, surf(0, 0.9) + PAD + 0.012); m.userData.cloth = true;
    const t = put(new THREE.TorusGeometry(1, 0.035, 8, 60), std('#c9c9c4', { roughness: 0.9 }), 0, 0.985, 0.0);
    t.rotation.x = Math.PI / 2; t.scale.set(0.165, surf(0, 0.985) + PAD + 0.006, 0.12); t.userData.cloth = true;
  }
  // маски: полная с баллоном, респиратор, медицинская
  function mask(type) {
    const tip = surf(0, 1.613);
    if (type === 'full') {
      const glass = new THREE.MeshPhysicalMaterial({ color: '#bfe3ff', transparent: true, opacity: 0.22, roughness: 0.05, clearcoat: 1, depthWrite: false });
      const s = put(new THREE.SphereGeometry(1, 40, 24, 0, Math.PI * 2, 0, Math.PI / 2), glass, 0, 1.63, tip - 0.036); s.rotation.x = Math.PI / 2; s.scale.set(0.064, 0.062, 0.07); s.renderOrder = 20;
      const r = put(new THREE.TorusGeometry(1, 0.085, 12, 48), std('#15171c', { roughness: 0.8 }), 0, 1.63, tip - 0.036); r.scale.set(0.064, 0.07, 0.17);
      const v = put(new THREE.CylinderGeometry(0.02, 0.023, 0.026, 28), std('#23262d'), 0, 1.585, tip + 0.012); v.rotation.x = Math.PI / 2;
      hose([[0, 1.578, tip + 0.02], [0.05, 1.52, tip + 0.03], [0.1, 1.43, 0.1], [0.1, 1.36, surf(0.1, 1.36) + 0.022]], 0.008, '#15171c');
      hose([[-0.064, 1.63, tip - 0.04], [-(head.hw + 0.012), 1.637, 0.035], [-(head.hw + 0.012), 1.64, head.cz], [0, 1.645, head.cz - head.hd - 0.014], [head.hw + 0.012, 1.64, head.cz], [head.hw + 0.012, 1.637, 0.035], [0.064, 1.63, tip - 0.04]], 0.004, '#15171c');
    } else {
      const half = type === 'half', m = std(half ? '#e5e7eb' : '#9fd3ee', { roughness: 0.9 });
      const s = put(new THREE.SphereGeometry(1, 36, 20, 0, Math.PI * 2, 0, Math.PI / 2), m, 0, 1.596, tip - 0.034); s.rotation.x = Math.PI / 2; s.scale.set(half ? 0.038 : 0.046, half ? 0.054 : 0.05, 0.034);
      if (half) for (const q of [-1, 1]) { const f = put(new THREE.CylinderGeometry(0.018, 0.018, 0.016, 28), std('#d9488b'), q * 0.032, 1.585, tip + 0.002); f.rotation.x = Math.PI / 2; f.rotation.z = -q * 0.6; }
      for (const q of [-1, 1]) hose([[q * 0.034, 1.602, tip - 0.032], [q * 0.066, 1.625, 0.04], [q * (head.hw + 0.004), 1.645, head.cz]], 0.0016, half ? '#6b7280' : '#f1f5f9');
    }
  }
  function glasses() {
    const fr = std('#20242c', { roughness: 0.3 });
    const z = Math.max(surf(0.034, 1.655), surf(0.05, 1.655), surf(0.018, 1.655)) + 0.007;
    for (const s of [-1, 1]) {
      const t = put(new THREE.TorusGeometry(1, 0.09, 10, 40), fr, s * 0.033, 1.655, z - 0.002); t.scale.set(0.024, 0.019, 0.02); t.rotation.y = s * 0.16;
      hose([[s * 0.056, 1.66, z - 0.005], [s * (head.hw + 0.004), 1.662, z - 0.05], [s * (head.hw + 0.004), 1.655, head.cz - 0.005]], 0.0016, '#20242c');
    }
    hose([[-0.011, 1.658, z], [0, 1.662, z + 0.003], [0.011, 1.658, z]], 0.0018, '#20242c');
  }
  function stetho() {
    const f = (x, y) => surf(x, y) + PAD + 0.006;
    hose([[-0.075, 1.47, -0.045], [-0.085, 1.462, 0.0], [-0.07, 1.4, f(-0.07, 1.4)], [-0.04, 1.3, f(-0.04, 1.3)], [0, 1.262, f(0, 1.262)], [0.04, 1.3, f(0.04, 1.3)], [0.07, 1.4, f(0.07, 1.4)], [0.085, 1.462, 0.0], [0.075, 1.47, -0.045]], 0.0045, '#1f2937');
    hose([[0, 1.262, f(0, 1.262)], [0.003, 1.21, f(0, 1.21)], [0, 1.17, f(0, 1.17)]], 0.0045, '#1f2937');
    put(new THREE.CylinderGeometry(0.018, 0.018, 0.009, 28), std('#cbd5e1', { metalness: 0.7, roughness: 0.25 }), 0, 1.155, f(0, 1.155)).rotation.x = Math.PI / 2;
  }
  function lamp() {
    const z = head.cz + head.hd * 1.14, y = Y0 + 0.042;
    put(new THREE.CylinderGeometry(0.017, 0.014, 0.022, 24), std('#22262d'), 0, y, z + 0.006).rotation.x = Math.PI / 2;
    put(new THREE.CylinderGeometry(0.0135, 0.0135, 0.003, 24), std('#fff7d6', { emissive: '#ffe9a0', emissiveIntensity: 1.6 }), 0, y, z + 0.018).rotation.x = Math.PI / 2;
  }

  // ---------------- надеть / снять ----------------
  const [shirtM, shortsM, shoeM, soleM, laceM, sockM] = body.clothMats;
  const under = [soleM, laceM, sockM], under0 = under.map((m) => m.color.clone());
  const shoe0 = shoeM.color.clone();
  const own = []; body.clothes.traverse((m) => { if (m.isMesh && (m.material === shirtM || m.material === shortsM)) own.push(m); });
  function clearHats() {
    for (const m of [...hats.children]) { hats.remove(m); m.geometry.dispose(); m.material.dispose(); }
  }
  let regal = null, belly = 0;
  const vec = (name, c, w) => { const v = u[name].value; if (!c) return v.set(0, 0, 0, 0); const q = new THREE.Color(c); v.set(q.r, q.g, q.b, w); };
  let worn = '';
  function wear(l, o = {}) {
    const key = `${o.mask || ''}|${!!o.noHat}|${o.hero ? o.hero.id : ''}`;
    if (l === look && key === worn) return;
    look = l; worn = key; WORN.value = 0;
    clearHats();
    group.visible = !!l;
    for (const m of own) m.visible = !l;
    shoeM.color.copy(shoe0); under.forEach((m, i) => m.color.copy(under0[i]));
    hatY.value = l && !o.noHat && !['none', 'phones', 'space', 'diadem', 'laurel', 'headband', 'curls'].includes(l.hat) ? Y0 + 0.012 : 9;
    if (!l) return;
    if (!kit) { kit = buildUniform(); head = measure(); }
    u.uTop.value.set(l.top); u.uBottom.value.set(l.bottom);
    u.uStripe.value.set(l.stripe || '#fff'); u.uVest.value.set(l.vest || '#000'); u.uApron.value.set(l.apron || '#fff'); u.uTie.value.set(l.tie || '#000');
    u.uOn.value.set(l.stripe ? 1 : 0, l.vest ? 1 : 0, l.apron ? 1 : 0, l.tie ? 1 : 0);
    shoeM.color.set(l.shoes);
    vec('uOpen', l.open && l.open[0], l.open && l.open[1]); vec('uBoot', l.boots && l.boots[0], l.boots && l.boots[1]);
    vec('uCollar', l.collar, 1); vec('uCuff', l.cuff, 1); vec('uSash', l.sash, 1); vec('uSleeve', l.sleeve, 1);
    vec('uKit', l.kit && l.kit[0], l.kit && l.kit[1]); vec('uNum', l.num && l.numC, 1); vec('uSock', l.sock, 0.43);
    if (l.num) drawNumber(l.num, l.label);
    u.uFx.value.set(o.hero ? 1.502 : 0, l.bare ? l.bare[0] : 0, l.bare ? l.bare[1] : 0, l.metal || 0);
    u.uHem.value = l.skirt ? l.skirt[1] : 0;
    if (o.hero) under.forEach((m, i) => m.color.set(l.shoes).multiplyScalar(i ? 0.8 : 0.55));
    belly = u.uBelly.value = o.hero && o.hero.belly || 0;
    if (o.hero && !regal) regal = initRegalia({ put, lathe, std, surf, hose, Y0, headMesh: bare.find((m) => m.userData.part === 'Голова и лицо'), get: () => ({ head, belly, body: bare }) });
    if (!o.noHat) (HATS[l.hat] || regal.HATS[l.hat])(l);
    if (o.hero) regal.dress(l, o.hero);
    if (o.mask) mask(o.mask);
    const gl = l.gloves ? new THREE.Color(l.gloves) : { r: -1, g: 0, b: 0 };
    u.uGlove.value.set(gl.r, gl.g, gl.b);
    if (l.apron) apron(l.apron);
    if (l.tank) tank(l.tank);
    if (l.glasses) glasses();
    if (l.stetho) stetho();
    if (l.lamp && !o.noHat) lamp();
  }
  // форма исчезает вместе с обычной одеждой, когда открыты внутренние слои
  function update(inside) {
    group.visible = !!look && !inside;
    WORN.value = 0;
    if (!look) return;
    const op = state.clothFade > 0.07 ? state.clothFade : 0;
    for (const m of kit.meshes) m.visible = op > 0;
    for (const m of hats.children) if (m.userData.cloth) m.visible = op > 0.5;
    WORN.value = group.visible && op > 0.95 ? (look.bare ? 2 : 1) : 0;
    kit.mat.opacity = op;
    kit.mat.depthWrite = op > 0.5;
  }
  // тело сменило форму (мужчина ↔ женщина): у каждого свой костюм, снятый по мерке
  const kits = {}; let who = 'm';
  function refit(sex) {
    if (kit) { kits[who] = [kit, head]; for (const m of kit.meshes) group.remove(m); }
    who = sex; [kit, head] = kits[sex] || [null, null];
    if (kit) for (const m of kit.meshes) group.add(m);
  }
  group.visible = false;
  return { refit, wear, update, group, get look() { return look; } };
}
