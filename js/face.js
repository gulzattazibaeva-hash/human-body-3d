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
import { V, smoothstep, varTube, blob } from './geometry.js';

export const HC = V(0, 1.645, 0); // центр головы в мировых координатах

const g2 = (x, y, sx, sy) => Math.exp(-((x / sx) ** 2) - ((y / sy) ** 2));

// ---------- форма головы (функция от направления на единичной сфере) ----------
function headPoint(v, out) {
  const top = v.y > 0;
  const rx = 0.0785, ry = top ? 0.106 : 0.124, rzF = 0.094, rzB = 0.112;
  const h = Math.sqrt(Math.max(0, 1 - v.y * v.y));
  // нижняя часть головы полнее эллипсоида: челюсть не сходится в точку
  const hh = top ? Math.pow(h, 0.7) : Math.pow(h, 0.62 - 0.12 * smoothstep(-0.35, 0.35, v.z)); // плавно, без шва
  const hx = h > 1e-6 ? v.x / h : 0, hz = h > 1e-6 ? v.z / h : 1;
  let x = rx * hx * hh;
  let y = ry * v.y;
  let z = (hz > 0 ? rzF : rzB) * hz * hh;

  // лоб чуть уходит назад, затылок округлый
  if (z > 0 && y > 0.03) z *= 1 - 0.1 * smoothstep(0.03, 0.105, y);
  // нижняя челюсть: сужение к подбородку спереди
  const t = smoothstep(-0.015, -0.12, y);
  const front = smoothstep(-0.03, 0.07, z);
  x *= 1 - (0.1 + 0.4 * front) * t * t;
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
      dz -= 0.0115 * g2(x - s * 0.031, y - 0.008, 0.019, 0.0135);               // глазницы
      dz += 0.0065 * g2(x - s * 0.046, y + 0.02, 0.016, 0.013);                  // скулы
      x += s * 0.0035 * g2(x - s * 0.05, y + 0.02, 0.016, 0.014) * f;
      dz -= 0.004 * g2(x - s * 0.043, y + 0.052, 0.014, 0.016);                  // щёки под скулами
      dz -= 0.0018 * g2(x - s * 0.022, y + 0.045, 0.004, 0.016);                 // носогубные складки
    }
    dz += 0.0045 * g2(y - 0.027, 0, 0.008, 1) * Math.exp(-((x / 0.05) ** 4));   // надбровные дуги
    dz -= 0.0025 * g2(x, y - 0.013, 0.012, 0.008);                               // переносица
    dz += 0.0045 * g2(x, y + 0.058, 0.03, 0.02);                                 // область рта
    dz -= 0.0012 * g2(x, y + 0.047, 0.004, 0.006);                               // желобок над губой
    dz -= 0.0032 * g2(x, y + 0.08, 0.022, 0.0055);                               // подбородочно-губная борозда
    dz += 0.0075 * g2(x, y + 0.1, 0.02, 0.012);                                  // подбородок
    dz += noseH(x, y) + lipsH(x, y);
    z += dz * f;
  }
  return out.set(x, y, z);
}


// ---------- нос: высота над поверхностью лица ----------
function noseH(x, y) {
  if (y > 0.03 || y < -0.05 || Math.abs(x) > 0.03) return 0;
  const down = smoothstep(0.016, -0.026, y);                       // спинка растёт от переносицы к кончику
  const wb = 0.0062 + 0.0042 * smoothstep(0.0, -0.03, y);          // ширина спинки
  const under = smoothstep(-0.0395, -0.0285, y);                   // нижняя сторона носа
  let h = 0.0185 * Math.pow(down, 1.15) * Math.exp(-((x / wb) ** 2)) * under;
  h += 0.0042 * g2(x, y + 0.0265, 0.0085, 0.0085) * under;         // округлый кончик
  for (const s of [-1, 1]) {
    h += 0.0072 * g2(x - s * 0.0128, y + 0.0315, 0.0062, 0.0062) * smoothstep(-0.041, -0.031, y); // крылья носа
    h -= 0.0011 * g2(Math.hypot(x - s * 0.0128, (y + 0.0315) * 1.1) - 0.0068, 0, 0.0014, 1);       // бороздка вокруг крыла
  }
  return h;
}
// ---------- губы ----------
function lipsH(x, y) {
  if (y > -0.045 || y < -0.078 || Math.abs(x) > 0.034) return 0;
  const w = 0.0245, u = x / w;
  if (Math.abs(u) > 1.3) return 0;
  const side = Math.max(0, 1 - u * u);
  const bow = 0.0011 * (0.7 * Math.exp(-(((Math.abs(u) - 0.3) / 0.17) ** 2)) - Math.exp(-((u / 0.18) ** 2)));
  const upY = -0.0567 + bow, loY = -0.0648;
  let h = 0.0034 * Math.pow(side, 0.55) * g2(0, y - upY, 1, 0.0034);
  h += 0.0042 * Math.pow(side, 0.6) * g2(0, y - loY, 1, 0.0042);
  h -= 0.0028 * Math.pow(side, 0.4) * g2(0, y + 0.0604, 1, 0.0011); // ротовая щель
  for (const s of [-1, 1]) h -= 0.0016 * g2(x - s * w * 1.02, y + 0.0602, 0.0028, 0.0028); // уголки рта
  return h;
}

// цвет кожи лица: губы, брови, ноздри, лёгкий румянец
function faceColor(x, y, z, base, out) {
  out.copy(base);
  if (z < 0.03) return out;
  const tint = (c, k) => { if (k > 0.001) out.lerp(c, Math.min(1, k)); };
  const w = 0.0245, u = x / w;
  if (Math.abs(u) < 1.15) {
    const side = smoothstep(1.15, 0.85, Math.abs(u));
    const bow = 0.0011 * (0.7 * Math.exp(-(((Math.abs(u) - 0.3) / 0.17) ** 2)) - Math.exp(-((u / 0.18) ** 2)));
    const lip = side * smoothstep(-0.0515 + bow, -0.0535 + bow, y) * smoothstep(-0.0712 + 0.0015 * u * u, -0.069 + 0.0015 * u * u, y);
    tint(LIP, lip * 0.85);
    tint(MOUTH, side * g2(0, y + 0.0604, 1, 0.0008) * 0.9);
  }
  for (const s of [-1, 1]) {
    // брови: дуга над глазницей, гуще у переносицы
    const bu = (s * x - 0.013) / 0.046;
    if (bu > -0.05 && bu < 1.05) {
      const by = 0.0215 + 0.0075 * Math.sin(Math.PI * Math.pow(Math.max(0, bu), 0.8)) - 0.002 * bu;
      const th = 0.0026 * (1 - 0.55 * bu) + 0.0007;
      const k = smoothstep(th, th * 0.55, Math.abs(y - by)) * smoothstep(-0.05, 0.08, bu) * smoothstep(1.05, 0.9, bu);
      tint(BROW, k * 0.92);
    }
    tint(NOSTRIL, g2(x - s * 0.0064, y + 0.0368, 0.0029, 0.0016) * 1.4);           // ноздри
    tint(BLUSH, 0.12 * g2(x - s * 0.045, y + 0.03, 0.018, 0.016));                  // щёки
    tint(SHADE, 0.2 * g2(x - s * 0.031, y - 0.008, 0.017, 0.012));                  // тени у глаз
  }
  return out;
}
const LIP = new THREE.Color('#b0645e'), MOUTH = new THREE.Color('#4a2222'), BROW = new THREE.Color('#3f2c21');
const NOSTRIL = new THREE.Color('#2e1814'), BLUSH = new THREE.Color('#c47a66'), SHADE = new THREE.Color('#9c6450');

// ---------- текстура радужки (u — по кругу, v — от зрачка к краю) ----------
function irisTexture(base = [96, 66, 40]) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const g = c.getContext('2d');
  const img = g.createImageData(256, 64);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const stripes = Array.from({ length: 256 }, () => 0.75 + 0.5 * rnd());
  for (let i = 0; i < 256; i++) stripes[i] = (stripes[i] + stripes[(i + 1) % 256] + stripes[(i + 255) % 256]) / 3;
  for (let yy = 0; yy < 64; yy++) {
    const r = yy / 63; // 0 — центр, 1 — край радужки
    for (let xx = 0; xx < 256; xx++) {
      let col;
      if (r < 0.36) col = [12, 9, 8];                                            // зрачок
      else {
        const k = stripes[xx] * (0.85 + 0.3 * Math.sin(r * 30 + xx * 0.3) * 0.15);
        const collar = 1 + 0.35 * Math.exp(-(((r - 0.48) / 0.06) ** 2));        // светлый «воротничок»
        const limb = 1 - 0.75 * smoothstep(0.82, 1, r);                          // тёмный лимб
        col = base.map((b) => Math.min(255, b * k * collar * limb));
        if (r < 0.4) col = col.map((v) => v * smoothstep(0.36, 0.4, r));
      }
      const o = (yy * 256 + xx) * 4;
      img.data[o] = col[0]; img.data[o + 1] = col[1]; img.data[o + 2] = col[2]; img.data[o + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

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
  const P = (geo, part, o = {}) => parts.push({ geo, part, kind: o.kind || 'skin', color: o.color || skinColor, pos: o.pos, rot: o.rot, anchor: o.anchor, map: o.map });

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

  // ---- глаза ----
  const EY = 0.008, EX = 0.0315, ER = 0.0122;
  const irisTex = irisTexture();
  for (const s of [-1, 1]) {
    const surf = hitZ(s * EX, EY);
    const c = V(s * EX, EY, surf + 0.0026 - ER); // глазное яблоко чуть выступает из глазницы
    const cw = c.clone().add(HC);
    P(new THREE.SphereGeometry(ER, 32, 20), 'Глазное яблоко', { kind: 'eye', color: '#f2ede6', pos: cw });
    // радужка и зрачок — сферическая «шапочка» с текстурой; взгляд немного сведён
    const iris = new THREE.SphereGeometry(ER * 1.004, 48, 12, 0, Math.PI * 2, 0, 0.6);
    P(iris, 'Радужка и зрачок', { kind: 'eye', color: '#ffffff', pos: cw, rot: [Math.PI / 2, -s * 0.06, 0], map: irisTex });
    // роговица — прозрачный бугорок над радужкой
    // веки: части сферы чуть больше глаза
    const LR = ER * 1.07;
    const up = new THREE.SphereGeometry(LR, 40, 14, Math.PI / 2 - 1.75, 3.5, 0, 1.18);
    P(up, 'Верхнее веко', { pos: cw });
    const lo = new THREE.SphereGeometry(LR, 40, 10, Math.PI / 2 - 1.6, 3.2, 2.05, 0.95);
    P(lo, 'Нижнее веко', { pos: cw });
    // края век (толщина ~2 мм) и складка верхнего века
    const rim = (th, r0, rr, a0, a1) => {
      const pts = [];
      for (let i = 0; i <= 14; i++) {
        const ph = Math.PI / 2 + a0 + (a1 - a0) * (i / 14);
        pts.push(V(-Math.cos(ph) * Math.sin(th) * r0, Math.cos(th) * r0, Math.sin(ph) * Math.sin(th) * r0).add(cw));
      }
      return varTube(pts, (t) => rr * (0.45 + 0.55 * Math.sin(Math.PI * t)), { tubular: 28, radial: 8 });
    };
    P(rim(1.18, LR, 0.0012, -1.2, 1.2), 'Верхнее веко (ресничный край)', { color: '#4a3024' });
    P(rim(2.05, LR, 0.0011, -1.1, 1.1), 'Нижнее веко');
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
    const k = `${Math.round(p.getX(i) * 1e5)},${Math.round(p.getY(i) * 1e5)},${Math.round(p.getZ(i) * 1e5)}`;
    let j = map.get(k);
    if (j === undefined) { j = pos.length / 3; map.set(k, j); pos.push(p.getX(i), p.getY(i), p.getZ(i)); }
    idx.push(j);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setIndex(idx);
  return out;
}
