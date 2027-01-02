// =============================================================
//  look.js — вид модели: мелкий рельеф и окраска тканей, студийный
//  свет, тени, подиум и «рентген‑линза».
//  Рисунки (поры, волокна, дольки, ткань) считаются при запуске —
//  готовых картинок в проекте нет. В шейдере они накладываются с трёх
//  сторон по координатам точки, поэтому швов и растяжений не бывает.
// =============================================================
import * as THREE from 'three';
import { rng } from './geometry.js';

const N = 256;
// ---------------- бесшовные рисунки ----------------
function grid(n, seed) { const r = rng(seed), a = new Float32Array(n * n); for (let i = 0; i < a.length; i++) a[i] = r(); return a; }
function pnoise(nx, ny, seed) { // плавный шум, повторяется по краям
  const r = rng(seed), g = new Float32Array(nx * ny).map(() => r()), f = (t) => t * t * (3 - 2 * t);
  return (u, v) => {
    const x = u * nx, y = v * ny, i = Math.floor(x), j = Math.floor(y), a = f(x - i), b = f(y - j);
    const q = (p, s) => g[((j + s) % ny + ny) % ny * nx + ((i + p) % nx + nx) % nx];
    return (q(0, 0) * (1 - a) + q(1, 0) * a) * (1 - b) + (q(0, 1) * (1 - a) + q(1, 1) * a) * b;
  };
}
function fbmP(n, seed, oct = 4, ky = 1) { const L = []; for (let o = 0; o < oct; o++) L.push(pnoise(n << o, Math.max(1, Math.round((n << o) * ky)), seed + o * 17)); return (u, v) => { let s = 0, a = 0.5; for (const f of L) { s += a * f(u, v); a *= 0.5; } return s; }; }
function worley(n, seed) { // ячейки: расстояние до границы соседней и номер ячейки
  const gx = grid(n, seed), gy = grid(n, seed + 1), gc = grid(n, seed + 2);
  let lu = -1, lv = -1, last = null; // рисунок спрашивает одну и ту же точку по нескольку раз
  return (u, v) => {
    if (u === lu && v === lv) return last;
    lu = u; lv = v;
    const x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y);
    let a = 9, b = 9, c = 0;
    for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) {
      const k = ((j + q) % n + n) % n * n + ((i + p) % n + n) % n, dx = i + p + gx[k] - x, dy = j + q + gy[k] - y, d = Math.sqrt(dx * dx + dy * dy);
      if (d < a) { b = a; a = d; c = gc[k]; } else if (d < b) b = d;
    }
    return (last = [b - a, a, c]);
  };
}
// h(u,v) — высота, m(u,v) — маска цвета → текстура: наклон по u и v, высота, маска.
// Считается по строкам: yield — место, где можно прерваться и дать нарисовать кадр
function* detail(h, m) {
  const H = new Float32Array(N * N), d = new Uint8Array(N * N * 4);
  let lo = 1e9, hi = -1e9, gm = 0;
  for (let j = 0; j < N; j++) { for (let i = 0; i < N; i++) { const v = h(i / N, j / N); H[j * N + i] = v; lo = Math.min(lo, v); hi = Math.max(hi, v); } if (j % 8 === 7) yield; }
  const G = new Float32Array(N * N * 2), M = N - 1;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const a = H[j * N + ((i + 1) & M)] - H[j * N + ((i - 1) & M)], b = H[((j + 1) & M) * N + i] - H[((j - 1) & M) * N + i];
    G[(j * N + i) * 2] = a; G[(j * N + i) * 2 + 1] = b; gm += a * a + b * b;
  }
  const k = 40 / Math.sqrt(gm / (N * N)); // средний наклон одинаков у всех рисунков
  for (let i = 0; i < N * N; i++) {
    if (i % 2048 === 2047) yield;
    d[i * 4] = Math.max(0, Math.min(255, 128 + G[i * 2] * k)); d[i * 4 + 1] = Math.max(0, Math.min(255, 128 + G[i * 2 + 1] * k));
    d[i * 4 + 2] = 255 * (H[i] - lo) / (hi - lo || 1); d[i * 4 + 3] = 255 * Math.max(0, Math.min(1, m((i % N) / N, Math.floor(i / N) / N)));
  }
  const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}
const st = THREE.MathUtils.smoothstep;
const TEX = {
  skin() { const a = worley(26, 3), b = worley(11, 8), n = fbmP(5, 21), m = fbmP(3, 40); return detail((u, v) => st(a(u, v)[0], 0, 0.28) * 0.7 + st(b(u, v)[0], 0, 0.12) * 0.5 - (b(u, v)[1] < 0.1 ? 0.6 : 0) + n(u, v) * 0.5, (u, v) => m(u, v)); },
  wet() { const n = fbmP(4, 5), r1 = fbmP(3, 60), r2 = fbmP(7, 77), v = (u, w) => { const a = 1 - Math.abs(r1(u, w) - 0.47) * 22, b = 1 - Math.abs(r2(u, w) - 0.47) * 16; return Math.max(0, a, b * 0.6); }; return detail((u, w) => n(u, w) + 0.1 * v(u, w), v); },
  cell() { const a = worley(9, 12), b = worley(30, 14), n = fbmP(6, 31); return detail((u, v) => st(a(u, v)[0], 0, 0.22) * 0.6 + st(b(u, v)[0], 0, 0.3) * 0.25 + n(u, v) * 0.3, (u, v) => 0.65 * (1 - st(a(u, v)[0], 0, 0.16)) + 0.35 * a(u, v)[2]); },
  bone() { const n = fbmP(5, 9), p = worley(20, 44), s = fbmP(3, 71); return detail((u, v) => n(u, v) * 1.2 - (p(u, v)[1] < 0.2 && p(u, v)[2] > 0.6 ? 0.35 : 0), (u, v) => st(s(u, v), 0.42, 0.62)); },
  cloth() { const n = fbmP(4, 90), g = rng(5), j = grid(64, 6); return detail((u, v) => { const a = u * 32, b = v * 32, q = Math.floor(b); return Math.abs(Math.sin(Math.PI * a)) * 0.8 + 0.5 * Math.sin(2 * Math.PI * (b + Math.abs((a % 1) - 0.5))) + 0.15 * j[(q % 64) * 64 + Math.floor(u * 64) % 64]; }, (u, v) => n(u, v)); },
  fiber() { const a = pnoise(2, 90, 11), b = pnoise(3, 26, 12), c = pnoise(5, 210 >> 1, 13), m = fbmP(3, 15, 3, 3); return detail((u, v) => a(u, v) * 0.9 + st(b(u, v), 0.25, 0.7) * 1.1 + c(u, v) * 0.4, (u, v) => m(u, v)); },
};
const cache = {}, started = {};
let aniso = 4;
const step = (k) => { const r = (started[k] ||= TEX[k]()).next(); if (r.done) { cache[k] = r.value; r.value.anisotropy = aniso; } };
const tex = (k) => { while (!cache[k]) step(k); return cache[k]; };
export const setAniso = (n) => { aniso = n; for (const t of Object.values(cache)) if (t.anisotropy !== n) { t.anisotropy = n; t.needsUpdate = true; } };
// На заставке видны только кожа и ткань. Остальные рисунки (кости, мышцы, органы) готовятся понемногу,
// по 3 мс за раз, уже после её появления; если орган открыли раньше — рисунок досчитается сразу
export function restOfTextures() {
  const t = performance.now(), k = Object.keys(TEX).find((q) => !cache[q]);
  if (!k) return;
  while (!cache[k] && performance.now() - t < 3) step(k);
  setTimeout(restOfTextures, 40);
}

// ---------------- общие части шейдера ----------------
const FRAG = `
varying vec3 vDP; varying vec3 vDN; varying vec2 vDU;
uniform sampler2D uDet; uniform float uDetS, uDetB;
uniform vec3 uLens; uniform float uLensMe;
vec4 dt = vec4(0.0); vec2 dSlope = vec2(0.0);
void detailAt() {
#if defined(LITE) && !defined(DET_UV)
  // простая графика: один рисунок с главной стороны, без рельефа
  vec3 w = abs(vDN); vec3 p = vDP * uDetS;
  dt = texture2D(uDet, w.x > w.y && w.x > w.z ? p.zy : w.y > w.z ? p.xz : p.xy);
#elif defined(DET_UV)
  vec4 a = texture2D(uDet, vDU * vec2(1.0, 3.0));
  vec2 g = (a.xy - 0.502) * vec2(1.0, 3.0);
  dSlope = uDetB * vec2(dot(g, dFdx(vDU)), dot(g, dFdy(vDU)));
  dt = a;
#else
  vec3 w = abs(normalize(vDN)); w = w * w * w; w /= w.x + w.y + w.z;
  vec3 p = vDP * uDetS;
  vec4 a = texture2D(uDet, p.zy), b = texture2D(uDet, p.xz), c = texture2D(uDet, p.xy);
  vec3 g = w.x * vec3(0.0, a.y - 0.502, a.x - 0.502) + w.y * vec3(b.x - 0.502, 0.0, b.y - 0.502) + w.z * vec3(c.x - 0.502, c.y - 0.502, 0.0);
  dSlope = uDetB * vec2(dot(g, dFdx(vDP)), dot(g, dFdy(vDP)));
  dt = w.x * a + w.y * b + w.z * c;
#endif
}
vec3 bumpN(vec3 n, float fd) {
#ifdef LITE
  return n;
#endif
  vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, n), r2 = cross(n, sx);
  float det = dot(sx, r1) * fd;
  return normalize(abs(det) * n - sign(det) * (dSlope.x * r1 + dSlope.y * r2));
}`;
const LENS = 'if (uLensMe != 0.0) { float ld = distance(gl_FragCoord.xy, uLens.xy); if (uLensMe < 0.0 ? ld < uLens.z : ld > uLens.z) discard; }\n';
// свет, прошедший под кожей: граница тени мягкая и тёплая
const SSS = THREE.ShaderChunk.lights_physical_pars_fragment.replace('reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );',
  `vec3 wrapL = vec3(0.34, 0.13, 0.07);
	vec3 soft = saturate((dot(geometryNormal, directLight.direction) + wrapL) / (1.0 + wrapL));
	reflectedLight.directDiffuse += soft * soft * directLight.color * BRDF_Lambert( material.diffuseColor );`);

// рисунок, размер плитки (м), сила рельефа, окраска
const VEIN = (k) => `diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.72, 0.26, 0.28), dt.a * ${k.toFixed(2)}); diffuseColor.rgb *= 0.86 + 0.3 * dt.b;`;
const KIND = {
  skin: ['skin', 0.03, 0.42, `{
  float m = texture2D(uDet, vRest.xy * 2.3 + vRest.z).a, ax = abs(vRest.x), y = vRest.y;
  diffuseColor.rgb *= 0.93 + 0.12 * dt.b;
  float red = smoothstep(0.35, 0.75, m) * 0.35;
  red += 0.7 * exp(-pow((y - 0.497) / 0.035, 2.0)) * step(0.0, vRest.z) + 0.7 * exp(-pow((y - 1.112) / 0.028, 2.0)) * step(0.19, ax) * step(vRest.z, -0.03);
  red += 0.55 * smoothstep(0.80, 0.70, y) * step(0.235, ax) + 0.45 * smoothstep(0.06, 0.01, y) + 0.3 * exp(-pow((y - 1.45) / 0.05, 2.0)) * step(0.02, vRest.z);
  if (y > 1.5) red += 0.32 * exp(-(pow((ax - 0.043) / 0.017, 2.0) + pow((y - 1.618) / 0.014, 2.0))) * step(0.03, vRest.z) + 0.3 * exp(-(pow(ax / 0.014, 2.0) + pow((y - 1.622) / 0.011, 2.0))) * step(0.08, vRest.z);
  diffuseColor.rgb *= mix(vec3(1.0), vec3(1.04, 0.80, 0.77), min(red, 1.0));
}`],
  muscle: ['fiber', 0, 0.02, `diffuseColor.rgb *= vec3(0.5, 0.42, 0.42) + vec3(0.42, 0.5, 0.5) * dt.b; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.05, 0.72, 0.68), dt.a * 0.5);
if (vDU.x < 2.0) { float e = min(vDU.x, 1.0 - vDU.x); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.74, 0.63, 0.53) * (0.75 + 0.35 * dt.b), 0.8 * smoothstep(0.11, 0.0, e + 0.05 * (dt.b - 0.5))); }`],
  bone: ['bone', 0.05, 0.5, 'diffuseColor.rgb *= 0.84 + 0.26 * dt.b; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.88, 0.74, 0.55), dt.a * 0.55);'],
  organ: ['wet', 0.06, 0.5, VEIN(0.45)],
  heart: ['wet', 0.05, 0.6, VEIN(0.8)],
  brain: ['wet', 0.055, 0.35, VEIN(0.6)],
  lobes: ['cell', 0.034, 0.25, 'diffuseColor.rgb *= 0.9 + 0.18 * dt.b; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.62, 0.48, 0.54), dt.a * 0.28);'],
  smooth: ['wet', 0.07, 0.35, 'diffuseColor.rgb *= 0.88 + 0.24 * dt.b;'],
  cloth: ['cloth', 0.05, 0.75, 'diffuseColor.rgb *= (0.8 + 0.24 * dt.b) * (0.86 + 0.3 * dt.a); diffuseColor.rgb += diffuseColor.rgb * 0.7 * pow(1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition))), 3.0);'],
  plain: ['skin', 0.02, 0, ''],
};
const ORGAN = { heart: 'heart', brain: 'brain', lungR: 'lobes', lungL: 'lobes', liver: 'smooth', spleen: 'smooth', kidneyR: 'smooth', kidneyL: 'smooth', pancreas: 'lobes', thyroid: 'lobes', adrenals: 'lobes' };
const lens = { value: new THREE.Vector3(-1e4, -1e4, 0) };

export function dress(m, kind) {
  if (!m || m.userData.lens) return;
  m.userData.lens = { value: 0 };
  m.forceSinglePass = true; // прозрачное двустороннее — за один проход, а не за два
  const own = KIND[kind] ? kind : null, [t, size, bump, code] = KIND[own || 'plain'];
  const prev = m.onBeforeCompile, key = m.customProgramCacheKey();
  const U = own ? { uDet: { get value() { return tex(t); } }, uDetS: { value: size ? 1 / size : 1 }, uDetB: { value: bump } } : {};
  if (own === 'muscle') { m.map = null; m.defines = { ...m.defines, DET_UV: '' }; }
  m.onBeforeCompile = function (sh, r) {
    prev.call(this, sh, r);
    Object.assign(sh.uniforms, U, { uLens: lens, uLensMe: m.userData.lens });
    if (!own) {
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uLens; uniform float uLensMe;').replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + LENS);
      return;
    }
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vDP; varying vec3 vDN; varying vec2 vDU;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvDP = ${own === 'skin' ? 'aRest' : 'position'}; vDN = normal; vDU = uv;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>' + FRAG)
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + LENS)
      .replace('#include <color_fragment>', '#include <color_fragment>\ndetailAt();\n' + code)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = bumpN(normal, faceDirection);')
      .replace('#include <clearcoat_normal_fragment_maps>', '#include <clearcoat_normal_fragment_maps>\n#ifdef USE_CLEARCOAT\nclearcoatNormal = normalize(mix(clearcoatNormal, normal, 0.6));\n#endif');
    if (own === 'skin') sh.fragmentShader = sh.fragmentShader.replace('#include <lights_physical_pars_fragment>', SSS);
  };
  m.customProgramCacheKey = () => key + '|look-' + (own || 'plain');
  m.needsUpdate = true;
}

// ---------------- студия: окружение, свет, подиум ----------------
export function initStudio(renderer, scene) {
  const env = new THREE.Scene(), box = new THREE.BoxGeometry(1, 1, 1);
  const panel = (c, k, p, s) => { const m = new THREE.Mesh(box, new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) })); m.position.set(...p); m.scale.set(...s); m.lookAt(0, 0, 0); env.add(m); };
  env.add(new THREE.Mesh(new THREE.SphereGeometry(20, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying float h; void main(){ h = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying float h; void main(){ gl_FragColor = vec4(mix(vec3(0.16,0.125,0.105), vec3(0.42,0.5,0.62), smoothstep(-0.6, 0.9, h)), 1.0); }' })));
  panel('#fff1e0', 14, [5, 5, 6], [4.5, 5.5, 0.1]);   // большой мягкий ящик спереди
  panel('#cfe2ff', 7, [-7, 3, 3.5], [2, 7, 0.1]);     // узкая полоса слева
  panel('#9cc4ff', 9, [-4, 4, -7], [3, 6, 0.1]);      // контровой
  panel('#ffd9b8', 5, [6, 2, -6], [2, 6, 0.1]);
  panel('#ffffff', 5, [0, 9, 0], [5, 5, 0.1]);
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(env, 0.02).texture;

  scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x3a2c24, 0.42));
  const key = new THREE.DirectionalLight(0xfff0df, 2.15); key.position.set(1.7, 3.1, 2.7); key.target.position.set(0, 0.85, 0);
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 3.5; key.shadow.bias = -0.0004; key.shadow.normalBias = 0.006;
  Object.assign(key.shadow.camera, { left: -1.15, right: 1.15, top: 1.35, bottom: -1.15, near: 1, far: 7 });
  const rim = new THREE.DirectionalLight(0x9cc3ff, 2.1); rim.position.set(-2, 1.9, -2.4);
  const rim2 = new THREE.DirectionalLight(0xffc79a, 0.9); rim2.position.set(2.4, 1.2, -2);
  const fill = new THREE.DirectionalLight(0xdce8ff, 0.4); fill.position.set(-2.2, 0.8, 1.8);
  scene.add(key, key.target, rim, rim2, fill);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;

  // подиум: тёмный матовый пол с кольцами и мягкой тенью у ног
  const c = document.createElement('canvas'); c.width = c.height = 1024;
  const x = c.getContext('2d'), R = 512, TAU = Math.PI * 2, rad = (r) => r / 1.7 * R;
  const g = x.createRadialGradient(R, R, 0, R, R, R);
  g.addColorStop(0, 'rgba(62,72,88,1)'); g.addColorStop(0.42, 'rgba(38,45,57,0.95)'); g.addColorStop(0.75, 'rgba(26,31,40,0.45)'); g.addColorStop(1, 'rgba(18,20,24,0)');
  x.fillStyle = g; x.fillRect(0, 0, 1024, 1024);
  for (const [r, w, a] of [[0.45, 2, 0.55], [0.62, 5, 0.5], [0.66, 1.5, 0.35], [1.05, 1.5, 0.16]]) { x.strokeStyle = `rgba(110,205,255,${a})`; x.lineWidth = w; x.beginPath(); x.arc(R, R, rad(r), 0, TAU); x.stroke(); }
  x.lineWidth = 2;
  for (let i = 0; i < 72; i++) { const a = i / 72 * TAU, r0 = rad(0.68), r1 = rad(i % 6 ? 0.695 : 0.72); x.strokeStyle = `rgba(140,215,255,${i % 6 ? 0.25 : 0.6})`; x.beginPath(); x.moveTo(R + Math.cos(a) * r0, R + Math.sin(a) * r0); x.lineTo(R + Math.cos(a) * r1, R + Math.sin(a) * r1); x.stroke(); }
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const floor = new THREE.Mesh(new THREE.CircleGeometry(1.7, 72), new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 0.8, metalness: 0, envMapIntensity: 0.25, depthWrite: false }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -0.002; floor.receiveShadow = true; floor.renderOrder = -2;
  scene.add(floor);
  return { floor, key, extra: [rim2, fill] };
}

// ---------------- применить ко всем структурам ----------------
export function initLook({ body, structures }) {
  for (const s of structures.values()) for (const m of s.materials) {
    const k = m.userData.kind;
    dress(m, k === 'skinv' ? 'skin' : k === 'organ' ? ORGAN[s.id] || 'organ' : k);
  }
  body.clothMats.forEach((m, i) => dress(m, i === 3 ? 'plain' : 'cloth'));
  body.root.traverse((o) => { if (o.isMesh) o.receiveShadow = true; });
  body.clothes.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return {
    lens,
    // то, что добавлено позже (форма, шлемы): линза должна видеть и сквозь них
    outer(group, v) { group.traverse((o) => { if (o.material && !o.isSprite) { dress(o.material, o.material.userData.fabric ? 'cloth' : 'plain'); o.material.userData.lens.value = v; o.castShadow = !o.material.transparent || !!o.material.userData.fabric; } }); },
  };
}
