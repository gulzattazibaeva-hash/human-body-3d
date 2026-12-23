// =============================================================
//  face.js — голова и лицо: форма черепа и челюсти, глаза (склера,
//  радужка, зрачок), веки, брови, нос с крыльями и ноздрями, губы,
//  подбородок, ушные раковины.
//  Всё строится в локальных координатах головы (центр — HC) и
//  возвращается списком деталей { geo, kind, color, part, ... },
//  которые body.js добавляет как структуру «Кожа».
//  Размеры — средние для взрослого (ширина головы ~15,5 см,
//  от макушки до подбородка ~23 см, межзрачковое расстояние ~6,2 см).
// =============================================================
import * as THREE from 'three';
import { V, smoothstep, varTube, blob, noise3, interp } from './geometry.js';

export const HC = V(0, 1.645, 0); // центр головы в мировых координатах

const g2 = (x, y, sx, sy) => Math.exp(-((x / sx) ** 2) - ((y / sy) ** 2));

// ---------- форма головы (функция от направления на единичной сфере) ----------
function headPoint(v, out) {
  const top = v.y > 0;
  const rx = 0.0785, ry = top ? 0.106 : 0.124, rzF = 0.094, rzB = 0.112;
  const h = Math.sqrt(Math.max(0, 1 - v.y * v.y));
  // нижняя часть головы полнее эллипсоида: челюсть не сходится в точку
  const hh = top ? Math.pow(h, 0.8) : Math.pow(h, 0.62 - 0.12 * smoothstep(-0.35, 0.35, v.z)); // плавно, без шва
  const hx = h > 1e-6 ? v.x / h : 0, hz = h > 1e-6 ? v.z / h : 1;
  let x = rx * hx * hh;
  let y = ry * v.y;
  let z = (hz > 0 ? rzF : rzB) * hz * hh;

  // лоб чуть уходит назад, затылок округлый
  if (z > 0 && y > 0.03) z *= 1 - 0.1 * smoothstep(0.03, 0.105, y);
  // нижняя челюсть: сужение к подбородку спереди
  const t = smoothstep(-0.015, -0.12, y);
  const front = smoothstep(-0.03, 0.07, z);
  x *= 1 - (0.1 + 0.3 * front) * t * t;
  // под подбородком и сзади челюсти — переход в шею, без «шара»
  if (z < 0.02 && y < -0.03) z = 0.02 + (z - 0.02) * (1 - 0.62 * smoothstep(-0.03, -0.1, y));
  // нижняя поверхность челюсти почти горизонтальна
  if (y < -0.105) y = -0.105 + (y + 0.105) * (0.55 + 0.45 * smoothstep(0.03, 0.075, z));
  // виски слегка вогнуты
  x *= 1 - 0.05 * g2(y - 0.025, z - 0.045, 0.03, 0.03);

  // ---- рельеф лица (только спереди) ----
  const f = smoothstep(0.03, 0.075, z);
  if (f > 0) {
    let dz = 0;
    for (const s of [-1, 1]) {
      dz -= 0.0078 * g2(x - s * 0.031, y - 0.008, 0.021, 0.0125);               // глазницы
      dz += 0.0042 * g2(x - s * 0.043, y + 0.024, 0.02, 0.016);                  // скулы
      x += s * 0.0035 * g2(x - s * 0.05, y + 0.02, 0.016, 0.014) * f;
      dz += 0.0012 * g2(x - s * 0.038, y + 0.05, 0.018, 0.018);                  // щёки под скулами
      dz -= 0.0004 * g2(x - s * 0.026, y + 0.043, 0.006, 0.014);                 // носогубные складки
    }
    dz += 0.0022 * g2(y - 0.026, 0, 0.009, 1) * Math.exp(-((x / 0.05) ** 4));   // надбровные дуги
    dz -= 0.0025 * g2(x, y - 0.013, 0.012, 0.008);                               // переносица
    dz += 0.0045 * g2(x, y + 0.058, 0.03, 0.02);                                 // область рта
    dz -= 0.0012 * g2(x, y + 0.047, 0.004, 0.006);                               // желобок над губой
    dz -= 0.0022 * g2(x, y + 0.08, 0.02, 0.007);                               // подбородочно-губная борозда
    dz += 0.0055 * g2(x, y + 0.1, 0.024, 0.013);                                  // подбородок
    dz += noseH(x, y) + lipsH(x, y);
    z += dz * f;
  }
  return out.set(x, y, z);
}


// ---------- нос: высота над поверхностью лица ----------
function noseH(x, y) {
  if (y > 0.03 || y < -0.052 || Math.abs(x) > 0.034) return 0;
  const down = smoothstep(0.02, -0.027, y);                        // спинка растёт от переносицы к кончику
  const wb = 0.0066 + 0.0032 * smoothstep(0.0, -0.028, y);         // ширина спинки
  const under = smoothstep(-0.0425, -0.029, y);                    // нижняя сторона носа
  let h = 0.0158 * Math.pow(down, 1.1) * Math.exp(-((x / wb) ** 2)) * under;
  h += 0.0046 * g2(x, y + 0.0275, 0.0092, 0.0085) * under;         // округлый кончик
  for (const s of [-1, 1]) {
    h += 0.0052 * g2(x - s * 0.0122, y + 0.0325, 0.0062, 0.0066) * smoothstep(-0.043, -0.033, y); // крылья носа
    h -= 0.0006 * g2(Math.hypot(x - s * 0.0122, (y + 0.0325) * 1.1) - 0.0075, 0, 0.0022, 1);       // мягкая бороздка вокруг крыла
  }
  return h;
}
// ---------- губы ----------
// уголки рта чуть приподняты — спокойное доброжелательное выражение
const LIPW = 0.0232;
const smile = (u) => 0.0024 * u * u;
const bowOf = (u) => 0.0009 * (0.7 * Math.exp(-(((Math.abs(u) - 0.3) / 0.2) ** 2)) - Math.exp(-((u / 0.2) ** 2)));
function lipsH(x, y0) {
  if (y0 > -0.042 || y0 < -0.08 || Math.abs(x) > 0.034) return 0;
  const u = x / LIPW;
  if (Math.abs(u) > 1.35) return 0;
  const y = y0 - smile(u), side = Math.max(0, 1 - u * u);
  let h = 0.0026 * side * g2(0, y + 0.0567 - bowOf(u), 1, 0.0036);
  h += 0.0036 * side * g2(0, y + 0.0652, 1, 0.0046);
  h -= 0.0019 * Math.pow(side, 0.7) * g2(0, y + 0.0604, 1, 0.0012); // линия рта
  for (const s of [-1, 1]) h -= 0.0009 * g2(x - s * LIPW * 1.03, y + 0.0603, 0.0032, 0.0032); // уголки
  return h;
}

// цвет кожи лица: губы, брови, ноздри, лёгкий румянец
function faceColor(x, y, z, base, out) {
  out.copy(base);
  if (z < 0.03) return out;
  const tint = (c, k) => { if (k > 0.001) out.lerp(c, Math.min(1, k)); };
  const u = x / LIPW;
  if (Math.abs(u) < 1.1) {
    const ly = y - smile(u), side = smoothstep(1.06, 0.7, Math.abs(u)), q = Math.sqrt(Math.max(0, 1 - u * u)), bow = bowOf(u);
    const up = -0.0604 + 0.0078 * q + bow, lo = -0.0604 - 0.0095 * q;         // губы сходятся к уголкам
    tint(LIP, side * smoothstep(up + 0.0008, up - 0.0012, ly) * smoothstep(lo - 0.0012, lo + 0.0012, ly) * 0.72);
    tint(MOUTH, smoothstep(1.08, 0.85, Math.abs(u)) * g2(0, ly + 0.0604, 1, 0.0007) * 0.72);
  }
  for (const s of [-1, 1]) {
    // брови: дуга над глазницей, гуще у переносицы
    const bu = (s * x - 0.0135) / 0.039;
    if (bu > -0.08 && bu < 1.08) {
      const by = 0.0232 + 0.0046 * Math.sin(Math.PI * Math.min(1, Math.max(0, bu) ** 0.9 * 0.82)) - 0.0022 * bu * bu;
      const th = 0.0031 * (1 - 0.6 * bu) + 0.0006;
      const hair = 0.72 + 0.5 * noise3(x * 900 + y * 500 * s, y * 420, 3);       // отдельные волоски
      const k = smoothstep(th * 1.15, th * 0.35, Math.abs(y - by)) * smoothstep(-0.08, 0.16, bu) * smoothstep(1.08, 0.75, bu);
      tint(BROW, Math.min(0.92, k * hair));
    }
    tint(NOSTRIL, g2(x - s * 0.0066, y + 0.0378, 0.0026, 0.0013) * 0.7);           // ноздри
    tint(BLUSH, 0.3 * g2(x - s * 0.042, y + 0.028, 0.018, 0.015));                  // щёки
    tint(SHADE, 0.14 * g2(x - s * 0.031, y - 0.008, 0.017, 0.012));                  // тени у глаз
  }
  return out;
}
const LIP = new THREE.Color('#b96a62'), MOUTH = new THREE.Color('#6d3530'), BROW = new THREE.Color('#33241b');
const NOSTRIL = new THREE.Color('#2e1814'), BLUSH = new THREE.Color('#c47a66'), SHADE = new THREE.Color('#9c6450');

// ---------- глаз: миндалевидная выпуклая поверхность с рисунком ----------
// t: −1 — внутренний уголок, +1 — наружный
const EYE = { x: 0.0318, y: 0.0078, w: 0.0149 };
const lidUp = (t) => 0.0056 * Math.pow(Math.max(0, 1 - Math.abs(t + 0.06 * (1 - t * t)) ** 2.3), 0.8) + 0.0011 * t;
const lidLo = (t) => -0.0043 * Math.pow(Math.max(0, 1 - Math.abs(t - 0.1 * (1 - t * t)) ** 2.2), 0.85) + 0.0011 * t;
function eyeTexture(s) {
  const W = 1024, H = 512, k = W / 0.034; // пикселей на метр
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = '#e9e3db'; g.fillRect(0, 0, W, H);
  const at = (x, y) => [W / 2 + x * k, H / 2 - y * k]; // x в координатах модели относительно центра глаза
  // розоватые уголки
  for (const [x, a] of [[-s * 0.0148, 0.75], [s * 0.015, 0.4]]) {
    const [px, py] = at(x, 0), q = g.createRadialGradient(px, py, 0, px, py, 0.0048 * k);
    q.addColorStop(0, `rgba(205,120,108,${a})`); q.addColorStop(1, 'rgba(205,120,108,0)');
    g.fillStyle = q; g.fillRect(0, 0, W, H);
  }
  const [cx, cy] = at(-s * 0.0004, 0.0008), R = 0.0062 * k;
  let q = g.createRadialGradient(cx, cy, 0, cx, cy, R);
  q.addColorStop(0, '#8a5a34'); q.addColorStop(0.5, '#7d4f2c'); q.addColorStop(0.82, '#5a361e'); q.addColorStop(1, '#2c1a10');
  g.fillStyle = q; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fill();
  for (let i = 0; i < 150; i++) { // волокна радужки
    const a = i / 150 * Math.PI * 2, r0 = R * (0.42 + 0.08 * Math.sin(i * 7.3)), r1 = R * (0.72 + 0.16 * Math.sin(i * 3.1));
    g.strokeStyle = i % 2 ? 'rgba(196,140,86,0.35)' : 'rgba(50,28,14,0.3)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); g.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); g.stroke();
  }
  g.fillStyle = '#0d0907'; g.beginPath(); g.arc(cx, cy, R * 0.43, 0, 7); g.fill();
  // блики делают взгляд живым
  g.fillStyle = 'rgba(255,255,255,0.95)'; g.beginPath(); g.arc(cx + R * 0.3, cy - R * 0.34, R * 0.16, 0, 7); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.arc(cx - R * 0.32, cy + R * 0.4, R * 0.12, 0, 7); g.fill();
  // тень от верхнего века
  g.lineCap = 'round';
  for (let j = 0; j < 14; j++) {
    g.strokeStyle = 'rgba(70,45,38,0.06)'; g.lineWidth = 12 + j * 9; g.beginPath();
    for (let i = 0; i <= 40; i++) { const t = -1 + i / 20, [px, py] = at(s * t * EYE.w, lidUp(t)); i ? g.lineTo(px, py) : g.moveTo(px, py); }
    g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return tex;
}

// ---------- причёска: короткие волосы по форме головы ----------
// нижняя граница волос по углу от лица (0°) до затылка (180°)
const hairline = interp([[0, 0.0665], [18, 0.067], [34, 0.07], [48, 0.06], [62, 0.034], [74, 0.004], [86, -0.004], [100, -0.004], [116, -0.03], [140, -0.05], [180, -0.056]]);
function buildHair() {
  const src = mergeIndexed(new THREE.IcosahedronGeometry(1, 72));
  const p = src.attributes.position, v = new THREE.Vector3(), o = new THREE.Vector3(), n = p.count;
  const m = new Float32Array(n), col = new Float32Array(n * 3), c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    v.fromBufferAttribute(p, i).normalize(); headPoint(v, o);
    const az = Math.abs(Math.atan2(o.x, o.z)) * 180 / Math.PI;
    let k = (o.y - hairline(az) - 0.0022 * (noise3(az * 0.9, o.x * 60, 5) - 0.5)) / 0.02;  // 0 на границе, 1 — в 2 см от неё
    const ear = Math.hypot((o.y + 0.004) / 0.037, (o.z + 0.017) / 0.021);
    if (Math.abs(o.x) > 0.04) k = Math.min(k, (ear - 1) * 1.6);
    m[i] = k;
    const e = smoothstep(0, 1, k), top = smoothstep(0.03, 0.1, o.y);
    // пряди зачёсаны от пробора слева направо и назад
    const comb = o.x * 1.0 + 0.55 * o.z, along = o.z - 0.55 * o.x;
    const str = noise3(along * 420 + o.y * 60, comb * 38, 2) * 0.65 + noise3(along * 950, comb * 60 + o.y * 200, 9) * 0.35;
    let h = 0.0012 + e * (0.0042 + 0.0088 * top) + e * (0.0008 + 0.0022 * top) * (str - 0.5) * 2;
    h += 0.005 * top * smoothstep(0.02, 0.07, o.z) * smoothstep(0, 0.6, k); // объём надо лбом
    p.setXYZ(i, o.x + v.x * h, o.y + v.y * h, o.z + v.z * h);
    c.set('#2f2018').lerp(HAIR_LIGHT, 0.75 * Math.max(0, str - 0.35)).multiplyScalar(0.75 + 0.35 * e);
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  // граница срезается ровно по нулю, чтобы линия волос была гладкой, а не «зубчатой»
  const pos = Array.from(p.array), cols = Array.from(col), idx = [], cut = new Map();
  const edge = (a, b) => {
    const key = a < b ? a * n + b : b * n + a;
    let j = cut.get(key);
    if (j === undefined) {
      const t = m[a] / (m[a] - m[b]);
      j = pos.length / 3; cut.set(key, j);
      for (let q = 0; q < 3; q++) { pos.push(p.array[a * 3 + q] + (p.array[b * 3 + q] - p.array[a * 3 + q]) * t); cols.push(col[a * 3 + q]); }
    }
    return j;
  };
  const ix = src.index.array;
  for (let i = 0; i < ix.length; i += 3) {
    const t = [ix[i], ix[i + 1], ix[i + 2]], poly = [];
    for (let q = 0; q < 3; q++) {
      const a = t[q], b = t[(q + 1) % 3];
      if (m[a] > 0) poly.push(a);
      if ((m[a] > 0) !== (m[b] > 0)) poly.push(edge(a, b));
    }
    for (let q = 2; q < poly.length; q++) idx.push(poly[0], poly[q - 1], poly[q]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}
const HAIR_LIGHT = new THREE.Color('#7a5639');

// зеркальное преобразование геометрии (для левой/правой стороны)
function mapGeo(geo, fn, flip) {
  const p = geo.attributes.position, a = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { fn(a.fromBufferAttribute(p, i)); p.setXYZ(i, a.x, a.y, a.z); }
  if (flip && geo.index) {
    const ix = geo.index.array;
    for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; }
  }
  if (geo.attributes.normal) geo.deleteAttribute('normal');
  geo.computeVertexNormals();
  return geo;
}

export function buildHead(skinColor) {
  const parts = [];
  const P = (geo, part, o = {}) => parts.push({ geo, part, kind: o.kind || 'skin', color: o.color || skinColor, pos: o.pos, rot: o.rot, anchor: o.anchor, map: o.map, sex: o.sex });

  // ---- голова ----
  const head = new THREE.IcosahedronGeometry(1, 90); // ~165 тыс. треугольников: хватает для губ и ноздрей
  head.deleteAttribute('normal'); head.deleteAttribute('uv');
  const merged = mergeIndexed(head);
  {
    const p = merged.attributes.position, v = new THREE.Vector3(), o = new THREE.Vector3();
    const col = new Float32Array(p.count * 3), base = new THREE.Color(skinColor), c = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).normalize(); headPoint(v, o); p.setXYZ(i, o.x, o.y, o.z);
      faceColor(o.x, o.y, o.z, base, c); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    merged.setAttribute('color', new THREE.BufferAttribute(col, 3));
    merged.computeVertexNormals();
  }
  const headMesh = new THREE.Mesh(merged, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  headMesh.updateMatrixWorld(true);
  const ray = new THREE.Raycaster();
  const hitZ = (x, y) => { ray.set(V(x, y, 0.3), V(0, 0, -1)); const h = ray.intersectObject(headMesh)[0]; return h ? h.point.z : 0.08; };
  const hitX = (s, y, z) => { ray.set(V(s * 0.3, y, z), V(-s, 0, 0)); const h = ray.intersectObject(headMesh)[0]; return h ? Math.abs(h.point.x) : 0.075; };
  const W = (x, y, z) => V(x, y, z).add(HC);
  P(merged, 'Голова и лицо', { kind: 'skinv', color: '#ffffff', pos: HC.clone(), anchor: true });

  P(buildHair(), 'Волосы', { kind: 'hair', color: '#ffffff', pos: HC.clone() });

  // ---- глаза ----
  // лучи пускаем только в кожу вокруг глаз: вся голова слишком подробная
  // высота кожи над точкой (x, y): треугольники разложены по клеткам 1 мм
  const cells = new Map(), CK = (x, y) => Math.floor(x * 1000) * 1000 + Math.floor(y * 1000);
  {
    const q = merged.attributes.position, ix = merged.index.array;
    const ok = (i) => q.getZ(i) > 0.03 && Math.abs(q.getX(i)) < 0.056 && q.getY(i) > -0.008 && q.getY(i) < 0.026;
    for (let i = 0; i < ix.length; i += 3) {
      if (!(ok(ix[i]) && ok(ix[i + 1]) && ok(ix[i + 2]))) continue;
      const t = [0, 1, 2].flatMap((k) => [q.getX(ix[i + k]), q.getY(ix[i + k]), q.getZ(ix[i + k])]), F = (k) => Math.floor(k * 1000);
      for (let a = F(Math.min(t[0], t[3], t[6])); a <= F(Math.max(t[0], t[3], t[6])); a++) for (let b = F(Math.min(t[1], t[4], t[7])); b <= F(Math.max(t[1], t[4], t[7])); b++) { const k = a * 1000 + b, c = cells.get(k); if (c) c.push(t); else cells.set(k, [t]); }
    }
  }
  const zAt = (x, y) => {
    let z = -9;
    for (const t of cells.get(CK(x, y)) || []) {
      const d = (t[3] - t[0]) * (t[7] - t[1]) - (t[6] - t[0]) * (t[4] - t[1]);
      if (Math.abs(d) < 1e-16) continue;
      const a = ((x - t[0]) * (t[7] - t[1]) - (t[6] - t[0]) * (y - t[1])) / d, b = ((t[3] - t[0]) * (y - t[1]) - (x - t[0]) * (t[4] - t[1])) / d;
      if (a >= -1e-6 && b >= -1e-6 && a + b <= 1.000001) z = Math.max(z, t[2] + a * (t[5] - t[2]) + b * (t[8] - t[2]));
    }
    return z > -9 ? z : hitZ(x, y);
  };
  for (const s of [-1, 1]) {
    const NU = 44, NV = 18, pos = [], uv = [], idx = [];
    for (let i = 0; i <= NU; i++) {
      const t = -1 + 2 * i / NU, x = s * (EYE.x + t * EYE.w), a = lidLo(t), b = lidUp(t);
      for (let j = 0; j <= NV; j++) {
        const f = j / NV, dy = a + (b - a) * f, q = 2 * f - 1;
        const bulge = 0.0046 * Math.sqrt(Math.max(0, 1 - t * t)) * (1 - 0.55 * q * q);
        pos.push(x, HC.y + EYE.y + dy, HC.z + zAt(x, EYE.y + dy) + 0.0005 + bulge);
        uv.push(0.5 + s * t * EYE.w / 0.034, 0.5 + dy / 0.017);
      }
    }
    for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) {
      const a = i * (NV + 1) + j, b = a + NV + 1;
      if (s > 0) idx.push(a, b, b + 1, a, b + 1, a + 1); else idx.push(a, b + 1, b, a, a + 1, b + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    // цвет в ключе материала: у левого и правого глаза разные текстуры
    P(g, 'Глаз', { kind: 'eye', color: s > 0 ? '#ffffff' : '#fffffe', map: eyeTexture(s) });

    // веки: валики кожи по краю глаза, ресничный край и складка
    const rim = (fn, dy, dz, rr, t0 = -1.02, t1 = 1.02) => {
      const pts = [];
      for (let i = 0; i <= 20; i++) {
        const t = t0 + (t1 - t0) * i / 20, tc = Math.max(-1, Math.min(1, t)), x = s * (EYE.x + t * EYE.w), y = EYE.y + fn(tc) + dy * Math.sqrt(Math.max(0, 1 - tc * tc));
        pts.push(V(x, HC.y + y, HC.z + zAt(x, y) + dz * Math.sqrt(Math.max(0, 1 - tc * tc)) + 0.0006));
      }
      return varTube(pts, (t) => rr * (0.3 + 0.7 * Math.sin(Math.PI * Math.min(1, Math.max(0, t)))), { tubular: 48, radial: 10 });
    };
    P(rim(lidUp, 0.0016, 0.002, 0.0026), 'Верхнее веко');
    P(rim(lidLo, -0.0011, 0.0014, 0.0016), 'Нижнее веко');
    P(rim(lidUp, 0.0001, 0.0036, 0.00085, -0.97, 1.06), 'Ресницы', { color: '#2a1b14' });
    // у женской модели ресницы длиннее и видны по отдельности
    P(rim(lidUp, 0.0003, 0.0039, 0.0012, -0.8, 1.13), 'Ресницы', { color: '#1d120d', sex: 'f' });
    for (let i = 0; i < 19; i++) {
      const t = -0.62 + 1.66 * i / 18, tc = Math.min(1, t), x = EYE.x + t * EYE.w, y = EYE.y + lidUp(tc), b = Math.sqrt(1 - tc * tc);
      const l = 0.0026 + 0.0022 * smoothstep(-0.5, 0.8, t), z = zAt(s * x, y) + 0.0036 * b + 0.0008, out = 0.75 * t + 0.1;
      P(varTube([V(s * x, HC.y + y, z), V(s * (x + l * 0.4 * out), HC.y + y + l * 0.16, z + l * 0.55), V(s * (x + l * out), HC.y + y + l * 0.72, z + l * 0.8)], (q) => 0.00026 * (1 - 0.8 * q), { tubular: 8, radial: 5 }), 'Ресницы', { color: '#1d120d', sex: 'f' });
    }
  }

  // ---- ушные раковины ----
  for (const s of [-1, 1]) {
    const v0 = -0.006, z0 = -0.012;
    const base = hitX(s, v0, z0) - 0.004;
    const ear = (u, v, w) => V(s * (base + w), HC.y + v0 + v, z0 + u - 0.22 * v);
    const tube = (uv, w, r) => varTube(uv.map((q, i) => ear(q[0], q[1], w[i])), r, { tubular: 40, radial: 10 });
    const helix = [[0.003, 0.013], [-0.001, 0.024], [-0.01, 0.031], [-0.019, 0.027], [-0.0245, 0.014], [-0.025, -0.003], [-0.021, -0.017], [-0.014, -0.027]];
    P(tube(helix, [0.002, 0.005, 0.008, 0.0105, 0.0115, 0.0115, 0.0105, 0.008], (t) => 0.0022 + 0.0012 * Math.sin(Math.PI * Math.min(1, t * 1.3))), 'Ушная раковина');
    const anti = [[-0.004, 0.017], [-0.012, 0.016], [-0.017, 0.006], [-0.016, -0.008], [-0.011, -0.016]];
    P(tube(anti, [0.005, 0.0068, 0.0076, 0.0076, 0.0068], 0.0021), 'Ушная раковина');
    const bl = (rx, ry, rz, u, v, w, color) => P(mapGeo(blob(rx, ry, rz, null, 3), (a) => a.copy(ear(u + a.z, v + a.y, w + a.x)), s < 0), 'Ушная раковина', color ? { color } : {});
    bl(0.0042, 0.026, 0.0135, -0.012, 0.001, 0.0045);               // основа хряща
    bl(0.0016, 0.0082, 0.0064, -0.0068, -0.004, 0.0074, '#b9795c'); // раковина (углубление)
    bl(0.0034, 0.0085, 0.0075, -0.0105, -0.028, 0.0055);           // мочка
    bl(0.003, 0.0048, 0.0036, 0.0015, -0.006, 0.0066);            // козелок
  }
  return parts;
}

// IcosahedronGeometry не индексирована — сливаем вершины, чтобы нормали были гладкими
function mergeIndexed(g) {
  const p = g.attributes.position, map = new Map(), pos = [], idx = [];
  for (let i = 0; i < p.count; i++) {
    const k = ((Math.round(p.getX(i) * 9e4) + 1e5) * 2e5 + Math.round(p.getY(i) * 9e4) + 1e5) * 2e5 + Math.round(p.getZ(i) * 9e4) + 1e5;
    let j = map.get(k);
    if (j === undefined) { j = pos.length / 3; map.set(k, j); pos.push(p.getX(i), p.getY(i), p.getZ(i)); }
    idx.push(j);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setIndex(idx);
  return out;
}
