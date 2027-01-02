// =============================================================
//  age.js — возраст модели от 1 до 100 лет.
//  Тело строится один раз (взрослый), а возраст — это плавная
//  деформация ВСЕХ точек модели сразу: кожи, костей, органов,
//  сосудов, нервов и одежды. Голова, туловище и ноги растут с разной
//  скоростью, поэтому ребёнок — не просто уменьшенный взрослый.
//  Числа — округлённые средние значения, у людей они различаются.
// =============================================================
import * as THREE from 'three';
import { interp, smoothstep, worldOf } from './geometry.js';
import { womanPoint } from './woman.js';

export const ADULT_AGE = 30;
export const WORN = { value: 0 }; // 1 — надет костюм: кожу под ним не рисуем, чтобы она не проступала на сгибах

// ---------------- возрастные кривые ----------------
const A = [1, 3, 6, 10, 14, 18, 30, 50, 70, 85, 100];
const curve = (vals) => { const f = interp(A.map((a, i) => [a, vals[i]])); return (a) => Math.max(0, f(a)); };
const C = {
  height: curve([0.75, 0.95, 1.16, 1.39, 1.62, 1.75, 1.75, 1.745, 1.72, 1.69, 1.66]),
  weight: curve([10, 14.5, 21, 32, 51, 66, 72, 77, 74, 67, 60]),
  hr: curve([120, 105, 95, 85, 78, 73, 72, 72, 72, 73, 74]),
  rr: curve([30, 25, 22, 19, 17, 14, 13, 14, 15, 16, 17]),
  brain: curve([950, 1150, 1250, 1330, 1370, 1380, 1370, 1340, 1280, 1220, 1150]),
  heart: curve([45, 70, 100, 145, 220, 280, 300, 315, 325, 325, 320]),
  // пропорции
  crotch: curve([0.345, 0.385, 0.42, 0.44, 0.453, 0.4571, 0.4571, 0.4585, 0.465, 0.473, 0.481]), // доля роста
  head: curve([0.82, 0.88, 0.92, 0.95, 0.98, 1, 1, 1, 1, 1, 1]),
  face: curve([0.74, 0.82, 0.88, 0.92, 0.97, 1, 1, 1, 1, 0.985, 0.97]), // высота нижней части лица
  neck: curve([0.38, 0.52, 0.68, 0.82, 0.94, 1, 1, 1, 0.95, 0.88, 0.82]),
  width: curve([0.5, 0.56, 0.64, 0.75, 0.88, 0.97, 1, 1.03, 1, 0.95, 0.91]),
  belly: curve([0.2, 0.12, 0.04, 0, 0, 0, 0, 0.1, 0.1, 0.05, 0.02]),
  stoop: curve([0, 0, 0, 0, 0, 0, 0, 0.004, 0.022, 0.045, 0.065]), // сутулость, м
  baby: curve([1, 0.75, 0.45, 0.18, 0.05, 0, 0, 0, 0, 0, 0]),
  old: curve([0, 0, 0, 0, 0, 0, 0.02, 0.3, 0.66, 0.86, 1]),
};

// ---------------- размер органов ----------------
// Масса (г) в 1, 5, 10, 15 лет и у взрослого — справочные значения ICRP Publication 89, таблица 2.8 (мужчины; отдельно —
// взрослая женщина). После 30 лет: печень −3 г и селезёнка −1 г в год (PMC2692775), почки −10…30 % к 70–80 годам (PMC9737118).
// Для остальных органов надёжных чисел о старости не нашлось: после 30 лет масса не меняется. После 85 лет — наше продолжение тренда.
const B = [1, 5, 10, 15, 30, 50, 70, 85, 100];
const mass = (v, woman) => { const f = interp(B.map((a, i) => [a, v[Math.min(i, v.length - 1)]])); return { at: (a) => f(a), woman: woman / v[4] }; };
const kidneys = mass([35, 55, 90, 125, 155, 150, 130, 120, 112], 137.5), lungs = mass([75, 150, 250, 450, 600], 475);
const MASS = {
  liver: mass([330, 570, 830, 1300, 1800, 1740, 1680, 1635, 1590], 1400),
  spleen: mass([29, 50, 80, 130, 150, 130, 110, 95, 80], 130),
  pancreas: mass([20, 35, 60, 110, 140], 120),
  stomach: mass([20, 50, 85, 120, 150], 140),
  smallIntestine: mass([85, 220, 370, 520, 650], 600),
  largeIntestine: mass([50, 120, 210, 300, 370], 360),
  adrenals: mass([4, 5, 7, 10, 14], 13),
  bladder: mass([9, 16, 25, 40, 50], 40),
  gallbladder: mass([9.4, 17.6, 30.4, 52.7, 68], 56),
  thyroid: mass([1.8, 3.4, 7.9, 12, 20], 17),
  kidneyR: kidneys, kidneyL: kidneys, lungR: lungs, lungL: lungs,
  brain: { at: C.brain }, heart: { at: C.heart },
};
// примерная масса органа в этом возрасте, г (null — нет надёжных чисел)
export function organMass(id, age, fem = false) {
  const m = MASS[id];
  if (!m || !m.woman) return null;
  const g = m.at(age) * (fem ? K(age, m.woman) : 1);
  return g < 20 ? Math.round(g) : g < 200 ? Math.round(g / 5) * 5 : Math.round(g / 10) * 10;
}
// Тело растёт целиком (таблицы ниже), а эта поправка доводит орган до его собственного размера:
// мозг растёт быстрее тела, печень и почки у ребёнка крупнее, у пожилых часть органов меньше
function ownSize(T, id, age, y) {
  const m = MASS[id];
  if (!m || age === ADULT_AGE) return 1;
  const i = Math.max(0, Math.min(N, Math.round(y / STEP)));
  const want = Math.cbrt(m.at(age) / m.at(ADULT_AGE)), body = Math.cbrt(T.gx[i] * T.gz[i] * T.fy[i]);
  return Math.max(0.8, Math.min(id === 'heart' ? 1.04 : 1.14, want / body)); // крупнее нельзя: орган упрётся в соседей
}

const STAGES = [
  [2, 'Младенчество', 'Голова — почти четверть роста, а ноги короткие. Роднички черепа ещё закрываются, сердце бьётся почти вдвое чаще, чем у взрослого.'],
  [6, 'Раннее детство', 'Мозг растёт быстрее всего тела: к 6 годам он достигает около 90% взрослой массы.'],
  [11, 'Детство', 'Молочные зубы меняются на постоянные, ноги быстро вытягиваются, отдельные части костей постепенно срастаются.'],
  [17, 'Подростковый возраст', 'Скачок роста: в длинных костях работают зоны роста. Сердце и лёгкие заметно увеличиваются.'],
  [25, 'Молодость', 'Рост завершается, зоны роста костей закрываются. Дозревает лобная кора мозга.'],
  [40, 'Взрослый возраст', 'Костная масса достигает максимума примерно к 30 годам. Органы работают на полной мощности.'],
  [60, 'Зрелость', 'Мышц становится чуть меньше, кожа теряет упругость, хрусталик хуже меняет форму — вблизи видно хуже.'],
  [76, 'Пожилой возраст', 'Межпозвоночные диски тоньше, рост немного уменьшается. Сосуды жёстче, кожа суше и тоньше.'],
  [101, 'Старческий возраст', 'Кости более хрупкие, осанка сутулая, мозг чуть меньше по объёму. Движение и общение помогают дольше оставаться активным.'],
];

export function yearsWord(n) {
  const d = n % 10, h = n % 100;
  if (d === 1 && h !== 11) return 'год';
  if (d >= 2 && d <= 4 && (h < 12 || h > 14)) return 'года';
  return 'лет';
}
// 0 — тело как у мальчика, 1 — взрослая женщина; отличия появляются в подростковом возрасте
const femOf = (age) => 0.12 + 0.88 * smoothstep(9.5, 17, age);
const K = (age, k) => 1 - (1 - k) * femOf(age); // поправка к мужской величине
export function ageInfo(age, fem = false) {
  const k = (v) => (fem ? K(age, v) : 1);
  const st = STAGES.find((s) => age < s[0]);
  return {
    stage: st[1], fact: st[2],
    height: Math.round(C.height(age) * k(0.937) * 100), weight: Math.round(C.weight(age) * k(0.86)),
    hr: Math.round(C.hr(age) + (fem ? 4 * femOf(age) : 0)), rr: Math.round(C.rr(age)),
    brain: Math.round(C.brain(age) * k(0.9) / 10) * 10, heart: Math.round(C.heart(age) * k(0.83) / 5) * 5,
  };
}

// ---------------- деформация: таблицы по высоте y ----------------
const N = 1800, STEP = 0.001; // 0…1,8 м
function buildTables(age, tall = 1) {
  const H = C.height(age) * tall, w = C.width(age), h = C.head(age), face = C.face(age), neck = C.neck(age);
  const belly = C.belly(age), stoop = C.stoop(age), baby = C.baby(age);
  // участки: стопа | нога | туловище | шея | нижняя часть лица | свод черепа
  const edge = [0.09, 0.8, 1.45, 1.53, 1.64], soft = [0.02, 0.03, 0.02, 0.012, 0.015];
  const part = (y, i) => {
    const lo = i === 0 ? 1 : smoothstep(edge[i - 1] - soft[i - 1], edge[i - 1] + soft[i - 1], y);
    const hi = i === 5 ? 0 : smoothstep(edge[i] - soft[i], edge[i] + soft[i], y);
    return lo - hi;
  };
  const area = [0, 0, 0, 0, 0, 0];
  for (let k = 0; k < 1751; k++) for (let i = 0; i < 6; i++) area[i] += part(k * STEP, i) * STEP;
  const kFoot = Math.min(1, w), kNeck = neck, kFace = h * face, kTop = h;
  const kLeg = (H * C.crotch(age) - area[0] * kFoot) / area[1];
  const kTorso = (H - area[0] * kFoot - area[1] * kLeg - area[3] * kNeck - area[4] * kFace - area[5] * kTop) / area[2];
  const ks = [kFoot, kLeg, kTorso, kNeck, kFace, kTop];

  const f = new Float32Array(N + 2), fy = new Float32Array(N + 2);
  const gx = new Float32Array(N + 2), gz = new Float32Array(N + 2), cz = new Float32Array(N + 2);
  let acc = 0;
  for (let k = 0; k <= N + 1; k++) {
    const y = k * STEP;
    let d = 0;
    for (let i = 0; i < 6; i++) d += part(y, i) * ks[i];
    f[k] = acc; fy[k] = d; acc += d * STEP;
    const up = smoothstep(1.445, 1.545, y);
    const b = belly * Math.exp(-(((y - 1.03) / 0.1) ** 2));
    gx[k] = (w * (1 + b * 0.35)) * (1 - up) + h * up;
    gz[k] = (w * (1 + b + 0.12 * baby * smoothstep(0.75, 0.95, y))) * (1 - up) + h * up;
    cz[k] = stoop * smoothstep(1.1, 1.5, y);
  }
  return { f, fy, gx, gz, cz, baby, old: C.old(age) };
}

// Точка p (массив xyz) и её нормаль n → деформированные, запись в out/outN
const EYE = { x: 0.0315, y: 1.653, z: 0.07 };
function warp(T, x, y, z, nx, ny, nz, o) {
  const b = T.baby;
  if (b > 0.01 && y > 1.53 && z > 0.02) { // детское лицо: большие глаза, маленький нос, щёчки
    const s = x < 0 ? -1 : 1;
    const nose = b * 0.5 * smoothstep(0.024, 0.012, Math.abs(x)) * smoothstep(1.596, 1.606, y) * smoothstep(1.655, 1.635, y);
    if (z > 0.088) z = 0.088 + (z - 0.088) * (1 - nose);
    const dx = x - s * EYE.x, dy = y - EYE.y, dz = z - EYE.z;
    const k = 0.34 * b * smoothstep(0.034, 0.014, Math.sqrt(dx * dx + dy * dy + dz * dz));
    x += dx * k; y += dy * k; z += dz * k * 0.6;
    x *= 1 - 0.2 * b * Math.exp(-(((y - 1.585) / 0.011) ** 2)) * smoothstep(0.045, 0.024, Math.abs(x)); // рот меньше
    const ch = b * Math.exp(-(((x - s * 0.046) / 0.02) ** 2) - (((y - 1.602) / 0.02) ** 2)) * smoothstep(0.02, 0.05, z);
    x += s * 0.006 * ch; z += 0.004 * ch;
  }
  const t = Math.max(0, Math.min(N, y / STEP)), i = Math.floor(t), r = t - i;
  const L = (a) => a[i] + (a[i + 1] - a[i]) * r;
  const gx = L(T.gx), gz = L(T.gz), fy = L(T.fy);
  o[0] = x * gx;
  o[1] = y < 0 ? y * T.fy[0] : L(T.f) + Math.max(0, y - N * STEP) * fy;
  o[2] = z * gz + L(T.cz);
  // нормаль: обратная транспонированная матрица деформации
  const sx = (T.gx[i + 1] - T.gx[i]) / STEP, sz = (T.gz[i + 1] - T.gz[i]) / STEP, sc = (T.cz[i + 1] - T.cz[i]) / STEP;
  const mx = nx / gx, mz = nz / gz, my = (ny - sx * x * mx - (sz * z + sc) * mz) / fy;
  const l = Math.hypot(mx, my, mz) || 1;
  o[3] = mx / l; o[4] = my / l; o[5] = mz / l;
  return o;
}

// ---------------- кожа: детская гладкая / морщины и пигментные пятна ----------------
// волосы: у малыша светлее, с возрастом седеют; под головным убором прячутся
const hatY = { value: 9 }; // общий для короткой и длинной причёски
function patchHair(mat, uniforms) {
  mat.userData.hatY = hatY;
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uOld = uniforms.uOld; sh.uniforms.uBaby = uniforms.uBaby; sh.uniforms.uHatY = mat.userData.hatY; sh.uniforms.uTint = uniforms.uTint; sh.uniforms.uTrim = uniforms.uTrim; sh.uniforms.uFem = uniforms.uFem;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aRest;\nvarying vec3 vRest;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = aRest;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRest;\nuniform float uOld, uBaby, uHatY, uFem;\nfloat h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }\nfloat n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }\nuniform vec4 uTint;\nuniform float uTrim;')
      .replace('#include <color_fragment>', `#include <color_fragment>
if (vRest.y > uHatY || vRest.y < uTrim + 0.012 * sin(vRest.x * 260.0)) discard; // uTrim — докуда подстрижены волосы
if (uFem > 0.001) { // длинные волосы: тонкие пряди вдоль роста
  float a = atan(vRest.x, 0.012 - vRest.z), q = smoothstep(1.70, 1.745, vRest.y);
  float s1 = mix(n2(vec2(a * 34.0, vRest.y * 9.0)), n2(vec2(vRest.z * 330.0, vRest.x * 30.0)), q), s2 = mix(n2(vec2(a * 110.0, vRest.y * 16.0)), n2(vec2(vRest.z * 1100.0, vRest.x * 45.0)), q);
  diffuseColor.rgb *= 0.62 + 0.42 * s1 + 0.34 * s2;
}
{
  float l = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.34, 0.2, 0.1) * (0.7 + 6.0 * l), uBaby * 0.75);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.5, 0.49, 0.47) * (0.75 + 7.0 * l), smoothstep(0.15, 0.85, uOld) * (1.0 - uTint.a));
  diffuseColor.rgb = mix(diffuseColor.rgb, uTint.rgb * (0.55 + 7.0 * l), uTint.a);
}`);
  };
  mat.customProgramCacheKey = () => 'hair-age';
  mat.needsUpdate = true;
}
const SKIN = new THREE.Color('#c69378');
function patchSkin(mat, uniforms) {
  const head = mat.userData.kind === 'skinv'; // голова: у женской модели лицо рисуется попиксельно, поэтому губы и брови чёткие
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uOld = uniforms.uOld; sh.uniforms.uBaby = uniforms.uBaby; sh.uniforms.uFem = uniforms.uFem; sh.uniforms.uWorn = WORN; sh.uniforms.uSkin = { value: SKIN }; sh.uniforms.uTone = uniforms.uTone;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aRest;\nvarying vec3 vRest;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = aRest;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vRest;
uniform float uWorn;
uniform float uOld, uBaby, uFem;
uniform vec3 uSkin, uTone;
float ahash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float anoise(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(ahash(i), ahash(i + vec3(1,0,0)), f.x), mix(ahash(i + vec3(0,1,0)), ahash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(ahash(i + vec3(0,0,1)), ahash(i + vec3(1,0,1)), f.x), mix(ahash(i + vec3(0,1,1)), ahash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float chin(vec3 p) { return smoothstep(1.625, 1.585, p.y) * smoothstep(1.525, 1.56, p.y) * smoothstep(-0.02, 0.06, p.z); }
vec3 womanFace(vec3 c, vec3 p) {
  c *= 1.0 + 0.45 * chin(p);
  float x = abs(p.x), y = p.y - 1.645;
  if (p.z < 0.03) return c;
  // румянец и мягкие тени на веках
  c = mix(c, vec3(0.66, 0.27, 0.22), 0.26 * exp(-pow((x - 0.044) / 0.016, 2.0) - pow((y + 0.022) / 0.013, 2.0)));
  c = mix(c, vec3(0.36, 0.17, 0.12), 0.34 * exp(-pow((x - 0.034) / 0.015, 2.0) - pow((y - 0.0155) / 0.0048, 2.0)));
  c = mix(c, vec3(0.03, 0.01, 0.008), 0.6 * exp(-pow((x - 0.0066) / 0.0024, 2.0) - pow((y + 0.0378) / 0.0012, 2.0)));
  // губы: чёткий контур, «лук Купидона», блик на нижней
  float u = p.x / 0.0225, v = abs(u);
  if (v < 1.1) {
    float l = y + 0.0604 - 0.0019 * u * u, q = sqrt(max(0.0, 1.0 - u * u));
    float bow = 0.0013 * exp(-pow((v - 0.27) / 0.2, 2.0)) - 0.0017 * exp(-pow(u / 0.14, 2.0));
    float a = smoothstep(0.0007, -0.0007, l - 0.0072 * pow(q, 1.25) - bow * q) * smoothstep(-0.0008, 0.0008, l + 0.0088 * q) * smoothstep(1.02, 0.9, v);
    vec3 lip = vec3(0.50, 0.125, 0.135) * (l > 0.0 ? 0.9 : 1.0 + 0.22 * exp(-pow((l + 0.0045) / 0.002, 2.0) - pow(u / 0.4, 2.0)));
    lip *= 0.93 + 0.14 * anoise(vec3(p.x * 1500.0, y * 160.0, 1.0));
    c = mix(c, lip, a * (0.42 + 0.44 * uFem));
    c = mix(c, vec3(0.13, 0.025, 0.025), 0.75 * smoothstep(1.02, 0.8, v) * exp(-pow(l / 0.0006, 2.0)));
  }
  // брови: тонкая дуга с изломом ближе к виску, отдельные волоски
  float b = (x - 0.0145) / 0.0385;
  if (b > -0.1 && b < 1.1) {
    float bc = clamp(b, 0.0, 1.0), mid = 0.0252 + 0.0062 * sin(3.1416 * 0.72 * pow(bc, 1.1)) - 0.0042 * b * b, th = 0.0024 * (1.0 - 0.68 * bc) + 0.0004;
    float hair = 0.62 + 0.6 * anoise(vec3((x - y * (0.9 - 0.5 * bc)) * 1500.0, y * 200.0, 5.0));
    c = mix(c, vec3(0.075, 0.036, 0.02), min(0.9, hair * smoothstep(th * 1.25, th * 0.45, abs(y - mid)) * smoothstep(-0.08, 0.16, b) * smoothstep(1.08, 0.8, b)));
  }
  return c;
}
float aline(float d, float w) { return exp(-(d * d) / (w * w)); }
float aseg(vec2 p, vec2 a, vec2 b) { vec2 q = p - a, e = b - a; return length(q - e * clamp(dot(q, e) / dot(e, e), 0.0, 1.0)); }
// глубина морщин 0…1 в точке кожи (координаты взрослой модели)
float wrinkle(vec3 p) {
  float ax = abs(p.x), w = 0.0;
  float wob = (anoise(p * 55.0) - 0.5);
  float front = smoothstep(0.02, 0.05, p.z) * step(1.53, p.y);
  float fore = smoothstep(1.688, 1.696, p.y) * smoothstep(1.738, 1.724, p.y) * smoothstep(0.062, 0.035, ax);
  w += front * fore * pow(0.5 + 0.5 * sin((p.y + wob * 0.004 + ax * ax * 1.2) * 680.0), 5.0);
  w += front * aline(aseg(vec2(ax, p.y), vec2(0.0045, 1.668), vec2(0.0055, 1.682)), 0.0011) * 0.8;
  vec2 c = vec2(ax - 0.044, p.y - 1.654);
  float cr = length(c);
  w += front * smoothstep(0.004, 0.009, cr) * smoothstep(0.026, 0.014, cr) * step(0.0, c.x) * pow(0.5 + 0.5 * sin(atan(c.y, c.x) * 11.0 + wob * 2.0), 5.0);
  w += front * aline(aseg(vec2(ax + wob * 0.002, p.y), vec2(0.0165, 1.617), vec2(0.031, 1.580)), 0.0014) * 1.1;
  w += front * aline(aseg(vec2(ax, p.y), vec2(0.0275, 1.580), vec2(0.030, 1.560)), 0.0013) * 0.7;
  vec2 e = vec2(ax - 0.0315, p.y - 1.653);
  w += front * aline(length(e * vec2(0.8, 1.0)) - 0.0175, 0.0011) * step(e.y, -0.004) * 0.8;
  float neck = smoothstep(1.455, 1.475, p.y) * smoothstep(1.545, 1.525, p.y) * smoothstep(0.1, 0.075, ax);
  w += neck * pow(0.5 + 0.5 * sin((p.y + wob * 0.006) * 420.0), 7.0) * 0.8;
  // мелкая сетка складок на всём теле, сильнее на локтях, коленях и кистях
  float n1 = 1.0 - abs(2.0 * anoise(p * vec3(120.0, 260.0, 120.0)) - 1.0);
  float n2 = 1.0 - abs(2.0 * anoise(p * vec3(300.0, 420.0, 300.0) + 7.0) - 1.0);
  float joint = aline(p.y - 1.10, 0.03) * step(0.19, ax) + aline(p.y - 0.49, 0.04) * step(p.y, 0.7) + smoothstep(0.87, 0.84, p.y) * step(0.24, ax);
  w += (0.22 + 0.5 * clamp(joint, 0.0, 1.0)) * (pow(n1, 6.0) * 0.8 + pow(n2, 6.0) * 0.4);
  return clamp(w, 0.0, 1.3);
}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
if (uWorn > 0.5 && vRest.y < 1.472 && vRest.y > 0.08 && !(vRest.y < 0.892 && abs(vRest.x) > 0.2) && !(uWorn > 1.5 && (vRest.y < 0.61 || (vRest.y < 1.28 && abs(vRest.x) > 0.19)))) discard;
float wr = uOld > 0.01 ? wrinkle(vRest) * smoothstep(0.0, 0.9, uOld) : 0.0;
${head ? 'if (uFem > 0.001) diffuseColor.rgb = mix(diffuseColor.rgb, womanFace(uSkin, vRest), smoothstep(0.0, 0.1, uFem));' : ''}
{
  // седые брови
  float lum = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
  float brow = step(1.660, vRest.y) * step(vRest.y, 1.685) * step(0.04, vRest.z) * smoothstep(0.16, 0.07, lum);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.52, 0.50, 0.47), brow * smoothstep(0.35, 0.9, uOld));
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.16, 1.12, 1.14) + vec3(0.03, 0.012, 0.012), uBaby * (1.0 - brow));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.50, 0.30, 0.20), brow * uBaby * 0.8); // светлые детские брови
${head ? '' : '  diffuseColor.rgb *= 1.0 + 0.45 * uFem * chin(vRest); // без тени от щетины'}
  float g = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(g) * vec3(1.12, 1.0, 0.88), uOld * 0.28 * (1.0 - brow));
  float spot = smoothstep(0.74, 0.82, anoise(vRest * 85.0)) * smoothstep(0.45, 0.65, anoise(vRest * 14.0 + 3.0));
  diffuseColor.rgb *= 1.0 - 0.13 * spot * smoothstep(0.45, 1.0, uOld);
  diffuseColor.rgb *= 1.0 - 0.26 * min(wr, 1.0);
  diffuseColor.rgb *= uTone; // оттенок кожи
}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
if (uOld > 0.01) {
  vec3 sX = dFdx(-vViewPosition), sY = dFdy(-vViewPosition);
  vec3 r1 = cross(sY, normal), r2 = cross(normal, sX);
  float det = dot(sX, r1) * faceDirection;
  float hgt = -0.0011 * wr;
  vec3 gr = sign(det) * (dFdx(hgt) * r1 + dFdy(hgt) * r2);
  normal = normalize(abs(det) * normal - gr);
}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + 0.14 * uOld - 0.06 * uBaby, 0.0, 1.0);');
  };
  mat.customProgramCacheKey = () => (head ? 'skin-age-head' : 'skin-age');
  mat.needsUpdate = true;
}

export function agePatch(m, uniforms) {
  if (m.userData.kind === 'hair') patchHair(m, uniforms);
  else if (m.userData.kind !== 'eye') patchSkin(m, uniforms);
}

// =============================================================
//  initAge — подготовка модели; set(age) перестраивает тело
// =============================================================
export function initAge(body) {
  const { root, structures, anim, clothes } = body;
  root.updateMatrixWorld(true);
  const skin = new Set(structures.get('skin').meshes);
  const uniforms = { uOld: { value: C.old(ADULT_AGE) }, uBaby: { value: 0 }, uFem: { value: 0 }, uTint: { value: new THREE.Vector4(0, 0, 0, 0) }, uTone: { value: new THREE.Vector3(1, 1, 1) }, uTrim: { value: 0 } };
  body.hold ||= (fn) => fn(); // «Разобрать тело» (apart.js) на это время складывает модель обратно
  const movers = [anim.heart, ...anim.lungs, anim.diaphragm].map((o) => ({ o, p: o.position.clone() }));

  function capture(mesh) {
    const g = mesh.geometry, { P, N: Q } = worldOf(mesh);
    if (skin.has(mesh)) g.setAttribute('aRest', new THREE.BufferAttribute(P, 3));
    return { mesh, P, Q, box: new THREE.Box3(), soft: false, id: null, mid: null };
  }
  const items = new Map(); // структура → меши
  for (const s of structures.values()) { const l = s.meshes.map(capture); for (const it of l) it.soft = +(s.id === 'skin' || s.systems[0] === 'muscles'); items.set(s, l); }
  for (const [s, l] of items) if (MASS[s.id]) { // парные надпочечники и доли щитовидной железы растут каждый на своём месте
    const all = new THREE.Box3(), v = new THREE.Vector3();
    for (const it of l) { it.own = new THREE.Box3(); for (let i = 0; i < it.P.length; i += 3) it.own.expandByPoint(v.fromArray(it.P, i)); all.union(it.own); }
    for (const it of l) { it.id = s.id; it.mid = (s.id === 'adrenals' ? it.own : all).getCenter(new THREE.Vector3()); }
  }
  const clothItems = [];
  clothes.traverse((m) => { if (m.isMesh) clothItems.push(Object.assign(capture(m), { soft: 2 })); });
  for (const m of structures.get('skin').materials) agePatch(m, uniforms);

  const flows = [];
  for (const s of structures.values()) for (const e of s.extras) for (const f of e.userData.flows) flows.push({ tab: f.table.pts, rest: Float32Array.from(f.table.pts) });

  let fem = false, tall = false, key = '';
  let T = buildTables(ADULT_AGE), age = ADULT_AGE, dirty = new Set(), timer = 0;
  const o = new Float64Array(6), inv = new THREE.Matrix4();

  // женская форма: сдвиг точки и поворот нормали вместе с поверхностью
  const w0 = new Float64Array(3), w1 = new Float64Array(3), J = new Float64Array(9);
  function warpF(soft, x, y, z, nx, ny, nz) {
    const f = fem ? femOf(age) : 0;
    if (!f) return warp(T, x, y, z, nx, ny, nz, o);
    womanPoint(f, soft, x, y, z, w0);
    if (nx || nz || ny !== 1) {
      const e = 0.0012;
      for (let q = 0; q < 3; q++) { womanPoint(f, soft, x + (q === 0 ? e : 0), y + (q === 1 ? e : 0), z + (q === 2 ? e : 0), w1); for (let k = 0; k < 3; k++) J[q * 3 + k] = (w1[k] - w0[k]) / e; }
      const a = nx * (J[4] * J[8] - J[5] * J[7]) + ny * (J[7] * J[2] - J[8] * J[1]) + nz * (J[1] * J[5] - J[2] * J[4]);
      const b = nx * (J[5] * J[6] - J[3] * J[8]) + ny * (J[8] * J[0] - J[6] * J[2]) + nz * (J[2] * J[3] - J[0] * J[5]);
      const c = nx * (J[3] * J[7] - J[4] * J[6]) + ny * (J[6] * J[1] - J[7] * J[0]) + nz * (J[0] * J[4] - J[1] * J[3]);
      const l = Math.hypot(a, b, c) || 1; nx = a / l; ny = b / l; nz = c / l;
    }
    return warp(T, w0[0], w0[1], w0[2], nx, ny, nz, o);
  }

  function apply(it) {
    const { mesh, P, Q, box } = it, g = mesh.geometry;
    let r = 1, cx = 0, cy = 0, cz = 0; // собственный размер органа — вокруг его середины
    if (it.mid) { r = ownSize(T, it.id, age, it.mid.y); warpF(it.soft, it.mid.x, it.mid.y, it.mid.z, 0, 1, 0); cx = o[0] * (1 - r); cy = o[1] * (1 - r); cz = o[2] * (1 - r); }
    const pa = g.attributes.position, na = g.attributes.normal, p = pa.array, n = na ? na.array : null;
    const e = inv.copy(mesh.matrixWorld).invert().elements, m = mesh.matrixWorld.elements;
    let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
    for (let i = 0; i < P.length; i += 3) {
      warpF(it.soft, P[i], P[i + 1], P[i + 2], Q ? Q[i] : 0, Q ? Q[i + 1] : 1, Q ? Q[i + 2] : 0);
      const x = o[0] * r + cx, y = o[1] * r + cy, z = o[2] * r + cz;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z;
      p[i] = e[0] * x + e[4] * y + e[8] * z + e[12];
      p[i + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
      p[i + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
      if (n) { // n_local = Mᵀ · n_world
        const a = m[0] * o[3] + m[1] * o[4] + m[2] * o[5], b = m[4] * o[3] + m[5] * o[4] + m[6] * o[5], c = m[8] * o[3] + m[9] * o[4] + m[10] * o[5];
        const l = Math.hypot(a, b, c) || 1;
        n[i] = a / l; n[i + 1] = b / l; n[i + 2] = c / l;
      }
    }
    box.min.set(x0, y0, z0); box.max.set(x1, y1, z1);
    pa.needsUpdate = true; if (na) na.needsUpdate = true;
    g.boundingBox = null; g.boundingSphere = null;
  }
  // матрицы должны соответствовать «покою» (без сердцебиения и вдоха)
  function atRest(fn) {
    const sc = movers.map(({ o: q }) => q.scale.clone());
    const dy = anim.diaphragm.position.y;
    movers.forEach(({ o: q }) => q.scale.set(1, 1, 1));
    anim.diaphragm.position.y = anim.diaphragmY;
    root.updateMatrixWorld(true);
    fn();
    movers.forEach(({ o: q }, i) => q.scale.copy(sc[i]));
    anim.diaphragm.position.y = dy;
    root.updateMatrixWorld(true);
  }
  function applyStruct(s) {
    const list = items.get(s);
    list.forEach(apply);
    s.box.makeEmpty();
    const anchor = new THREE.Box3();
    for (const it of list) { s.box.union(it.box); if (!s.anchors.length || s.anchors.includes(it.mesh)) anchor.union(it.box); }
    anchor.getCenter(s.anchorPoint);
    dirty.delete(s);
  }
  const flush = () => { clearTimeout(timer); if (dirty.size) body.hold(() => atRest(() => [...dirty].forEach(applyStruct))); };

  return {
    get age() { return age; },
    get fem() { return fem; },
    hatY,
    flush,
    // вид без перестройки тела: морщины, седина и цвет волос (полководцы); null — как обычно
    paint(p) {
      uniforms.uOld.value = p ? p.old : T.old; uniforms.uTrim.value = p && p.trim || 0; uniforms.uTone.value.set(...(p && p.tone || [1, 1, 1]));
      if (p && p.hair) { const c = new THREE.Color(p.hair[0]); uniforms.uTint.value.set(c.r, c.g, c.b, p.hair[1]); } else uniforms.uTint.value.set(0, 0, 0, 0);
    },
    // видимое перестраивается сразу, скрытые слои — через мгновение
    set(a, { now = false, sex = fem ? 'f' : 'm', full = tall } = {}) {
      a = Math.max(1, Math.min(100, Math.round(a)));
      const k = `${a}|${sex}|${full}`;
      if (k !== (key || `${ADULT_AGE}|m|false`)) {
        key = k; age = a; fem = sex === 'f'; tall = full;
        T = buildTables(a, fem && !tall ? K(a, 0.937) : 1); // в лаборатории рост одинаковый: там важны позы и зоны
        uniforms.uFem.value = fem ? femOf(a) : 0;
        uniforms.uOld.value = T.old; uniforms.uBaby.value = T.baby;
        for (const { o: q, p } of movers) { warpF(false, p.x, p.y, p.z, 0, 1, 0); q.position.set(o[0], o[1], o[2]); }
        anim.diaphragmY = anim.diaphragm.position.y;
        for (const f of flows) for (let i = 0; i < f.rest.length; i += 3) {
          warpF(false, f.rest[i], f.rest[i + 1], f.rest[i + 2], 0, 1, 0);
          f.tab[i] = o[0]; f.tab[i + 1] = o[1]; f.tab[i + 2] = o[2];
        }
        for (const s of structures.values()) dirty.add(s);
        atRest(() => {
          for (const s of [...dirty]) if (s.target > 0 || s.fade > 0) applyStruct(s);
          clothItems.forEach(apply);
        });
      }
      clearTimeout(timer);
      if (now) flush(); else timer = setTimeout(flush, 180);
    },
  };
}
