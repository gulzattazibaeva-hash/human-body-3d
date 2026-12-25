// =============================================================
//  cat.js — кот: тело, мех, мышцы, скелет, органы, сосуды, нервы.
//  Смотрит вдоль +z, в 2,2 раза крупнее настоящего, чтобы было видно
//  мелкое. Форма — та же «лепка», что и у человека (sculpt.js).
//  Мягкие органы получаются из человеческих: животом вниз и по размеру
//  кошачьего тела. Кости, сосуды и нервы построены отдельно.
//  buildPet собирает любого четвероногого по описанию (CAT здесь, DOG в
//  dog.js): всё внутреннее задано в осях кота, а S.warp переносит его
//  в тело другого зверя.
// =============================================================
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { smin, smax, ell, chain, mesh, toGeo } from './sculpt.js';
import { varTube, V, rng, fbm, smoothstep } from './geometry.js';
import { dress } from './look.js';
import { poseUniforms, poseCode, touchPoints } from './petpose.js';

// ---------------- форма тела ----------------
const TAIL = [[0, 0.512, -0.385], [0, 0.497, -0.48], [0, 0.44, -0.585], [0, 0.4, -0.69], [0, 0.425, -0.79], [0, 0.5, -0.86], [0, 0.585, -0.87]];
export const tailC = new THREE.CatmullRomCurve3(TAIL.map((p) => V(...p)));
const tailF = chain(Array.from({ length: 23 }, (_, i) => { const t = i / 22, p = tailC.getPointAt(t); return [p.x, p.y, p.z, 0.03 - 0.013 * t]; }));
const neckF = chain([[0, 0.49, 0.2, 0.082], [0, 0.565, 0.3, 0.066], [0, 0.625, 0.375, 0.056]]);
const foreF = chain([[0.058, 0.44, 0.2, 0.052], [0.066, 0.315, 0.158, 0.037], [0.062, 0.2, 0.176, 0.026], [0.06, 0.115, 0.19, 0.0215], [0.06, 0.04, 0.203, 0.0215]]);
const hindF = chain([[0.05, 0.45, -0.305, 0.07], [0.076, 0.3, -0.235, 0.05], [0.074, 0.22, -0.3, 0.031], [0.07, 0.145, -0.362, 0.0215], [0.069, 0.045, -0.335, 0.0205]]);
const paw = (x, y, z, cx, cz) => {
  let d = ell(x, y, z, cx, 0.022, cz, 0.027, 0.0215, 0.037);
  for (const q of [-0.0195, -0.0068, 0.0068, 0.0195]) d = smin(d, ell(x, y, z, cx + q, 0.0165, cz + 0.031 - Math.abs(q) * 0.5, 0.0085, 0.0145, 0.014), 0.006);
  return d;
};
// ear — высота уха, cheek — насколько шире щёки
export function catSDF(X, y, z, ear = 0.088, cheek = 0) {
  const x = Math.abs(X);
  let d = smin(ell(x, y, z, 0, 0.452, 0.135, 0.097, 0.118, 0.2), ell(x, y, z, 0, 0.462, -0.1, 0.09, 0.101, 0.23), 0.06);
  d = smin(d, ell(x, y, z, 0, 0.468, -0.295, 0.085, 0.099, 0.135), 0.06);
  if (z > 0.08) d = smin(d, neckF(x, y, z), 0.05);
  if (z < -0.3) d = smin(d, tailF(x, y, z), 0.022);
  if (y < 0.56) {
    if (z > 0.02) { d = smin(d, foreF(x, y, z), 0.035); if (y < 0.12) d = smin(d, paw(x, y, z, 0.06, 0.216), 0.014); }
    else if (z < -0.05) { d = smin(d, hindF(x, y, z), 0.035); if (y < 0.12) d = smin(d, paw(x, y, z, 0.069, -0.318), 0.014); }
  }
  if (z > 0.27 && y > 0.5) {
    let h = ell(x, y, z, 0, 0.674, 0.42, 0.069, 0.061, 0.073);
    h = smin(h, ell(x, y, z, 0.034 + cheek, 0.648, 0.442, 0.035, 0.033, 0.036), 0.025);
    h = smin(h, ell(x, y, z, 0, 0.657, 0.478, 0.017, 0.019, 0.034), 0.022);
    h = smin(h, ell(x, y, z, 0.0125, 0.6345, 0.494, 0.0185, 0.0155, 0.0205), 0.012);
    h = smin(h, ell(x, y, z, 0, 0.6205, 0.484, 0.015, 0.0125, 0.0185), 0.01);
    // ухо: плоский конус с выемкой спереди
    const ey = (y - 0.712) / ear, ex = x - 0.043 - 0.019 * ey, r = 0.0305 * (1 - ey) ** 0.8 || 0;
    let e = ey > 1 ? Math.hypot(ex, y - 0.712 - ear, z - 0.4) : Math.max(Math.hypot(ex, (z - 0.402) * 1.9) - Math.max(0.003, r), (0.69 - y));
    e = smax(e * 0.75, -ell(x, y, z, 0.053, 0.744, 0.426, 0.0185, 0.034, 0.021), 0.005);
    h = smin(h, e, 0.012);
    h = smax(h, -ell(x, y, z, 0.0325, 0.6795, 0.492, 0.0145, 0.012, 0.012), 0.009); // глазница
    d = smin(d, h, 0.04);
  }
  return d;
}
export const grad = (f, x, y, z) => { const e = 0.002, a = f(x + e, y, z) - f(x - e, y, z), b = f(x, y + e, z) - f(x, y - e, z), c = f(x, y, z + e) - f(x, y, z - e), l = Math.hypot(a, b, c) || 1; return [a / l, b / l, c / l]; };
// всё внутреннее остаётся под шерстью
function fit(g, gap, sdf) {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) for (let k = 0; k < 4; k++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), d = sdf(x, y, z) + gap;
    if (d <= 0) break;
    const n = grad(sdf, x, y, z); p.setXYZ(i, x - n[0] * d, y - n[1] * d, z - n[2] * d);
  }
  return g;
}

// ---------------- окрасы ----------------
const C = (h) => new THREE.Color(h);
const COATS = [
  { id: 'tabby', name: 'Полосатая', dot: '#8d7a62', base: '#8f7b62', dark: '#33291f', light: '#e9dfd0', eye: '#8fae3a' },
  { id: 'red', name: 'Рыжая', dot: '#d98038', base: '#d98a45', dark: '#a8501c', light: '#fbe9d2', eye: '#d79a2b' },
  { id: 'black', nose: '#3a2b2c', name: 'Чёрная', dot: '#26262b', base: '#1b1b1f', dark: '#101013', light: '#222227', eye: '#e2b52e' },
  { id: 'white', name: 'Белая', dot: '#f3f1ec', base: '#f0ede7', dark: '#e6e2da', light: '#fbfaf7', eye: '#5aa7e0' },
  { id: 'siam', nose: '#4a332d', name: 'Сиамская', dot: '#d8c4a6', base: '#dcc9ad', dark: '#3a2a22', light: '#efe3d0', eye: '#4a9be8' },
];
function paintCat(g, coat) {
  const p = g.attributes.position, n = g.attributes.normal, a = new Float32Array(p.count * 3), base = C(coat.base), dark = C(coat.dark), light = C(coat.light), pink = C('#d98f88'), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = Math.abs(p.getX(i)), y = p.getY(i), z = p.getZ(i), w = fbm(x * 14, y * 14, z * 14, 3) - 0.5, tail = z < -0.42 && y > 0.33;
    c.copy(base);
    const head = smoothstep(0.33, 0.39, z) * smoothstep(0.56, 0.6, y);
    if (coat.id === 'siam') {
      const m = Math.max(tail ? smoothstep(-0.42, -0.52, z) : 0, 1 - smoothstep(0.08, 0.24, y), smoothstep(0.735, 0.765, y), head * (1 - smoothstep(0.02, 0.066, Math.hypot(x * 0.9, y - 0.655, (z - 0.5) * 0.6))));
      c.lerp(dark, Math.min(1, m) * 0.93);
    } else {
      let s;
      if (tail) s = Math.sin(z * 78 + y * 40);
      else if (y < 0.33) s = Math.sin(y * 88 + w * 3);
      else if (head > 0.5) s = Math.max(y > 0.69 ? Math.sin(x * 210 + 1.4) : -1, y < 0.68 && z < 0.47 ? Math.sin(y * 200 + z * 90) : -1);
      else s = Math.sin(z * 74 + w * 9 + y * 6);
      let m = smoothstep(0.1, 0.65, s + w * 1.3) * 0.72;
      if (!tail && head < 0.5) m = Math.max(m, smoothstep(0.018, 0.004, x) * smoothstep(0.5, 0.54, y)); // тёмная полоса по спине
      if (tail) m = Math.max(m, smoothstep(0.53, 0.56, y));
      c.lerp(dark, m);
      // светлые живот, грудь, мордочка и «носочки»
      let l = Math.max(smoothstep(-0.55, -0.95, n.getY(i)) * (y > 0.3 && y < 0.5 ? 1 : 0), smoothstep(0.07, 0.045, y), head * smoothstep(0.036, 0.022, Math.hypot(x * 0.8, y - 0.631, (z - 0.5) * 0.8)), smoothstep(0.25, 0.33, z) * smoothstep(0.045, 0.02, x) * (y < 0.6 && y > 0.4 ? 1 : 0));
      l = Math.max(l, head * smoothstep(0.022, 0.016, Math.hypot(x - 0.0325, y - 0.682)) * (z > 0.45 ? 0.7 : 0));
      c.lerp(light, l * 0.92);
    }
    const ear = y > 0.715 && z > 0.4 ? smoothstep(0.024, 0.012, Math.hypot(x - 0.053, (y - 0.742) * 0.55)) * smoothstep(0.1, 0.5, n.getZ(i)) : 0; // внутри уха
    c.lerp(pink, ear * 0.75);
    const k = 0.93 + 0.22 * w; a[i * 3] = c.r * k; a[i * 3 + 1] = c.g * k; a[i * 3 + 2] = c.b * k;
  }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
}

// Томми — настоящий домашний кот, окрас снят с его фотографий: серо‑бурый, по бокам полосы
// распадаются на пятна, по спине тёмный ремень, на груди «ожерелье», рыжеватые мордочка и уши,
// светлый подбородок, хвост в кольцах с чёрным кончиком
const TOMMY_COAT = { id: 'tommy', name: 'Как на фото', dot: '#6b5d49', base: '#6f6351', dark: '#15110e', light: '#c4b79f', warm: '#86592f', eye: '#8f8434', nose: '#a4563f' };
function paintTommy(g, coat) {
  const p = g.attributes.position, n = g.attributes.normal, a = new Float32Array(p.count * 3), base = C(coat.base), dark = C(coat.dark), light = C(coat.light), warm = C(coat.warm), c = new THREE.Color(), S = smoothstep;
  for (let i = 0; i < p.count; i++) {
    const X = p.getX(i), x = Math.abs(X), y = p.getY(i), z = p.getZ(i), w = fbm(X * 15 + 3, y * 15, z * 15, 3) - 0.5, w2 = fbm(X * 34, y * 34 + 7, z * 34, 2) - 0.5, tail = z < -0.42 && y > 0.33, head = S(0.33, 0.39, z) * S(0.56, 0.6, y);
    c.copy(base).lerp(light, 0.22 * S(0.1, 0.35, w2)); let m = 0, r = 0;
    if (tail) { m = Math.max(S(-0.1, 0.5, Math.sin(z * 62 + y * 58) + w * 0.8) * 0.85, S(-0.8, -0.85, z) * S(0.46, 0.5, y), S(0.3, 0.8, n.getY(i)) * 0.6); }
    else if (head > 0.5) {
      const top = S(0.69, 0.715, y), cheek = S(0.03, 0.045, x) * S(0.5, 0.47, z);
      m = Math.max(top * S(0.15, 0.6, Math.sin(x * 330 + 1.5 + w)) * 0.95 * S(0.735, 0.72, y), cheek * S(0.695, 0.68, y) * S(0.1, 0.6, Math.sin(y * 230 - z * 120 + 0.6)) * 0.85); // «М» на лбу и полосы на щеках
      m = Math.max(m, S(0.011, 0.004, Math.abs(y - 0.683 - (x - 0.045) * 0.25)) * S(0.044, 0.05, x) * S(0.42, 0.44, z) * 0.9); // «стрелка» от глаза
      r = 0.32 * S(0.41, 0.47, z) + 0.1; m = Math.max(m, S(0.0075, 0.003, Math.abs(x - 0.017 - (y - 0.7) * 0.25)) * S(0.692, 0.7, y) * S(0.42, 0.45, z) * 0.9, S(0.0055, 0.002, Math.abs(y - 0.652 - (x - 0.045) * 0.5)) * S(0.034, 0.04, x) * S(0.4, 0.42, z) * 0.9); if (y > 0.725) { m = Math.max(S(0.755, 0.772, y) * 0.9, S(0.2, -0.4, n.getZ(i)) * 0.45); r = 0.5; }
    } else if (y < 0.36) { m = S(0.15, 0.6, Math.sin(y * 138 + w * 4 + (z > 0 ? 0.6 : 0)) + w * 0.6) * 0.92; r = 0.45 * S(0.2, 0.06, y); m = Math.max(m, S(0.02, 0.01, y) * 0.8); }
    else if (z > 0.2) { const f = S(0.25, 0.7, n.getZ(i)) * S(0.56, 0.5, y); m = Math.max(S(0.2, 0.62, Math.sin((y * 0.75 - z) * 104 + w * 4)) * (1 - f), S(0.3, 0.7, Math.sin((y - x * 0.7) * 125 + w * 3)) * f) * 0.9; r = 0.35 * S(0.05, 0.02, x) * S(0.5, 0.42, y); } // ожерелье и полосы шеи
    else { const line = Math.sin(z * 118 + w * 9 + y * 12), gap = S(-0.75, 0.05, Math.sin(y * 98 + z * 30 + w * 12)), side = S(0.56, 0.5, y); m = S(-0.05, 0.5, line + w * 1.2) * (1 - 0.8 * side * (1 - gap)) * 0.86; }
    if (!tail && head < 0.5 && z < 0.3) m = Math.max(m, S(0.036, 0.014, x + w * 0.02) * S(0.51, 0.545, y) * 0.95); // тёмный ремень по спине
    c.lerp(warm, r).lerp(dark, Math.min(1, m));
    let l = Math.max(S(-0.6, -0.95, n.getY(i)) * (y > 0.3 && y < 0.5 && z < 0.2 ? 0.55 : 0), head * S(0.632, 0.622, y) * S(0.43, 0.46, z) * 0.95, head * S(0.026, 0.014, Math.hypot(x - 0.012, y - 0.632)) * 0.5);
    l = Math.max(l, head * S(0.0235, 0.0175, Math.hypot(x - 0.0325, y - 0.682)) * (z > 0.45 ? 0.6 : 0)); c.lerp(light, l); // светлые подбородок и «очки» вокруг глаз
    c.lerp(warm, y > 0.715 && z > 0.4 ? S(0.024, 0.012, Math.hypot(x - 0.053, (y - 0.742) * 0.55)) * S(0.1, 0.5, n.getZ(i)) * 0.6 : 0);
    const k = 0.94 + 0.24 * w + 0.16 * w2; a[i * 3] = c.r * k; a[i * 3 + 1] = c.g * k; a[i * 3 + 2] = c.b * k;
  }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
}

// ---------------- движение: дыхание, сердце, хвост, голова ----------------
const f3 = (a) => `vec3(${a.map((x) => x.toFixed(4)).join(', ')})`, f1 = (x) => x.toFixed(4);
// M: heart — центр сердца, eyeY, br — где дышит грудь [z0, z1, z2, z3, y0, y1], tail — [начало, длина],
// o — где поворачивается голова, hz и hy — где она начинается, big — насколько крупнее, shift — куда сдвинута
const moveCode = (M, R) => `
uniform vec2 uTail, uHead, uWalk; uniform float uBr, uBeat, uEye;${poseCode(R)}
vec3 catTurn(vec3 v, float w) { if (uBend.z != 0.0) v = pZ(v, uBend.z * w); float a = uHead.x * w, b = uHead.y * w, c = cos(a), s = sin(a); v.yz = mat2(cos(b), sin(b), -sin(b), cos(b)) * v.yz; v.xz = vec2(c * v.x + s * v.z, -s * v.x + c * v.z); return v; }
float catHead(vec3 p) {
#ifdef PET_SPEC
  return 1.0; // очки держатся на голове целиком
#endif
  return smoothstep(${f1(M.hz[0])}, ${f1(M.hz[1])}, p.z) * smoothstep(${f1(M.hy[0])}, ${f1(M.hy[1])}, p.y); }
vec3 catMove(vec3 p) {
#ifdef CAT_HEART
  vec3 hc = ${f3(M.heart)}; p = hc + (p - hc) * (1.0 + 0.07 * uBeat);
#endif
#ifdef CAT_EYE
  p.y = ${f1(M.eyeY)} + (p.y - ${f1(M.eyeY)}) * uEye; p.z -= (1.0 - uEye) * 0.006;
#endif
#ifdef PET_SPEC
  { vec3 h = ${f3(R.temple)}; p = h + pX(p - h, -0.62 * uSpec.x); p.y -= 0.013 * uSpec.y; p.z += 0.009 * uSpec.y; }
#endif
  float b = smoothstep(${f1(M.br[0])}, ${f1(M.br[1])}, p.z) * (1.0 - smoothstep(${f1(M.br[2])}, ${f1(M.br[3])}, p.z)) * smoothstep(${f1(M.br[4])}, ${f1(M.br[5])}, p.y);
  p.x *= 1.0 + uBr * 0.05 * b; p.y -= uBr * 0.007 * b * smoothstep(${f1(M.br[5] + 0.12)}, ${f1(M.br[5] - 0.02)}, p.y);
  // шаг: лапы идут накрест, поднимаются на ходу вперёд
  float lg = uWalk.y * smoothstep(${f1(M.leg[0])}, ${f1(M.leg[0] * 0.2)}, p.y); if (lg > 0.0) { float ph = uWalk.x + (p.x * (p.z - ${f1(M.leg[1])}) > 0.0 ? 0.0 : 3.1416); p.z += sin(ph) * lg * ${f1(M.leg[2])}; p.y += max(0.0, cos(ph)) * lg * ${f1(M.leg[2] * 0.55)}; }
  float s = clamp((${f1(M.tail[0])} - p.z) / ${f1(M.tail[1])}, 0.0, 1.0); p.x += uTail.x * s * s; p.y += uTail.y * s * s;
  vec3 o = ${f3(M.o)}; float w = catHead(p); p = o + catTurn(p - o, w) * (1.0 + ${f1(M.big)} * w) + ${f3(M.shift || [0, 0, 0])} * w;
  vec3 nn = vec3(0.0); petPose(position, p, nn); return p;
}`;

// ---------------- сборка ----------------
// сначала шерсть и мордочка (этого хватает для игры), внутренности — вызовом inside()
export const buildPet = async (S, { structures, step }) => {
  const group = new THREE.Group(), parts = new Map(), mats = [], sdf = S.sdf, M0 = S.move;
  const U = { uTail: { value: new THREE.Vector2() }, uHead: { value: new THREE.Vector2() }, uWalk: { value: new THREE.Vector2() }, uBr: { value: 0 }, uBeat: { value: 0 }, uEye: { value: 1 }, ...poseUniforms() }, MOVE = moveCode(M0, S.rig);
  function patch(m) {
    const prev = m.onBeforeCompile, key = m.customProgramCacheKey();
    m.onBeforeCompile = function (sh, r) {
      prev.call(this, sh, r); Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>' + MOVE)
        .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = catTurn(objectNormal, catHead(position)); { vec3 q = position; petPose(position, q, objectNormal); }')
        .replace('#include <project_vertex>', 'transformed = catMove(transformed);\n#include <project_vertex>');
    };
    m.customProgramCacheKey = () => key + '|' + S.id;
    return m;
  }
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  depth.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, U); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>' + MOVE).replace('#include <project_vertex>', 'transformed = catMove(transformed);\n#include <project_vertex>'); };
  depth.customProgramCacheKey = () => 'pet-depth-' + S.id;
  // то же движение на процессоре — для подписей
  function point(p) {
    const s = Math.min(1, Math.max(0, (M0.tail[0] - p.z) / M0.tail[1])); p.x += U.uTail.value.x * s * s; p.y += U.uTail.value.y * s * s;
    const w = smoothstep(M0.hz[0], M0.hz[1], p.z) * smoothstep(M0.hy[0], M0.hy[1], p.y), a = U.uHead.value.x * w, b = U.uHead.value.y * w, o = M0.o, h = M0.shift || [0, 0, 0];
    const x = p.x, y = p.y - o[1], z = p.z - o[2], y1 = Math.cos(b) * y - Math.sin(b) * z, z1 = Math.sin(b) * y + Math.cos(b) * z, k = 1 + M0.big * w;
    return p.set((Math.cos(a) * x + Math.sin(a) * z1) * k + h[0] * w, o[1] + y1 * k + h[1] * w, o[2] + (Math.cos(a) * z1 - Math.sin(a) * x) * k + h[2] * w);
  }
  // из осей кота — в тело этого зверя; нормаль поворачивается вместе с поверхностью
  function warpGeo(g) {
    const p = g.attributes.position, n = g.attributes.normal, W = S.warp, e = 0.0015;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), q = W(x, y, z);
      const A = W(x + e, y, z).map((v, k) => (v - q[k]) / e), B = W(x, y + e, z).map((v, k) => (v - q[k]) / e), D = W(x, y, z + e).map((v, k) => (v - q[k]) / e);
      const c = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], a = c(B, D), b = c(D, A), d = c(A, B), nx = n.getX(i), ny = n.getY(i), nz = n.getZ(i);
      const r = [0, 1, 2].map((k) => a[k] * nx + b[k] * ny + d[k] * nz), l = Math.hypot(...r) || 1;
      p.setXYZ(i, ...q); n.setXYZ(i, r[0] / l, r[1] / l, r[2] / l);
    }
    return g;
  }
  const mat = (kind, o = {}) => {
    const m = kind === 'cloth' || kind === 'bone' || kind === 'plain' ? new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.75, metalness: 0, ...o }) : new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.3, ...o });
    dress(m, kind); patch(m); mats.push(m); m.userData.base = m.opacity; return m;
  };
  // id, слой, геометрия (в осях кота), материал
  function part(id, layer, g, m, { gap = 0.006, at = null, raw = false } = {}) {
    if (S.drop && S.drop.has(id)) return null;
    if (S.warp && !raw) { warpGeo(g); if (at) at = S.warp(...at); }
    if (gap) fit(g, gap, sdf);
    if (!g.attributes.color && m.vertexColors) g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3));
    const o = new THREE.Mesh(g, m); o.userData.cid = id; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; o.customDepthMaterial = depth;
    if (!['fur', 'muscles'].includes(layer)) o.userData.perf = true; // тонкое не упрощаем
    group.add(o);
    let s = parts.get(id); if (!s) parts.set(id, (s = { id, layer, meshes: [], at: null }));
    s.meshes.push(o);
    if (at) s.at = V(...at); else if (!s.at) { // у парных костей и сосудов подпись показывает на левую сторону
      g.computeBoundingBox(); s.at = g.boundingBox.getCenter(new THREE.Vector3());
      if (g.boundingBox.max.x > 0.03 && Math.abs(s.at.x) < 0.01) { const p = g.attributes.position, c = V(0, 0, 0); let n = 0; for (let i = 0; i < p.count; i += 5) if (p.getX(i) > 0.012) { c.x += p.getX(i); c.y += p.getY(i); c.z += p.getZ(i); n++; } s.at.copy(c.divideScalar(n)); }
    }
    return o;
  }
  const clean = (g) => { for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); g.morphAttributes = {}; return g.index ? g : g.setIndex([...Array(g.attributes.position.count).keys()]); };
  const merge = (l) => { l = l.map(clean); if (!l.every((g) => g.attributes.uv)) l.forEach((g) => g.deleteAttribute('uv')); return mergeGeometries(l, false); };
  const tube = (pts, r, seg = 6, o = {}) => varTube(pts, r, { tubular: Math.max(8, pts.length * seg), radial: 9, ...o });
  const ball = (x, y, z, a, b = a, c = a, rot = null) => { const g = new THREE.SphereGeometry(1, 18, 13); g.scale(a, b, c); if (rot) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot))); g.computeVertexNormals(); g.translate(x, y, z); return g; };
  const mirror = (f) => [1, -1].flatMap((s) => f(s));

  // ---- шерсть ----
  await step(S.wait);
  const box = S.box, H = S.cell || 1;
  const fine = toGeo(mesh(sdf, box, 0.0062 * H, { cutX0: true }), 0), rough = toGeo(mesh(sdf, box, 0.0105 * H, { cutX0: true }), 0);
  await step('Расчёсываем шерсть…');
  const furM = mat('plain', { vertexColors: true, roughness: 0.92, envMapIntensity: 0.5 });
  { // мелкие ворсинки прямо на поверхности, поэтому кот пушистый и на простой графике
    const prev = furM.onBeforeCompile, key = furM.customProgramCacheKey();
    furM.onBeforeCompile = function (sh, r) {
      prev.call(this, sh, r);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vF;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvF = position;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vF;\nfloat fh(vec3 p) { p = fract(p * 0.3183 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }')
        .replace('#include <color_fragment>', '#include <color_fragment>\nvec3 fq = vF * vec3(620.0, 260.0, 150.0) + vec3(0.0, vF.z * 90.0, 0.0); diffuseColor.rgb *= 0.74 + 0.4 * fh(floor(fq)) ;');
    };
    furM.customProgramCacheKey = () => key + '|fur';
  }
  const skin = part('fur', 'fur', fine, furM, { gap: 0, at: S.furAt, raw: true }); skin.userData.fur = true;
  // слои меха: одна сетка рисуется много раз, каждый слой чуть выше и реже
  const shells = new THREE.InstancedBufferGeometry(); shells.index = rough.index; for (const k in rough.attributes) shells.setAttribute(k, rough.attributes[k]);
  const MAX = 13; shells.setAttribute('shell', new THREE.InstancedBufferAttribute(new Float32Array(MAX).map((_, i) => (i + 1) / MAX), 1)); shells.instanceCount = MAX;
  const shellM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, envMapIntensity: 0.5 }); patch(shellM);
  const uN = { value: 1 };
  {
    const prev = shellM.onBeforeCompile;
    shellM.onBeforeCompile = function (sh, r) {
      prev.call(this, sh, r); sh.uniforms.uSpread = uN;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float shell; varying float vS; varying vec3 vF; uniform float uSpread;')
        .replace('#include <begin_vertex>', `vS = min(1.0, shell * uSpread);
${S.furLen}
vec3 transformed = position + (normal + lay * vS * 0.75) * vS * len; vF = position; if (len == 0.0) vS = 2.0;`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vS; varying vec3 vF;\nfloat fh(vec3 p) { p = fract(p * 0.3183 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }')
        .replace('#include <color_fragment>', '#include <color_fragment>\nvec3 q = vF * 330.0; float hh = fh(floor(q)); vec3 c3 = fract(q) - 0.5; if (vS > 1.5 || hh < vS * 0.92 + dot(c3, c3) * vS * 0.7) discard; diffuseColor.rgb *= 0.62 + 0.55 * vS + 0.22 * (hh - 0.5);');
    };
    shellM.customProgramCacheKey = () => S.id + '-shell';
  }
  const fuzz = new THREE.Mesh(shells, shellM); fuzz.frustumCulled = false; fuzz.receiveShadow = true; fuzz.userData.fur = true; fuzz.raycast = () => {}; group.add(fuzz);

  // мордочка: глаза, нос, рот, усы, когти
  const iris = document.createElement('canvas'); iris.width = iris.height = 128; const irisT = new THREE.CanvasTexture(iris); irisT.colorSpace = THREE.SRGBColorSpace;
  const eyeM = mat('plain', { map: irisT, roughness: 0.08, envMapIntensity: 1.6 }); eyeM.defines = { ...eyeM.defines, CAT_EYE: '' };
  // глазное яблоко: радужка смотрит вперёд и чуть в сторону
  const eye = (x, y, z, r, out) => { for (const s of [1, -1]) {
    const g = new THREE.SphereGeometry(r, 28, 20), n = V(s * out, 0.02, 1).normalize(), a1 = V(1, 0, 0).addScaledVector(n, -n.x).normalize(), u = V(0, 0, 0).crossVectors(n, a1), p = g.attributes.position, uv = g.attributes.uv, q = V(0, 0, 0);
    for (let i = 0; i < p.count; i++) { q.fromBufferAttribute(p, i); const f = q.dot(n) > 0, a = q.dot(a1), b = q.dot(u), l = f ? r * 2 : Math.hypot(a, b) * 2.05 || 1; uv.setXY(i, 0.5 + a / l, 0.5 + b / l); }
    g.translate(s * x, y, z); part('eyes', 'face', g, eyeM, { gap: 0, raw: true });
  } };
  const noseM = mat('plain', { color: '#c9807c', roughness: 0.4 });
  const dark = mat('plain', { color: '#3a2420', roughness: 0.8 });
  const kit = { part, mat, tube, ball, merge, mirror, eye, noseM, dark, V, sdf };
  S.face(kit);

  // ---- мышцы: слой чуть глубже шерсти, поделён на группы бороздами ----
  const inside = async (step) => {
  await step('Добавляем мышцы…');
  const SEED = S.warp ? SEEDS.map(([id, ...p]) => [id, ...S.warp(...p)]) : SEEDS;
  const mm = mesh((x, y, z) => sdf(x, y, z) + 0.0075 - 0.0055 * S.thin(y, z), box, 0.0062 * H, { cutX0: true });
  { // борозды между группами
    const P = mm.P, N = mm.N, own = new Int16Array(P.length / 3), col = new Float32Array(P.length), uv = new Float32Array(P.length / 3 * 2);
    for (let i = 0; i < own.length; i++) {
      const o = i * 3, x = P[o], y = P[o + 1], z = P[o + 2]; let a = 9, b = 9, k = 0;
      SEED.forEach((s, q) => { const d = Math.hypot(x - s[1], y - s[2], z - s[3]); if (d < a) { if (SEED[k][0] !== s[0]) b = a; a = d; k = q; } else if (d < b && SEED[k][0] !== s[0]) b = d; });
      own[i] = k; const e = smoothstep(0, 0.022, b - a), tendon = S.tendon(y, z);
      for (let q = 0; q < 3; q++) P[o + q] -= N[o + q] * 0.0035 * (1 - e);
      const c = C(S.ear(x, y, z) ? '#d9b3a2' : tendon > 0.5 ? '#d8c4b0' : '#b8443c'), sh = 0.55 + 0.45 * e; col[o] = c.r * sh; col[o + 1] = c.g * sh; col[o + 2] = c.b * sh;
      const L = y < 0.34 ? [y * 6, (Math.atan2(x - 0.066, z - (z > 0 ? 0.18 : -0.29))) * 1.1] : [z * 5, Math.atan2(x, y - 0.46) * 2]; uv[i * 2] = 9 + L[0]; uv[i * 2 + 1] = L[1];
    }
    const by = {}; for (let i = 0; i < mm.idx.length; i += 3) (by[SEED[own[mm.idx[i]]][0]] ||= []).push(mm.idx[i], mm.idx[i + 1], mm.idx[i + 2]);
    const M = mat('muscle', { vertexColors: true, roughness: 0.5, clearcoat: 0.35 });
    for (const id in by) { const s = SEED.find((q) => q[0] === id); part(id, 'muscles', toGeo(mm, 0, by[id], { color: { a: col, n: 3 }, uv: { a: uv, n: 2 } }), M, { gap: 0, at: [s[1], s[2], s[3]], raw: true }); }
  }

  // ---- скелет ----
  await step('Собираем скелет…');
  const boneM = mat('bone', { color: '#e8dcc2', roughness: 0.7 });
  const bone = (id, list, o) => part(id, 'skeleton', merge(list), boneM, { gap: 0.0045, ...o });
  const long = (a, b, r, e = 1.7, bend = 0) => { const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2 + bend]; return tube([a, m, b], (t) => r * (1 + (e - 1) * (Math.exp(-t * 11) + Math.exp(-(1 - t) * 11))), 7); };
  const cone = (x, y, z, r, h, up) => { const g = new THREE.ConeGeometry(r, h, 8); if (!up) g.rotateX(Math.PI); g.translate(x, y, z); return g; };
  S.skull({ ...kit, bone, cone, boneM });
  // позвоночник: 7 шейных, 13 грудных, 7 поясничных, крестец, хвост
  const spine = new THREE.CatmullRomCurve3([[0, 0.648, 0.36], [0, 0.6, 0.325], [0, 0.55, 0.265], [0, 0.532, 0.19], [0, 0.534, 0.05], [0, 0.54, -0.12], [0, 0.537, -0.26], [0, 0.522, -0.36], [0, 0.508, -0.41]].map((p) => V(...p)));
  const vert = (p, t, r, l, spi, tr) => {
    const m = new THREE.Matrix4().lookAt(V(0, 0, 0), t, V(0, 1, 0)).setPosition(p), L = [new THREE.CylinderGeometry(r, r, l, 12).rotateX(Math.PI / 2), new THREE.TorusGeometry(r * 0.72, r * 0.3, 6, 12).translate(0, r * 1.15, 0)];
    if (spi) L.push(new THREE.ConeGeometry(r * 0.42, spi, 7).scale(0.6, 1, 1.3).rotateX(-0.45).translate(0, r * 1.5 + spi * 0.35, spi * 0.2));
    if (tr) for (const s of [1, -1]) L.push(new THREE.ConeGeometry(r * 0.36, tr, 6).rotateZ(-s * 1.45).translate(s * (r + tr * 0.35), 0, 0));
    return merge(L).applyMatrix4(m);
  };
  const at = (t) => [spine.getPointAt(t), spine.getTangentAt(t).negate()], reg = [['cNeck', 7, 0.02, 0.2, 0.0085, 0.006, 0.01], ['cThor', 13, 0.215, 0.545, 0.0078, 0.02, 0.006], ['cLumb', 7, 0.57, 0.86, 0.0105, 0.012, 0.019], ['cSacr', 3, 0.895, 0.985, 0.0095, 0.006, 0.012]];
  const thor = [];
  for (const [id, n, a, b, r, spi, tr] of reg) { const L = []; for (let i = 0; i < n; i++) { const t = a + (b - a) * i / (n - 1), [p, d] = at(t); if (id === 'cThor') thor.push(p); L.push(vert(p, d, r, (b - a) / n * spine.getLength() * 0.72, spi, tr)); } bone(id, L); }
  { const L = [], n = 21; for (let i = 0; i < n; i++) { const t = 0.05 + 0.93 * i / (n - 1), p = tailC.getPointAt(t), d = tailC.getTangentAt(t), r = 0.0082 * (1 - t * 0.6); L.push(vert(p, d, r, 0.026, i < 6 ? 0.004 : 0, i < 7 ? 0.007 * (1 - i / 8) : 0)); } bone('cTailB', L, { at: tailC.getPointAt(0.5).toArray() }); }
  const ribs = [];
  thor.forEach((p, i) => { for (const s of [1, -1]) {
    const pts = [], k = i / 12, end = i < 9 ? 2.86 : 2.55 - (i - 9) * 0.26, z0 = p.z;
    for (let j = 0; j <= 9; j++) { const a = 0.12 + (end - 0.12) * j / 9, z = z0 - 0.055 * Math.sin(a * 0.9) * (0.5 + k * 0.5) + (j > 7 ? (j - 7) * 0.012 : 0), q = Math.sqrt(Math.max(0.2, 1 - ((z - 0.09) / 0.27) ** 2)); pts.push([s * Math.sin(a) * 0.081 * q, 0.452 + Math.cos(a) * 0.082 * q + (j === 0 ? 0.004 : 0), z]); }
    ribs.push(tube(pts, () => [0.0038, 0.0024], 3, { ref: [0, 0, 1], radial: 7 }));
  } });
  bone('cRibs', ribs, { at: [0.08, 0.45, 0.07], gap: 0.008 });
  bone('cStern', Array.from({ length: 8 }, (_, i) => long([0, 0.366 + i * 0.0 + (i > 5 ? (i - 5) * 0.012 : 0) - (i < 3 ? 0 : 0.004), 0.05 + i * 0.026], [0, 0.366 + (i > 4 ? (i - 4) * 0.012 : 0) - 0.003, 0.072 + i * 0.026], 0.0042, 1.4)), { gap: 0.012 });
  bone('cScap', mirror((s) => [ball(s * 0.077, 0.482, 0.165, 0.0042, 0.058, 0.03, [0.35, 0, s * 0.12]), tube([[s * 0.081, 0.53, 0.148], [s * 0.086, 0.48, 0.17], [s * 0.076, 0.425, 0.2]], 0.0036)]), { gap: 0.007 });
  bone('cClav', mirror((s) => [tube([[s * 0.02, 0.41, 0.292], [s * 0.032, 0.418, 0.287], [s * 0.044, 0.42, 0.275]], 0.002)]));
  bone('cHum', mirror((s) => [long([s * 0.07, 0.42, 0.208], [s * 0.066, 0.312, 0.152], 0.0088, 1.65, 0.004)]));
  bone('cRad', mirror((s) => [long([s * 0.063, 0.308, 0.165], [s * 0.059, 0.125, 0.192], 0.0062, 1.45), long([s * 0.069, 0.33, 0.137], [s * 0.066, 0.122, 0.184], 0.0045, 1.5)]));
  const foot = (s, x, z0, y0, z1, n = 4) => { const L = []; for (let i = 0; i < n; i++) { const q = (i - (n - 1) / 2) * 0.0115; L.push(long([s * (x + q * 0.7), y0, z0], [s * (x + q), 0.03, z1 - Math.abs(q) * 0.4], 0.0032, 1.4), long([s * (x + q), 0.028, z1 - Math.abs(q) * 0.4], [s * (x + q * 1.25), 0.024, z1 + 0.019 - Math.abs(q) * 0.5], 0.0028, 1.35), long([s * (x + q * 1.25), 0.023, z1 + 0.02 - Math.abs(q) * 0.5], [s * (x + q * 1.4), 0.013, z1 + 0.03 - Math.abs(q) * 0.5], 0.0024, 1.3)); } return L; };
  bone('cPawF', mirror((s) => [...[-1, 0, 1].map((i) => ball(s * (0.0615 + i * 0.0075), 0.11, 0.194, 0.005)), ...foot(s, 0.06, 0.197, 0.102, 0.211), long([s * 0.048, 0.09, 0.197], [s * 0.041, 0.058, 0.205], 0.0026)]), { gap: 0.003 });
  bone('cPelv', mirror((s) => [tube([[s * 0.022, 0.55, -0.275], [s * 0.03, 0.532, -0.32], [s * 0.043, 0.488, -0.348], [s * 0.034, 0.468, -0.4]], () => [0.0125, 0.005], 6, { ref: [0, 1, 0.4] }), tube([[s * 0.043, 0.486, -0.345], [s * 0.026, 0.45, -0.345], [0, 0.443, -0.352]], 0.0055), tube([[s * 0.034, 0.468, -0.4], [s * 0.018, 0.447, -0.385], [0, 0.442, -0.365]], 0.005)]));
  bone('cFem', mirror((s) => [long([s * 0.056, 0.487, -0.335], [s * 0.078, 0.316, -0.214], 0.0088, 1.6, 0.008), ball(s * 0.046, 0.49, -0.345, 0.0105)]));
  bone('cPat', mirror((s) => [ball(s * 0.078, 0.316, -0.194, 0.0075, 0.011, 0.005)]));
  bone('cTib', mirror((s) => [long([s * 0.077, 0.302, -0.217], [s * 0.07, 0.155, -0.352], 0.0074, 1.6), long([s * 0.086, 0.296, -0.232], [s * 0.078, 0.16, -0.356], 0.003, 1.6)]));
  bone('cPawH', mirror((s) => [long([s * 0.07, 0.15, -0.352], [s * 0.07, 0.163, -0.378], 0.0066, 1.3), ...[0, 1].map((i) => ball(s * (0.066 + i * 0.008), 0.138, -0.352, 0.0065)), ...foot(s, 0.069, -0.35, 0.13, -0.322)]), { gap: 0.003 });
  part('cClaws', 'skeleton', merge([...mirror((s) => [-1.5, -0.5, 0.5, 1.5].flatMap((q) => [[0.06, 0.216], [0.069, -0.318]].map(([x, z]) => tube([[s * (x + q * 0.0132), 0.016, z + 0.038 - Math.abs(q) * 0.006], [s * (x + q * 0.0136), 0.016, z + 0.045 - Math.abs(q) * 0.006], [s * (x + q * 0.0138), 0.009, z + 0.049 - Math.abs(q) * 0.006]], (t) => 0.0023 * (1 - t * 0.9), 4, { radial: 6 }))))]), mat('plain', { color: '#d9c9b2', roughness: 0.35 }), { gap: 0, at: [0.06, 0.012, 0.26] });

  // ---- органы: человеческие, повёрнутые животом вниз ----
  await step('Раскладываем органы…');
  const take = (ids) => {
    const L = [], v = new THREE.Vector3(), n3 = new THREE.Matrix3();
    for (const id of [].concat(ids)) for (const o of structures.get(id).meshes) {
      const g = o.geometry, P = g.attributes.position, N = g.attributes.normal, K = g.attributes.color, r = new THREE.BufferGeometry(), p = new Float32Array(P.count * 3), n = new Float32Array(P.count * 3), c = new Float32Array(P.count * 3), mc = o.material.color; o.updateWorldMatrix(true, false); n3.getNormalMatrix(o.matrixWorld);
      for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld).toArray(p, i * 3); v.fromBufferAttribute(N, i).applyMatrix3(n3).normalize().toArray(n, i * 3); c[i * 3] = mc.r * (K ? K.getX(i) : 1); c[i * 3 + 1] = mc.g * (K ? K.getY(i) : 1); c[i * 3 + 2] = mc.b * (K ? K.getZ(i) : 1); }
      r.setAttribute('position', new THREE.BufferAttribute(p, 3)); r.setAttribute('normal', new THREE.BufferAttribute(n, 3)); r.setAttribute('color', new THREE.BufferAttribute(c, 3));
      r.setIndex(new THREE.BufferAttribute(Uint32Array.from(g.userData.fullIndex ? g.userData.fullIndex.array : g.index ? g.index.array : [...Array(P.count).keys()]), 1)); L.push(r);
    }
    return mergeGeometries(L, false);
  };
  const organ = (id, ids, kind, c, s, { turn = true, layer = 'organs', def = null, ...o } = {}) => {
    const g = take(ids); if (turn) g.applyMatrix4(new THREE.Matrix4().set(1, 0, 0, 0, 0, 0, -1, 0, 0, 1, 0, 0, 0, 0, 0, 1)); // верх → вперёд, живот → вниз
    g.computeBoundingBox(); const b = g.boundingBox, m = b.getCenter(new THREE.Vector3()), q = b.getSize(new THREE.Vector3());
    g.translate(-m.x, -m.y, -m.z); g.scale(s[0] / q.x, s[1] / q.y, s[2] / q.z); g.translate(...c); g.computeVertexNormals();
    const M = mat(kind, { vertexColors: true, side: THREE.DoubleSide }); if (def) M.defines = { ...M.defines, [def]: '' };
    return part(id, layer, g, M, { gap: 0.013, at: c, ...o });
  };
  const own = (id, list, kind, color, o = {}) => part(id, o.layer || 'organs', merge(list), mat(kind, { color }), { gap: 0.012, ...o });
  organ('cBrain', 'brain', 'brain', [0, 0.684, 0.4], [0.068, 0.054, 0.076], { turn: false, gap: 0.006 });
  organ('cHeart', 'heart', 'heart', [0.004, 0.415, 0.145], [0.064, 0.07, 0.088], { def: 'CAT_HEART' });
  organ('cLungs', ['lungR', 'lungL'], 'lobes', [0, 0.462, 0.128], [0.146, 0.128, 0.176], { at: [0.06, 0.5, 0.1] });
  await step('Раскладываем органы…');
  organ('cDia', 'diaphragm', 'organ', [0, 0.45, 0.036], [0.148, 0.152, 0.05], { at: [0.06, 0.4, 0.035] });
  organ('cLiver', 'liver', 'lobes', [-0.004, 0.43, -0.004], [0.128, 0.115, 0.062], { at: [-0.035, 0.41, 0] });
  organ('cGall', 'gallbladder', 'organ', [-0.024, 0.402, -0.028], [0.016, 0.017, 0.028]);
  organ('cStom', 'stomach', 'organ', [0.026, 0.45, -0.055], [0.086, 0.074, 0.062]);
  organ('cSpl', 'spleen', 'lobes', [0.064, 0.44, -0.092], [0.018, 0.075, 0.048]);
  organ('cPan', 'pancreas', 'lobes', [-0.004, 0.478, -0.09], [0.088, 0.02, 0.026]);
  organ('cKid', 'kidneyR', 'lobes', [-0.036, 0.508, -0.108], [0.034, 0.034, 0.05]);
  organ('cKid', 'kidneyL', 'lobes', [0.036, 0.506, -0.138], [0.034, 0.034, 0.05], { at: [0.036, 0.506, -0.138] });
  organ('cInt', 'smallIntestine', 'organ', [0, 0.424, -0.165], [0.13, 0.086, 0.135], { at: [0.04, 0.41, -0.17] });
  organ('cBlad', 'bladder', 'organ', [0, 0.41, -0.278], [0.048, 0.042, 0.056]);
  own('cColon', [tube([[-0.026, 0.462, -0.196], [-0.033, 0.474, -0.165], [-0.031, 0.482, -0.105], [0, 0.484, -0.08], [0.03, 0.482, -0.105], [0.031, 0.482, -0.18], [0.014, 0.486, -0.26], [0, 0.49, -0.34], [0, 0.484, -0.408]], (t) => 0.0125 + 0.0016 * Math.sin(t * 95), 14)], 'organ', '#c98d78', { at: [0.031, 0.482, -0.19] });
  own('cTrach', [tube([[0, 0.612, 0.452], [0, 0.592, 0.395], [0, 0.545, 0.315], [0, 0.496, 0.245], [0, 0.474, 0.18]], (t) => 0.0088 + 0.0011 * Math.sin(t * 150), 26), ...mirror((s) => [tube([[0, 0.476, 0.186], [s * 0.022, 0.47, 0.155], [s * 0.042, 0.464, 0.12]], (t) => 0.0062 * (1 - t * 0.4))])], 'organ', '#e6d6c6', { at: [0, 0.52, 0.28] });
  own('cEso', [tube([[0.004, 0.622, 0.44], [0.005, 0.608, 0.39], [0.008, 0.566, 0.31], [0.009, 0.516, 0.23], [0.006, 0.498, 0.12], [0.01, 0.482, 0.02], [0.02, 0.465, -0.03]], 0.0062)], 'organ', '#c97a72', { at: [0.009, 0.54, 0.265] });
  own('cThyr', mirror((s) => [ball(s * 0.0115, 0.556, 0.344, 0.0045, 0.0062, 0.0125, [0.65, 0, 0])]), 'lobes', '#a8483e');
  own('cAdr', mirror((s) => [ball(s * 0.02, 0.518, s > 0 ? -0.108 : -0.078, 0.0055, 0.0045, 0.0085)]), 'lobes', '#e3b04f');
  own('cUret', mirror((s) => [tube([[s * 0.026, 0.502, s > 0 ? -0.14 : -0.112], [s * 0.022, 0.49, -0.2], [s * 0.016, 0.45, -0.262], [s * 0.01, 0.425, -0.288]], 0.0019)]), 'organ', '#e9c97a');

  // ---- сосуды и нервы ----
  await step('Прокладываем сосуды и нервы…');
  const red = mat('organ', { color: '#d1303a' }), blue = mat('organ', { color: '#3a5fc4' }), yel = mat('organ', { color: '#f0c94a' });
  const net = (id, layer, m, list, o) => part(id, layer, merge(list), m, { gap: 0.01, ...o });
  net('cAorta', 'vessels', red, [tube([[0.004, 0.44, 0.158], [0.006, 0.474, 0.176], [0.01, 0.502, 0.16], [0.008, 0.514, 0.11], [0.005, 0.516, 0], [0.005, 0.521, -0.15], [0.003, 0.518, -0.28], [0, 0.506, -0.34]], (t) => 0.0082 - 0.004 * t, 9)]);
  net('cCarot', 'vessels', red, mirror((s) => [tube([[s * 0.004, 0.48, 0.186], [s * 0.014, 0.52, 0.262], [s * 0.017, 0.572, 0.335], [s * 0.021, 0.628, 0.392], [s * 0.026, 0.655, 0.41]], 0.0034), tube([[s * 0.021, 0.628, 0.392], [s * 0.034, 0.635, 0.43], [s * 0.026, 0.64, 0.472]], 0.002)]), { at: [0.017, 0.565, 0.325] });
  net('cArtF', 'vessels', red, mirror((s) => [tube([[s * 0.006, 0.478, 0.18], [s * 0.04, 0.455, 0.215], [s * 0.058, 0.4, 0.2], [s * 0.056, 0.31, 0.166], [s * 0.053, 0.2, 0.182], [s * 0.054, 0.1, 0.196], [s * 0.06, 0.035, 0.222]], (t) => 0.0036 - 0.0018 * t)]));
  net('cArtH', 'vessels', red, mirror((s) => [tube([[s * 0.001, 0.512, -0.315], [s * 0.03, 0.482, -0.325], [s * 0.054, 0.42, -0.29], [s * 0.066, 0.32, -0.25], [s * 0.066, 0.24, -0.286], [s * 0.063, 0.15, -0.343], [s * 0.066, 0.04, -0.316]], (t) => 0.004 - 0.002 * t)]));
  net('cArtB', 'vessels', red, [...mirror((s) => [tube([[0.004, 0.519, -0.12], [s * 0.018, 0.513, s > 0 ? -0.135 : -0.112], [s * 0.03, 0.507, s > 0 ? -0.138 : -0.108]], 0.0026)]), tube([[0.005, 0.516, -0.05], [0.012, 0.492, -0.05], [0.02, 0.47, -0.052]], 0.003), tube([[0.004, 0.518, -0.09], [0.004, 0.48, -0.125], [0.012, 0.445, -0.155], [-0.01, 0.42, -0.18]], 0.003), tube(Array.from({ length: 14 }, (_, i) => { const p = tailC.getPointAt(0.02 + i / 13 * 0.9); return [p.x, p.y - 0.011 * (1 - i / 20), p.z]; }), (t) => 0.0026 - 0.0014 * t)], { at: [0.03, 0.507, -0.138] });
  net('cCava', 'vessels', blue, [tube([[-0.008, 0.436, 0.185], [-0.01, 0.462, 0.2], [-0.01, 0.485, 0.232]], 0.0066), tube([[-0.008, 0.44, 0.12], [-0.012, 0.46, 0.06], [-0.012, 0.496, -0.02], [-0.01, 0.511, -0.12], [-0.008, 0.508, -0.28], [-0.002, 0.498, -0.335]], (t) => 0.0076 - 0.0028 * t, 9)]);
  net('cJug', 'vessels', blue, mirror((s) => [tube([[s * 0.006 - 0.005, 0.484, 0.23], [s * 0.026, 0.52, 0.292], [s * 0.031, 0.574, 0.35], [s * 0.036, 0.628, 0.4]], 0.0042)]));
  net('cVeins', 'vessels', blue, mirror((s) => [tube([[s * 0.01, 0.482, 0.222], [s * 0.05, 0.452, 0.226], [s * 0.068, 0.38, 0.19], [s * 0.071, 0.29, 0.178], [s * 0.066, 0.18, 0.194], [s * 0.064, 0.1, 0.204], [s * 0.064, 0.04, 0.224]], (t) => 0.0038 - 0.0016 * t), tube([[s * 0.003, 0.503, -0.31], [s * 0.036, 0.478, -0.335], [s * 0.062, 0.41, -0.31], [s * 0.074, 0.32, -0.262], [s * 0.074, 0.23, -0.31], [s * 0.072, 0.15, -0.356], [s * 0.072, 0.04, -0.324]], (t) => 0.0042 - 0.002 * t)]), { at: [0.07, 0.32, -0.262] });
  net('cCord', 'nerves', yel, [tube([[0, 0.668, 0.368], ...Array.from({ length: 12 }, (_, i) => { const p = spine.getPointAt(0.02 + i / 11 * 0.86); return [0, p.y + 0.0095, p.z]; })], (t) => 0.0052 - 0.0018 * t, 7)], { at: [0, 0.545, 0.0] });
  net('cNervF', 'nerves', yel, mirror((s) => [0, 1, 2].map((i) => tube([[0, 0.555 - i * 0.008, 0.262 - i * 0.02], [s * 0.035, 0.49, 0.238 - i * 0.006], [s * (0.062 + i * 0.006), 0.4, 0.196 - i * 0.012], [s * (0.056 + i * 0.008), 0.3, 0.158 + i * 0.006], [s * (0.053 + i * 0.008), 0.18, 0.176 + i * 0.006], [s * (0.052 + i * 0.008), 0.05, 0.208]], (t) => 0.0024 - 0.0013 * t))), { at: [0.066, 0.36, 0.178] });
  net('cSciat', 'nerves', yel, mirror((s) => [tube([[0, 0.54, -0.3], [s * 0.026, 0.515, -0.352], [s * 0.058, 0.45, -0.366], [s * 0.07, 0.34, -0.296], [s * 0.075, 0.24, -0.312], [s * 0.069, 0.14, -0.365], [s * 0.069, 0.045, -0.338]], (t) => 0.0036 - 0.0021 * t), tube([[s * 0.07, 0.34, -0.296], [s * 0.084, 0.28, -0.25], [s * 0.078, 0.2, -0.31]], 0.0017)]));
  net('cVagus', 'nerves', yel, mirror((s) => [tube([[s * 0.012, 0.66, 0.375], [s * 0.022, 0.6, 0.37], [s * 0.02, 0.54, 0.29], [s * 0.014, 0.49, 0.2], [s * 0.014, 0.488, 0.06], [s * 0.018, 0.465, -0.05]], 0.0018)]));
  net('cRibN', 'nerves', yel, thor.slice(1, 12).flatMap((p) => mirror((s) => [tube(Array.from({ length: 7 }, (_, j) => { const a = 0.15 + j / 6 * 2, z = p.z - 0.012 - 0.05 * Math.sin(a * 0.9), q = Math.sqrt(Math.max(0.2, 1 - ((z - 0.09) / 0.27) ** 2)); return [s * Math.sin(a) * 0.082 * q, 0.452 + Math.cos(a) * 0.082 * q, z]; }), 0.0012, 3, { radial: 5 })])), { at: [0.08, 0.47, 0.05] });
  net('cOptic', 'nerves', yel, S.optic({ tube, mirror }), { gap: 0, raw: true });
  };

  // ---- окрас ----
  function setCoat(id) {
    const c = S.coats.find((q) => q.id === id) || S.coats[0];
    S.paint(fine, c); S.paint(rough, c); shells.setAttribute('color', rough.attributes.color);
    noseM.color.set(c.nose || '#c9807c');
    const x = iris.getContext('2d'); x.fillStyle = '#16110c'; x.fillRect(0, 0, 128, 128);
    const g = x.createRadialGradient(64, 64, 6, 64, 64, 56), e = C(c.eye); g.addColorStop(0, '#' + e.clone().lerp(C('#fff6b0'), S.slit ? 0.55 : 0.3).getHexString()); g.addColorStop(0.6, c.eye); g.addColorStop(1, '#' + e.clone().multiplyScalar(0.4).getHexString());
    x.fillStyle = g; x.beginPath(); x.arc(64, 64, 57, 0, 7); x.fill();
    x.strokeStyle = 'rgba(30,25,5,.25)'; for (let i = 0; i < 60; i++) { const a = i / 60 * 6.283; x.beginPath(); x.moveTo(64 + Math.cos(a) * 16, 64 + Math.sin(a) * 16); x.lineTo(64 + Math.cos(a) * 54, 64 + Math.sin(a) * 54); x.stroke(); }
    x.fillStyle = '#050505'; x.beginPath(); if (S.slit) x.ellipse(64, 64, S.slit === true ? 13 : S.slit, 44, 0, 0, 7); else x.arc(64, 64, 25, 0, 7); x.fill();
    x.fillStyle = 'rgba(255,255,255,.95)'; x.beginPath(); x.arc(80, 42, 8, 0, 7); x.fill();
    irisT.needsUpdate = true;
  }
  setCoat(S.coats[0].id);
  return { group, parts, mats, U, mat, touch: touchPoints(rough, S.rig), point, fuzz, inside, shells, setCoat, setFur(n) { const k = Math.min(MAX, n); shells.instanceCount = k; uN.value = k ? MAX / k : 1; fuzz.userData.off = !k; } };
};

// ---------------- кот ----------------
const SEEDS = [['mJaw', 0.045, 0.655, 0.425], ['mNeck', 0.04, 0.565, 0.31], ['mShoulder', 0.095, 0.45, 0.2], ['mArm', 0.066, 0.31, 0.16], ['mFore', 0.06, 0.16, 0.18], ['mChest', 0.02, 0.35, 0.22], ['mBack', 0.03, 0.56, 0.0], ['mBack', 0.03, 0.56, -0.17], ['mLat', 0.095, 0.47, 0.06], ['mAbs', 0.06, 0.4, -0.12], ['mAbs', 0.03, 0.36, 0.03], ['mAbs', 0.085, 0.46, -0.13], ['mGlute', 0.075, 0.53, -0.32], ['mThigh', 0.1, 0.4, -0.26], ['mThigh', 0.09, 0.33, -0.23], ['mHam', 0.085, 0.4, -0.37], ['mCalf', 0.075, 0.22, -0.3], ['mTail', 0, 0.48, -0.5], ['mTail', 0, 0.4, -0.69], ['mTail', 0, 0.52, -0.87]];
export const CAT = {
  id: 'cat', wait: 'Кошка крадётся…', sdf: catSDF, box: [0, -0.012, -0.93, 0.156, 0.84, 0.57], furAt: [0, 0.57, -0.1], slit: true,
  coats: COATS, paint: paintCat,
  move: { heart: [0.004, 0.415, 0.145], eyeY: 0.6795, br: [-0.16, 0.02, 0.2, 0.34, 0.3, 0.38], tail: [-0.4, 0.47], o: [0, 0.62, 0.36], hz: [0.28, 0.4], hy: [0.5, 0.6], big: 0.2, leg: [0.34, -0.05, 0.085] },
  // чертёж суставов: [плечо, локоть, запястье, подушечка], [бедро, колено, пятка, подушечка]; дальше — где что сгибается
  rig: { J: [[[0.058, 0.44, 0.19], [0.066, 0.315, 0.158], [0.061, 0.115, 0.19], [0.06, 0, 0.212]], [[0.05, 0.455, -0.305], [0.076, 0.3, -0.235], [0.07, 0.145, -0.36], [0.069, 0, -0.322]]], top: 0.51, low: 0.345, zm: -0.04, zw: [0.08, 0.17], spine: [0, 0.5, -0.08], sz: [-0.27, 0.12], neck: [0, 0.53, 0.24], nz: [0.16, 0.33], ny: [0.42, 0.55], tail: [0, 0.51, -0.39], tz: [-0.39, -0.56], temple: [0, 0.69, 0.395], tip: [0, 0.585, -0.87], k: 1, tailUp: 1.25 },
  face0: { x: 0.0335, y: 0.6815, z: 0.503, w: 6, t: 0.12, a: 0.0265, b: 0.0215, r: 0.0021, gap: 0.0065, back: 0.4 },
  thin: (y, z) => smoothstep(0.4, 0.46, z) * smoothstep(0.56, 0.6, y),
  tendon: (y, z) => Math.max(smoothstep(0.12, 0.07, y), smoothstep(0.17, 0.13, y) * (z < -0.33 ? 1 : 0)),
  ear: (x, y, z) => y > 0.728 && z > 0.36,
  furLen: `float hd = smoothstep(0.36, 0.42, position.z) * smoothstep(0.58, 0.62, position.y), pw = smoothstep(0.02, 0.12, position.y);
float len = 0.0125 * mix(1.0, 0.42, hd) * mix(0.3, 1.0, pw) * (1.0 - 0.75 * smoothstep(0.47, 0.5, position.z) * step(0.6, position.y));
if (length(vec2(abs(position.x) - 0.0325, position.y - 0.6795)) < 0.0185 && position.z > 0.45) len = 0.0;
vec3 lay = position.y > 0.2 && position.z > 0.36 ? vec3(0.0, -0.25, -0.9) : vec3(0.0, -0.75, -0.65);`,
  optic: ({ tube, mirror }) => mirror((s) => [tube([[s * 0.0325, 0.6795, 0.462], [s * 0.016, 0.67, 0.44], [0, 0.667, 0.425]], 0.0026)]),
  face({ part, mat, tube, ball, merge, mirror, eye, noseM, dark, sdf }) {
  eye(0.0325, 0.6795, 0.4735, 0.0152, 0.3);
  const ng = ball(0, 0.6475, 0.5125, 0.0082, 0.0055, 0.0062); { const p = ng.attributes.position; for (let i = 0; i < p.count; i++) { const k = (p.getY(i) - 0.642) / 0.011; p.setX(i, p.getX(i) * (0.45 + 0.75 * Math.max(0, k))); } ng.computeVertexNormals(); }
  part('nose', 'face', ng, noseM, { gap: 0, raw: true });
  const onFace = (x, y) => { let a = 0.44, b = 0.54; for (let i = 0; i < 22; i++) { const m = (a + b) / 2; if (sdf(x, y, m) < 0) a = m; else b = m; } return [x, y, a + 0.0002]; };
  part('mouth', 'face', merge([tube([onFace(0, 0.643), onFace(0, 0.637), onFace(0, 0.631)], 0.0008), ...mirror((s) => [tube([onFace(0, 0.6305), onFace(s * 0.006, 0.627), onFace(s * 0.013, 0.6265), onFace(s * 0.02, 0.63)], 0.0008)])]), dark, { gap: 0, raw: true });
  const wh = [], R = rng(4);
  for (const s of [1, -1]) for (let i = 0; i < 9; i++) { const row = i % 3, c = Math.floor(i / 3), a = onFace(s * (0.013 + c * 0.0045), 0.64 - row * 0.0045), l = 0.075 + R() * 0.03; wh.push(tube([a, [a[0] + s * l * 0.5, a[1] + 0.012 - row * 0.009, a[2] + 0.012], [a[0] + s * l, a[1] + 0.004 - row * 0.02, a[2] - 0.012]], (t) => 0.0011 * (1 - t * 0.8), 4, { radial: 5 })); }
  for (const s of [1, -1]) for (let i = 0; i < 3; i++) { const a = onFace(s * (0.024 + i * 0.006), 0.7); wh.push(tube([a, [a[0] + s * 0.012, 0.725, a[2] + 0.012], [a[0] + s * 0.025, 0.742, a[2] + 0.008]], (t) => 0.0009 * (1 - t * 0.8), 4, { radial: 5 })); }
  part('whiskers', 'face', merge(wh), mat('plain', { color: '#f6f4ef', roughness: 0.4 }), { gap: 0, raw: true, at: [0.07, 0.64, 0.505] });
  },
  skull({ part, mat, tube, merge, mirror, bone, cone }) {
  const skull = toGeo(mesh((x, y, z) => {
    let d = smin(ell(x, y, z, 0, 0.68, 0.405, 0.044, 0.04, 0.052), ell(x, y, z, 0.008, 0.653, 0.466, 0.0165, 0.0165, 0.033), 0.02);
    d = smin(d, ell(x, y, z, 0.042, 0.659, 0.437, 0.0065, 0.0065, 0.034), 0.012);
    d = smin(d, ell(x, y, z, 0.018, 0.672, 0.436, 0.03, 0.03, 0.03), 0.012);
    d = smax(d, -ell(x, y, z, 0.033, 0.6775, 0.46, 0.0185, 0.0175, 0.028), 0.003);
    d = smax(d, -ell(x, y, z, 0.0042, 0.6555, 0.499, 0.0038, 0.0055, 0.009), 0.002);
    return d;
  }, [0, 0.61, 0.33, 0.066, 0.735, 0.52], 0.0036, { cutX0: true }), 0);
  bone('cSkull', mirror((s) => [tube(Array.from({ length: 13 }, (_, i) => { const a = -0.9 + i / 12 * 4.9; return [s * (0.0325 + Math.cos(a) * 0.0185), 0.678 + Math.sin(a) * 0.0175, 0.4655 - Math.cos(a) * 0.011]; }), 0.0021)]), { gap: 0.001 });
  { // глубина глазниц и носа — тёмная
    const p = skull.attributes.position, a = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const x = Math.abs(p.getX(i)), y = p.getY(i), z = p.getZ(i), k = Math.max(smoothstep(0.0165, 0.011, Math.hypot(x - 0.0325, y - 0.678)) * smoothstep(0.418, 0.426, z) * smoothstep(0.462, 0.452, z), smoothstep(0.0055, 0.003, Math.hypot(x - 0.0042, y - 0.6555)) * smoothstep(0.485, 0.49, z)); a.fill(1 - 0.72 * k, i * 3, i * 3 + 3); }
    skull.setAttribute('color', new THREE.BufferAttribute(a, 3));
  }
  part('cSkull', 'skeleton', skull, mat('bone', { color: '#e8dcc2', roughness: 0.7, vertexColors: true }), { gap: 0.003, at: [0, 0.7, 0.41] });
  bone('cJaw', [tube([[0.036, 0.655, 0.405], [0.034, 0.633, 0.412], [0.022, 0.627, 0.455], [0.007, 0.6255, 0.488], [-0.007, 0.6255, 0.488], [-0.022, 0.627, 0.455], [-0.034, 0.633, 0.412], [-0.036, 0.655, 0.405]], () => [0.0062, 0.0036], 7, { ref: [0, 1, 0] })], { gap: 0.003, at: [0.02, 0.627, 0.46] });
  bone('cTeeth', mirror((s) => [cone(s * 0.0095, 0.6335, 0.4905, 0.0022, 0.0125, false), cone(s * 0.0075, 0.636, 0.486, 0.0019, 0.009, true), ...[0, 1, 2].map((i) => cone(s * (0.0145 + i * 0.0035), 0.6365, 0.475 - i * 0.0095, 0.0024, 0.0065, false)), ...[0, 1, 2].map((i) => cone(s * (0.002 + i * 0.0017), 0.6385, 0.4945, 0.0008, 0.003, false))]), { gap: 0.001, at: [0.01, 0.635, 0.49] });
  },
};
// Томми: то же кошачье тело, свой окрас
// (бока чуть круглее, зрачки широкие, как в комнате вечером)
const tommySDF = (x, y, z) => { const d = catSDF(x, y, z, 0.068, 0.009); return z > 0.3 || z < -0.42 ? d : smin(d, ell(x, y, z, 0, 0.445, -0.06, 0.104, 0.112, 0.27), 0.05); };
export const TOMMY = { ...CAT, sdf: tommySDF, slit: 42, wait: 'Томми идёт к вам…', coats: [TOMMY_COAT], paint: paintTommy };
