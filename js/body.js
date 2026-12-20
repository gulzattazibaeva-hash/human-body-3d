// =============================================================
//  body.js — процедурная сборка анатомической модели человека.
//  Каждая структура (орган, кость, мышца, сосуд, нерв) — отдельные
//  меши с общим идентификатором (userData.sid), сведения о ней — в data.js.
//  Координаты: метры, ноги на y=0, рост ≈ 1,75 м, +Z — вперёд,
//  правая сторона тела — отрицательный X (s = -1), левая — s = +1.
// =============================================================
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  V, rng, interp, smoothstep, varTube, blob, ringSurface, pillow,
  paintNoise, fiberTexture, fbm, sampleCurve,
} from './geometry.js';
import { DATA } from './data.js';
import { buildHead } from './face.js';
import { fitInside } from './fit.js';

const COL = {
  skin: '#c98d6c', muscle: '#a8352f', tendon: '#e3d9c6', bone: '#e6dbc0', cartilage: '#c3d3dc',
  disc: '#b4c4d2', teeth: '#f4efe2', artery: '#d42a36', vein: '#2f56c9', nerve: '#f2cf4a',
};
const SIDES = [-1, 1];
const PI = Math.PI;

export function buildBody() {
  const root = new THREE.Group();
  root.name = 'body';
  const structures = new Map();
  const flows = [];
  const anim = {};
  const matCache = new Map();

  // ---------------- регистрация структур ----------------
  function getStruct(id) {
    let s = structures.get(id);
    if (!s) {
      const d = DATA[id];
      if (!d) throw new Error('Нет данных для структуры: ' + id);
      s = { id, data: d, systems: d.systems, meshes: [], materials: new Set(), anchors: [], fade: 0, target: 0, extras: [] };
      structures.set(id, s);
    }
    return s;
  }

  function makeMaterial(kind, color, o) {
    let m;
    switch (kind) {
      case 'skin':
        m = new THREE.MeshPhysicalMaterial({ color, roughness: 0.56, metalness: 0, sheen: 0.45, sheenColor: new THREE.Color('#ffb59a'), sheenRoughness: 0.5, clearcoat: 0.06 });
        break;
      case 'skinv': // кожа головы с раскраской по вершинам (губы, брови, ноздри)
        m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.64, metalness: 0, sheen: 0.35, sheenColor: new THREE.Color('#ffb59a'), sheenRoughness: 0.6 });
        break;
      case 'eye':
        m = new THREE.MeshPhysicalMaterial({ color, roughness: 0.3, clearcoat: 0.5, clearcoatRoughness: 0.15 });
        break;
      case 'hair':
        m = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.72, side: THREE.DoubleSide });
        break;
      case 'muscle':
        m = new THREE.MeshPhysicalMaterial({ color, map: fiberTexture(), roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.35, side: THREE.DoubleSide });
        break;
      case 'bone':
        m = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.7, side: THREE.DoubleSide });
        break;
      case 'organ':
        m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.38, clearcoat: 0.55, clearcoatRoughness: 0.25, side: o.side ?? THREE.FrontSide });
        // мягкое свечение по краям, чтобы органы читались на тёмном фоне и отделялись друг от друга
        m.onBeforeCompile = (sh) => {
          sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
totalEmissiveRadiance += diffuseColor.rgb * (0.1 + 0.75 * pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 2.6));`);
        };
        m.customProgramCacheKey = () => 'organ-rim';
        break;
      case 'artery':
      case 'vein':
        m = new THREE.MeshPhysicalMaterial({ color, roughness: 0.3, clearcoat: 0.6, emissive: new THREE.Color(color).multiplyScalar(0.18) });
        break;
      case 'nerve':
        m = new THREE.MeshStandardMaterial({ color, roughness: 0.45, emissive: new THREE.Color('#4a3600') });
        break;
      case 'line':
        m = new THREE.LineBasicMaterial({ vertexColors: true });
        break;
      default:
        m = new THREE.MeshStandardMaterial({ color });
    }
    if ('envMapIntensity' in m) m.envMapIntensity = kind === 'skin' || kind === 'skinv' || kind === 'hair' ? 0.35 : 0.45;
    m.userData.baseOpacity = o.opacity ?? 1;
    m.userData.kind = kind;
    m.userData.baseEmissive = m.emissive ? m.emissive.clone() : null;
    m.userData.baseColor = m.color ? m.color.clone() : null;
    return m;
  }

  function add(id, geo, kind, color, o = {}) {
    const s = getStruct(id);
    const key = `${id}|${kind}|${color}|${o.opacity ?? 1}|${o.side ?? ''}`;
    let m = matCache.get(key);
    if (!m) { m = makeMaterial(kind, color, o); if (o.map) m.map = o.map; matCache.set(key, m); s.materials.add(m); }
    if ((kind === 'bone' || kind === 'organ') && !geo.attributes.color) {
      paintNoise(geo, color, { amp: kind === 'bone' ? 0.08 : 0.15, freq: o.freq ?? 70, extra: o.paint });
    }
    const mesh = kind === 'line' ? new THREE.LineSegments(geo, m) : new THREE.Mesh(geo, m);
    if (o.pos) mesh.position.copy(o.pos);
    if (o.rot) mesh.rotation.set(o.rot[0], o.rot[1], o.rot[2]);
    if (o.scale) mesh.scale.set(...o.scale);
    mesh.userData = { sid: id, part: o.part || null };
    if (kind === 'skin' || kind === 'skinv' || kind === 'eye' || kind === 'hair') mesh.renderOrder = 5;
    (o.parent || root).add(mesh);
    s.meshes.push(mesh);
    if (o.anchor) s.anchors.push(mesh);
    return mesh;
  }

  // слияние частей в один меш (оставляем только position/normal)
  function mergeParts(geos) {
    const clean = geos.map((g) => {
      let h = g.index ? g : g; // все наши геометрии индексированы
      for (const k of Object.keys(h.attributes)) if (k !== 'position' && k !== 'normal') h.deleteAttribute(k);
      if (!h.attributes.normal) h.computeVertexNormals();
      return h;
    });
    return mergeGeometries(clean, false);
  }
  const T = (g, pos, rot = null, scale = null) => {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    if (rot) q.setFromEuler(new THREE.Euler(...rot));
    m.compose(pos || V(0, 0, 0), q, scale ? V(...scale) : V(1, 1, 1));
    g.applyMatrix4(m);
    return g;
  };

  // =====================================================================
  //  ПОВЕРХНОСТЬ ТУЛОВИЩА (используется кожей и мышцами туловища)
  // =====================================================================
  const TW = interp([[0.76, 0.07], [0.80, 0.125], [0.86, 0.163], [0.92, 0.172], [0.98, 0.158], [1.04, 0.142], [1.10, 0.144], [1.18, 0.152], [1.26, 0.16], [1.33, 0.166], [1.385, 0.17], [1.42, 0.162], [1.45, 0.127], [1.475, 0.078], [1.50, 0.063], [1.56, 0.057], [1.62, 0.051]]);
  const TD = interp([[0.76, 0.05], [0.80, 0.085], [0.86, 0.1], [0.92, 0.104], [0.98, 0.095], [1.04, 0.09], [1.10, 0.094], [1.18, 0.102], [1.26, 0.108], [1.33, 0.104], [1.385, 0.094], [1.42, 0.082], [1.45, 0.068], [1.475, 0.061], [1.50, 0.059], [1.56, 0.057], [1.62, 0.052]]);
  const TZ = interp([[0.76, -0.012], [0.9, -0.012], [1.0, -0.006], [1.2, 0.0], [1.35, -0.008], [1.45, -0.01], [1.5, -0.006], [1.56, -0.012], [1.62, -0.016]]);
  function torsoPt(th, y, off = 0, out = new THREE.Vector3()) {
    const s = Math.sin(th), c = Math.cos(th);
    const e = 0.83; // суперэллипс — сечение туловища чуть «прямоугольнее» эллипса
    const sx = Math.sign(s) * Math.pow(Math.abs(s), e);
    const cz = Math.sign(c) * Math.pow(Math.abs(c), e);
    const w = TW(y) + off;
    let d = TD(y) + off;
    if (c < 0) {
      // ягодицы с межъягодичной складкой
      d += 0.02 * Math.exp(-(((y - 0.875) / 0.045) ** 2)) * Math.sqrt(-c) * (1 - 0.7 * Math.exp(-((s / 0.1) ** 2)));
      // борозда позвоночника
      d -= 0.004 * Math.exp(-((s / 0.08) ** 2)) * smoothstep(0.95, 1.05, y) * (1 - smoothstep(1.4, 1.46, y));
    } else {
      // рельеф грудных мышц
      d += 0.008 * Math.exp(-(((y - 1.3) / 0.05) ** 2)) * smoothstep(0.05, 0.4, Math.abs(s));
    }
    return out.set(w * sx, y, TZ(y) + d * cz);
  }
  const backZ = (x, y) => {
    const r = Math.min(0.97, Math.abs(x) / TW(y));
    return TZ(y) - TD(y) * Math.sqrt(1 - r * r);
  };

  // =====================================================================
  //  КОЖА
  // =====================================================================
  {
    const rings = [];
    const N = 72;
    for (let y = 0.76; y <= 1.6201; y += 0.008) {
      const ring = [];
      for (let j = 0; j < N; j++) ring.push(torsoPt((j / N) * PI * 2, y));
      rings.push(ring);
    }
    add('skin', ringSurface(rings), 'skin', COL.skin, { part: 'Туловище и шея', anchor: true });

    // голова и лицо (face.js)
    for (const d of buildHead(COL.skin)) add('skin', d.geo, d.kind, d.color, { pos: d.pos, rot: d.rot, part: d.part, anchor: d.anchor, map: d.map });

    for (const s of SIDES) {
      // руки
      const armR = interp([[0, 0.055], [0.1, 0.052], [0.2, 0.046], [0.38, 0.041], [0.5, 0.034], [0.6, 0.038], [0.75, 0.031], [0.95, 0.024], [1, 0.023]]);
      add('skin', varTube([[s * 0.15, 1.415, -0.01], [s * 0.19, 1.40, -0.01], [s * 0.21, 1.32, -0.012], [s * 0.225, 1.20, -0.018], [s * 0.238, 1.10, -0.018], [s * 0.255, 0.98, -0.004], [s * 0.27, 0.875, 0.008], [s * 0.274, 0.855, 0.01]], armR, { tubular: 80, radial: 28 }), 'skin', COL.skin, { part: 'Рука' });
      add('skin', blob(0.06, 0.055, 0.058), 'skin', COL.skin, { pos: V(s * 0.165, 1.405, -0.012), part: 'Плечо' });
      // кисть: ладонь
      const palmW = interp([[0, 0.026], [0.35, 0.036], [1, 0.038]]);
      add('skin', varTube([[s * 0.274, 0.862, 0.01], [s * 0.277, 0.82, 0.013], [s * 0.278, 0.778, 0.015]], (t) => [0.0135, palmW(t)], { ref: V(0, 0, 1), tubular: 16, radial: 20 }), 'skin', COL.skin, { part: 'Кисть' });
      for (let k = 0; k < 4; k++) {
        const f = finger(s, k);
        add('skin', varTube([f.base.clone().add(V(0, 0.012, 0)), f.mid, f.tip], (t) => f.r * (1 - 0.22 * t), { tubular: 16, radial: 12 }), 'skin', COL.skin, { part: 'Палец кисти' });
      }
      add('skin', varTube([[s * 0.284, 0.852, 0.014], [s * 0.304, 0.818, 0.028], [s * 0.314, 0.79, 0.037], [s * 0.318, 0.768, 0.042]], (t) => 0.0118 - 0.003 * t, { tubular: 16, radial: 12 }), 'skin', COL.skin, { part: 'Большой палец кисти' });
      // ноги
      const legR = interp([[0, 0.086], [0.16, 0.08], [0.32, 0.068], [0.48, 0.052], [0.575, 0.055], [0.66, 0.056], [0.8, 0.043], [0.92, 0.032], [1, 0.03]]);
      add('skin', varTube([[s * 0.088, 0.94, -0.005], [s * 0.093, 0.80, 0.002], [s * 0.092, 0.66, 0.006], [s * 0.089, 0.52, 0.004], [s * 0.088, 0.44, -0.008], [s * 0.087, 0.30, -0.012], [s * 0.085, 0.17, -0.01], [s * 0.084, 0.075, -0.012]], legR, { tubular: 90, radial: 32 }), 'skin', COL.skin, { part: 'Нога' });
      // стопа
      const fh = interp([[0, 0.028], [0.2, 0.042], [0.5, 0.034], [0.8, 0.018], [1, 0.012]]);
      const fw = interp([[0, 0.027], [0.2, 0.032], [0.5, 0.04], [0.8, 0.043], [1, 0.04]]);
      const foot = varTube([[s * 0.085, 0.042, -0.065], [s * 0.087, 0.045, -0.02], [s * 0.09, 0.04, 0.04], [s * 0.094, 0.028, 0.1], [s * 0.096, 0.02, 0.148]], (t) => [fh(t), fw(t)], { ref: V(0, 1, 0), tubular: 40, radial: 24 });
      const fp = foot.attributes.position;
      for (let i = 0; i < fp.count; i++) if (fp.getY(i) < 0.004) fp.setY(i, 0.004);
      foot.computeVertexNormals();
      add('skin', foot, 'skin', COL.skin, { part: 'Стопа' });
    }
  }

  // Расположение пальцев кисти (общая функция для кожи и костей)
  function finger(s, k) {
    const L = [0.074, 0.082, 0.077, 0.062][k];
    const base = V(s * (0.276 + (1.5 - k) * 0.0172), 0.78, 0.014);
    const tip = V(base.x + s * (1.5 - k) * 0.004, 0.78 - L, 0.022);
    const mid = base.clone().lerp(tip, 0.5).add(V(0, 0, 0.003));
    return { base, tip, mid, L, r: [0.0084, 0.0088, 0.0082, 0.0072][k] };
  }

  // =====================================================================
  //  СКЕЛЕТ
  // =====================================================================
  // ---- позвоночник ----
  const spineCurve = new THREE.CatmullRomCurve3([V(0, 0.95, -0.045), V(0, 1.02, -0.032), V(0, 1.10, -0.045), V(0, 1.20, -0.064), V(0, 1.30, -0.068), V(0, 1.40, -0.05), V(0, 1.46, -0.034), V(0, 1.52, -0.03), V(0, 1.575, -0.034)]);
  const spineTab = spineCurve.getSpacedPoints(400);
  function spineAt(y) {
    let i = 0;
    while (i < spineTab.length - 2 && spineTab[i + 1].y < y) i++;
    const a = spineTab[i], b = spineTab[i + 1];
    const t = THREE.MathUtils.clamp((y - a.y) / (b.y - a.y || 1), 0, 1);
    return { p: a.clone().lerp(b, t), tan: b.clone().sub(a).normalize() };
  }
  const vertebraR = (y) => (y > 1.43 ? 0.0095 : y > 1.1 ? 0.011 + 0.003 * ((1.42 - y) / 0.31) : 0.017 + 0.002 * ((1.085 - y) / 0.12));
  {
    const levels = [];
    for (let i = 0; i < 5; i++) levels.push({ y: 0.965 + i * 0.03, type: 'L', n: 5 - i, name: `Поясничный позвонок L${5 - i}` });
    for (let i = 0; i < 12; i++) levels.push({ y: 1.112 + i * 0.028, type: 'T', n: 12 - i, name: `Грудной позвонок Th${12 - i}` });
    for (let i = 0; i < 7; i++) levels.push({ y: 1.443 + i * 0.0195, type: 'C', n: 7 - i, name: `Шейный позвонок C${7 - i}` });
    const discs = [];
    levels.forEach((L, idx) => {
      const { p, tan } = spineAt(L.y);
      const rb = vertebraR(L.y);
      const h = L.type === 'C' ? 0.0135 : L.type === 'T' ? 0.02 : 0.023;
      const canal = L.type === 'C' ? 0.0075 : L.type === 'T' ? 0.0062 : 0.0078;
      const parts = [];
      parts.push(new THREE.CylinderGeometry(rb, rb * 1.03, h * 0.78, 20));
      const ring = new THREE.TorusGeometry(canal + 0.0018, 0.0026, 6, 16);
      ring.rotateX(PI / 2);
      ring.translate(0, 0, -(rb + canal * 0.9));
      parts.push(ring);
      const spLen = L.type === 'C' ? 0.016 : L.type === 'T' ? 0.03 : 0.026;
      const ang = L.type === 'T' ? 0.75 : L.type === 'L' ? 0.1 : 0.25;
      const sp = new THREE.BoxGeometry(0.0048, 0.0065, spLen);
      sp.rotateX(-ang);
      const S = V(0, 0, -(rb + 1.7 * canal));
      const d = V(0, -Math.sin(ang), -Math.cos(ang));
      sp.translate(...S.clone().addScaledVector(d, spLen / 2).toArray());
      parts.push(sp);
      const tw = L.type === 'C' ? 0.018 : L.type === 'T' ? 0.026 : 0.03;
      const tr = new THREE.BoxGeometry(tw * 2, 0.005, 0.006);
      tr.translate(0, 0, -(rb + canal * 0.8));
      if (L.type === 'T') tr.rotateX(0);
      parts.push(tr);
      const g = mergeParts(parts);
      const phi = Math.atan2(tan.z, tan.y);
      g.applyMatrix4(new THREE.Matrix4().makeRotationX(phi).setPosition(p));
      add('spine', g, 'bone', COL.bone, { part: L.name, anchor: L.type === 'T' && L.n === 8 });
      if (idx < levels.length - 1) {
        const yd = (L.y + levels[idx + 1].y) / 2;
        const q = spineAt(yd);
        const dg = new THREE.CylinderGeometry(vertebraR(yd) * 0.96, vertebraR(yd) * 0.96, (levels[idx + 1].y - L.y) * 0.24, 18);
        dg.applyMatrix4(new THREE.Matrix4().makeRotationX(Math.atan2(q.tan.z, q.tan.y)).setPosition(q.p));
        discs.push(dg);
      }
    });
    add('spine', mergeParts(discs), 'bone', COL.disc, { part: 'Межпозвоночные диски' });
    // крестец и копчик
    const sw = interp([[0, 0.05], [0.6, 0.032], [1, 0.014]]);
    add('spine', varTube([[0, 0.952, -0.048], [0, 0.91, -0.072], [0, 0.87, -0.077], [0, 0.85, -0.072]], (t) => [0.014 - 0.006 * t, sw(t)], { ref: V(0, 0, 1), tubular: 20, radial: 16 }), 'bone', COL.bone, { part: 'Крестец (5 сросшихся позвонков)' });
    add('spine', varTube([[0, 0.85, -0.072], [0, 0.835, -0.066], [0, 0.825, -0.056]], (t) => 0.006 - 0.004 * t, { tubular: 10, radial: 8 }), 'bone', COL.bone, { part: 'Копчик' });
  }

  // ---- череп ----
  {
    const cav = (x, y, z) => {
      // глазницы и грушевидное отверстие носа в координатах лицевого эллипсоида
      let k = 0;
      for (const sx of SIDES) {
        const d = Math.hypot((x - sx * 0.024) / 0.017, (y - 0.03) / 0.016, (z - 0.04) / 0.03);
        k = Math.max(k, 1 - d);
      }
      const dn = Math.hypot(x / 0.009, (y + 0.004) / 0.016, (z - 0.042) / 0.03);
      return Math.max(k, (1 - dn) * 0.9, 0);
    };
    const cranium = blob(0.072, 0.078, 0.092, (v, p) => {
      if (v.z > 0.5) p.z *= 0.97;
      if (v.y < -0.35) p.y = -0.35 * 0.078 + (p.y + 0.35 * 0.078) * 0.35;
    });
    add('skull', cranium, 'bone', COL.bone, { pos: V(0, 1.668, -0.012), part: 'Мозговой череп', anchor: true });
    const face = blob(0.05, 0.046, 0.043, (v, p) => {
      const k = cav(p.x, p.y, p.z);
      if (k > 0) p.multiplyScalar(1 - 0.45 * k);
      if (v.y < -0.4) p.x *= 0.85;
    });
    paintNoise(face, COL.bone, { amp: 0.08, extra: (c, x, y, z) => { const k = cav(x, y, z * 1.15); if (k > 0.05) c.multiplyScalar(0.35 + 0.65 * (1 - Math.min(1, k * 3))); } });
    add('skull', face, 'bone', COL.bone, { pos: V(0, 1.622, 0.037), part: 'Лицевой череп (глазницы, носовая полость, верхняя челюсть)' });
    // скуловые дуги
    for (const s of SIDES) add('skull', varTube([[s * 0.04, 1.625, 0.06], [s * 0.062, 1.622, 0.03], [s * 0.066, 1.62, 0.0]], 0.0045, { tubular: 12, radial: 8 }), 'bone', COL.bone, { part: 'Скуловая дуга' });
    // нижняя челюсть
    const mr = interp([[0, 0.006], [0.2, 0.009], [0.5, 0.0105], [0.8, 0.009], [1, 0.006]]);
    add('skull', varTube([[-0.05, 1.612, -0.012], [-0.05, 1.565, -0.008], [-0.042, 1.548, 0.02], [-0.022, 1.542, 0.052], [0, 1.539, 0.064], [0.022, 1.542, 0.052], [0.042, 1.548, 0.02], [0.05, 1.565, -0.008], [0.05, 1.612, -0.012]], mr, { tubular: 60, radial: 12 }), 'bone', COL.bone, { part: 'Нижняя челюсть' });
    // зубы
    const teeth = [];
    for (const row of [{ y: 1.578, r: 1 }, { y: 1.562, r: 0.94 }]) {
      for (let i = 0; i < 16; i++) {
        const a = -1.35 + (i / 15) * 2.7;
        const g = new THREE.BoxGeometry(0.0055, 0.009, 0.0065);
        T(g, V(0.03 * Math.sin(a) * row.r, row.y, 0.022 + 0.034 * Math.cos(a) * row.r), [0, a, 0]);
        teeth.push(g);
      }
    }
    add('skull', mergeParts(teeth), 'bone', COL.teeth, { part: 'Зубы' });
  }

  // ---- рёбра, грудина ----
  const ribCurves = [];
  {
    const ribA = [0, 0.055, 0.08, 0.097, 0.108, 0.116, 0.121, 0.124, 0.125, 0.124, 0.12, 0.114, 0.104];
    const yS = (i) => 1.405 - (i - 1) * 0.031;
    const ribs = [], carts = [];
    for (let i = 1; i <= 12; i++) {
      const yv = 1.42 - (i - 1) * 0.028;
      const sp = spineAt(yv).p;
      const zFront = i === 1 ? 0.05 : i === 2 ? 0.068 : 0.079;
      const phiEnd = i <= 7 ? 0.42 : i <= 10 ? 0.55 : i === 11 ? 1.45 : 1.75;
      const b = (zFront - (sp.z - 0.008)) / (0.995 + Math.cos(0.42));
      const z0 = sp.z - 0.008 + 0.995 * b;
      const yEnd = i <= 7 ? yS(i) - 0.004 * (i - 1) : i <= 10 ? yv - 0.115 : yv - 0.06;
      const drop = yv - yEnd;
      for (const s of SIDES) {
        const pts = [];
        const N = 14;
        for (let k = 0; k <= N; k++) {
          const phi = (PI - 0.1) - ((PI - 0.1) - phiEnd) * (k / N);
          const w = k / N;
          pts.push(V(s * ribA[i] * Math.sin(phi), yv - drop * Math.pow(w, 1.3), z0 + b * Math.cos(phi)));
        }
        ribCurves.push({ i, s, pts, z0 });
        const rr = interp([[0, 0.8], [0.1, 1], [0.9, 1], [1, 0.85]]);
        ribs.push(varTube(pts, (t) => [0.0062 * rr(t), 0.0032 * rr(t)], { ref: V(0, 1, 0), tubular: 40, radial: 8 }));
        const E = pts[N];
        if (i <= 7) {
          const St = V(s * 0.016, yS(i), 0.082);
          carts.push(varTube([E, E.clone().lerp(St, 0.5).add(V(0, 0, 0.006)), St], 0.0042, { tubular: 12, radial: 8 }));
        } else if (i <= 10) {
          const J = V(s * (0.03 + 0.014 * (i - 8)), yS(7) - 0.012 - 0.02 * (i - 8), 0.081);
          carts.push(varTube([E, E.clone().lerp(J, 0.5).add(V(0, 0.004, 0.004)), J], 0.0036, { tubular: 12, radial: 8 }));
        }
      }
    }
    add('ribs', mergeParts(ribs), 'bone', COL.bone, { part: 'Рёбра (12 пар)', anchor: true });
    add('ribs', mergeParts(carts), 'bone', COL.cartilage, { part: 'Рёберные хрящи' });
    // грудина
    add('sternum', blob(0.022, 0.024, 0.0065), 'bone', COL.bone, { pos: V(0, 1.392, 0.074), part: 'Рукоятка грудины' });
    add('sternum', varTube([[0, 1.372, 0.0855], [0, 1.29, 0.086], [0, 1.215, 0.082]], (t) => [0.0055, 0.0135 + 0.002 * Math.sin(PI * t)], { ref: V(0, 0, 1), tubular: 20, radial: 12 }), 'bone', COL.bone, { part: 'Тело грудины', anchor: true });
    add('sternum', varTube([[0, 1.215, 0.081], [0, 1.188, 0.077]], (t) => [0.003, 0.008 * (1 - 0.7 * t)], { ref: V(0, 0, 1), tubular: 8, radial: 10 }), 'bone', COL.cartilage, { part: 'Мечевидный отросток' });
  }

  // ---- плечевой пояс ----
  for (const s of SIDES) {
    add('clavicles', varTube([[s * 0.018, 1.418, 0.062], [s * 0.05, 1.426, 0.058], [s * 0.09, 1.428, 0.042], [s * 0.13, 1.43, 0.012], [s * 0.16, 1.436, -0.012]], (t) => 0.0068 + 0.0015 * Math.abs(t - 0.5) * 2, { tubular: 36, radial: 10 }), 'bone', COL.bone, { part: s < 0 ? 'Правая ключица' : 'Левая ключица', anchor: s < 0 });
    // лопатка
    const A = V(s * 0.15, 1.385, 0), B = V(s * 0.065, 1.415, 0), C = V(s * 0.082, 1.225, 0);
    const scap = pillow((u, v, h) => {
      const p = A.clone().multiplyScalar(1 - u).add(B.clone().multiplyScalar(u * (1 - v))).add(C.clone().multiplyScalar(u * v));
      p.z = backZ(p.x, p.y) * 0.84 - h;
      return p;
    }, (u, v) => 0.0055 * Math.pow(Math.sin(PI * v), 0.5) * (1 - 0.5 * u) + 0.001, 14, 14);
    add('scapulae', scap, 'bone', COL.bone, { part: s < 0 ? 'Правая лопатка' : 'Левая лопатка', anchor: s < 0 });
    const zb = (x, y) => backZ(x, y) * 0.84 - 0.007;
    add('scapulae', varTube([[s * 0.07, 1.38, zb(0.07, 1.38)], [s * 0.12, 1.41, zb(0.12, 1.41)], [s * 0.162, 1.447, -0.03], [s * 0.172, 1.452, -0.002]], (t) => 0.0045 + 0.002 * t, { tubular: 20, radial: 8 }), 'bone', COL.bone, { part: 'Ость лопатки и акромион' });
    add('scapulae', varTube([[s * 0.135, 1.41, -0.025], [s * 0.14, 1.405, 0.015]], 0.004, { tubular: 6, radial: 8 }), 'bone', COL.bone, { part: 'Клювовидный отросток' });
    add('scapulae', blob(0.006, 0.014, 0.012), 'bone', COL.cartilage, { pos: V(s * 0.152, 1.39, -0.028), part: 'Суставная впадина' });

    // ---- плечевая кость ----
    add('humerus', blob(0.022, 0.022, 0.022), 'bone', COL.bone, { pos: V(s * 0.168, 1.392, -0.022), part: 'Головка плечевой кости' });
    add('humerus', varTube([[s * 0.176, 1.38, -0.02], [s * 0.205, 1.25, -0.02], [s * 0.228, 1.12, -0.022]], (t) => 0.0105 * (1 + 0.5 * Math.exp(-((t / 0.08) ** 2)) + 0.3 * Math.exp(-(((1 - t) / 0.1) ** 2))), { tubular: 30, radial: 12 }), 'bone', COL.bone, { part: 'Тело плечевой кости', anchor: s < 0 });
    add('humerus', blob(0.028, 0.012, 0.014), 'bone', COL.bone, { pos: V(s * 0.232, 1.108, -0.02), rot: [0, 0, s * 0.15], part: 'Мыщелок плечевой кости' });
    // ---- локтевая и лучевая ----
    add('ulna', blob(0.009, 0.014, 0.01), 'bone', COL.bone, { pos: V(s * 0.222, 1.108, -0.034), part: 'Локтевой отросток' });
    add('ulna', varTube([[s * 0.223, 1.105, -0.028], [s * 0.243, 0.99, -0.014], [s * 0.262, 0.872, -0.002]], (t) => 0.0068 - 0.0022 * t, { tubular: 30, radial: 10 }), 'bone', COL.bone, { part: 'Тело локтевой кости', anchor: s < 0 });
    add('ulna', blob(0.0065, 0.0065, 0.0065), 'bone', COL.bone, { pos: V(s * 0.262, 0.868, -0.002), part: 'Головка локтевой кости' });
    add('radius', blob(0.0085, 0.005, 0.0085), 'bone', COL.bone, { pos: V(s * 0.244, 1.098, -0.012), part: 'Головка лучевой кости' });
    add('radius', varTube([[s * 0.245, 1.094, -0.012], [s * 0.264, 0.98, 0.0], [s * 0.284, 0.874, 0.012]], (t) => 0.0055 * (1 + 0.8 * Math.exp(-(((1 - t) / 0.12) ** 2))), { tubular: 30, radial: 10 }), 'bone', COL.bone, { part: 'Тело лучевой кости', anchor: s < 0 });

    // ---- кости кисти ----
    const hb = [];
    const cx = 0.276;
    const carp = [[-0.013, 0.856], [-0.004, 0.857], [0.005, 0.857], [0.013, 0.854], [-0.012, 0.843], [-0.004, 0.843], [0.005, 0.843], [0.014, 0.842]];
    carp.forEach(([dx, y]) => hb.push(T(blob(0.0048, 0.0055, 0.0055, null, 2), V(s * (cx + dx), y, 0.012))));
    for (let k = 0; k < 4; k++) {
      const f = finger(s, k);
      const mStart = V(s * (cx + (1.5 - k) * 0.009), 0.837, 0.012);
      hb.push(varTube([mStart, f.base.clone().add(V(0, 0.004, 0))], (t) => 0.0034 * (1 + 0.5 * Math.exp(-((t / 0.15) ** 2)) + 0.6 * Math.exp(-(((1 - t) / 0.15) ** 2))), { tubular: 10, radial: 8 }));
      const fr = [0.45, 0.3, 0.25];
      let a = 0;
      fr.forEach((len, si) => {
        const c = new THREE.CatmullRomCurve3([f.base, f.mid, f.tip]);
        const p0 = c.getPointAt(Math.min(1, a + 0.02)), p1 = c.getPointAt(Math.min(1, a + len - 0.02));
        hb.push(varTube([p0, p1], 0.0031 * (1 - 0.15 * si), { tubular: 4, radial: 8 }));
        a += len;
      });
    }
    const th = [V(s * 0.288, 0.842, 0.016), V(s * 0.303, 0.815, 0.027), V(s * 0.312, 0.79, 0.036), V(s * 0.317, 0.772, 0.041)];
    for (let k = 0; k < 3; k++) hb.push(varTube([th[k].clone().lerp(th[k + 1], 0.06), th[k].clone().lerp(th[k + 1], 0.94)], 0.0038 - 0.0004 * k, { tubular: 4, radial: 8 }));
    add('handBones', mergeParts(hb), 'bone', COL.bone, { part: s < 0 ? 'Правая кисть: запястье, пясть, фаланги' : 'Левая кисть: запястье, пясть, фаланги', anchor: s < 0 });

    // ---- бедренная кость ----
    add('femur', blob(0.0205, 0.0205, 0.0205), 'bone', COL.bone, { pos: V(s * 0.083, 0.905, -0.005), part: 'Головка бедренной кости' });
    add('femur', varTube([[s * 0.083, 0.905, -0.005], [s * 0.125, 0.878, -0.008]], 0.0105, { tubular: 8, radial: 10 }), 'bone', COL.bone, { part: 'Шейка бедренной кости' });
    add('femur', blob(0.014, 0.02, 0.016), 'bone', COL.bone, { pos: V(s * 0.135, 0.882, -0.012), part: 'Большой вертел' });
    add('femur', varTube([[s * 0.127, 0.874, -0.008], [s * 0.11, 0.7, 0.0], [s * 0.09, 0.525, -0.008]], (t) => 0.0125 * (1 + 0.6 * Math.exp(-(((1 - t) / 0.1) ** 2))), { tubular: 30, radial: 12 }), 'bone', COL.bone, { part: 'Тело бедренной кости', anchor: s < 0 });
    add('femur', blob(0.03, 0.018, 0.025), 'bone', COL.bone, { pos: V(s * 0.09, 0.51, -0.008), part: 'Мыщелки бедренной кости' });
    add('femur', blob(0.007, 0.009, 0.007), 'bone', COL.bone, { pos: V(s * 0.108, 0.852, -0.018), part: 'Малый вертел' });
    // ---- надколенник ----
    add('patella', blob(0.018, 0.021, 0.0085, (v, p) => { if (v.y < 0) p.x *= 1 + 0.6 * v.y; }), 'bone', COL.bone, { pos: V(s * 0.09, 0.505, 0.04), part: s < 0 ? 'Правый надколенник' : 'Левый надколенник', anchor: s < 0 });
    // ---- голень ----
    add('tibia', blob(0.03, 0.013, 0.024), 'bone', COL.bone, { pos: V(s * 0.09, 0.48, -0.005), part: 'Мыщелки большеберцовой кости' });
    add('tibia', varTube([[s * 0.09, 0.48, -0.002], [s * 0.088, 0.3, 0.002], [s * 0.084, 0.09, -0.004]], (t) => 0.0115 * (1 + 0.5 * Math.exp(-((t / 0.1) ** 2)) + 0.3 * Math.exp(-(((1 - t) / 0.08) ** 2))), { tubular: 30, radial: 12 }), 'bone', COL.bone, { part: 'Тело большеберцовой кости', anchor: s < 0 });
    add('tibia', blob(0.009, 0.012, 0.011), 'bone', COL.bone, { pos: V(s * 0.074, 0.077, -0.004), part: 'Медиальная лодыжка' });
    add('fibula', blob(0.009, 0.01, 0.009), 'bone', COL.bone, { pos: V(s * 0.115, 0.465, -0.015), part: 'Головка малоберцовой кости' });
    add('fibula', varTube([[s * 0.115, 0.46, -0.015], [s * 0.112, 0.27, -0.014], [s * 0.107, 0.075, -0.012]], 0.0055, { tubular: 30, radial: 8 }), 'bone', COL.bone, { part: 'Тело малоберцовой кости', anchor: s < 0 });
    add('fibula', blob(0.008, 0.013, 0.009), 'bone', COL.bone, { pos: V(s * 0.106, 0.067, -0.014), part: 'Латеральная лодыжка' });
    // ---- кости стопы ----
    const fb = [];
    fb.push(T(blob(0.016, 0.012, 0.022, null, 3), V(s * 0.085, 0.062, -0.008)));
    fb.push(T(blob(0.015, 0.02, 0.033, null, 3), V(s * 0.087, 0.034, -0.03), [0.25, 0, 0]));
    fb.push(T(blob(0.014, 0.009, 0.008, null, 2), V(s * 0.078, 0.052, 0.02)));
    fb.push(T(blob(0.011, 0.011, 0.012, null, 2), V(s * 0.102, 0.036, 0.022)));
    [0.066, 0.077, 0.088].forEach((x) => fb.push(T(blob(0.0055, 0.009, 0.008, null, 2), V(s * x, 0.045, 0.036))));
    const xm = [0.068, 0.08, 0.09, 0.1, 0.11], xt = [0.07, 0.085, 0.098, 0.11, 0.12];
    for (let k = 0; k < 5; k++) {
      const a = V(s * xm[k], 0.038 - k * 0.002, 0.046 + (k === 4 ? -0.01 : 0)), b = V(s * xt[k], 0.016, 0.112 - k * 0.004);
      fb.push(varTube([a, b], (t) => (k === 0 ? 0.0055 : 0.0036) * (1 + 0.4 * Math.exp(-(((1 - t) / 0.15) ** 2))), { tubular: 8, radial: 8 }));
      const segs = k === 0 ? [0.024, 0.02] : [0.014, 0.009, 0.007];
      let p = b.clone();
      segs.forEach((len, si) => {
        const q = p.clone().add(V(0, -0.002, len));
        fb.push(varTube([p.clone().add(V(0, 0, 0.002)), q], (k === 0 ? 0.0052 : 0.0032) * (1 - 0.15 * si), { tubular: 4, radial: 8 }));
        p = q;
      });
    }
    add('footBones', mergeParts(fb), 'bone', COL.bone, { part: s < 0 ? 'Правая стопа: предплюсна, плюсна, фаланги' : 'Левая стопа: предплюсна, плюсна, фаланги', anchor: s < 0 });

    // ---- таз ----
    const wing = new THREE.SphereGeometry(1, 26, 14, s > 0 ? PI - 1.25 : -1.15, 2.4, 0.55, 1.15);
    wing.scale(0.068, 0.08, 0.062);
    add('pelvis', wing, 'bone', COL.bone, { pos: V(s * 0.052, 0.915, -0.012), part: 'Подвздошная кость (крыло)', anchor: s < 0 });
    const ringG = new THREE.TorusGeometry(0.026, 0.0075, 8, 28);
    add('pelvis', ringG, 'bone', COL.bone, { pos: V(s * 0.058, 0.85, 0.03), rot: [0, s * 0.9, 0], part: 'Седалищная и лобковая кости' });
    add('pelvis', new THREE.TorusGeometry(0.02, 0.0065, 8, 20), 'bone', COL.bone, { pos: V(s * 0.088, 0.905, -0.005), rot: [0, PI / 2, 0], part: 'Вертлужная впадина' });
    add('pelvis', varTube([[s * 0.07, 0.872, 0.008], [s * 0.086, 0.9, -0.004]], 0.009, { tubular: 6, radial: 8 }), 'bone', COL.bone, { part: 'Тело тазовой кости' });
    add('pelvis', blob(0.012, 0.012, 0.012), 'bone', COL.bone, { pos: V(s * 0.06, 0.826, -0.03), part: 'Седалищный бугор' });
  }
  add('pelvis', varTube([[-0.045, 0.86, 0.05], [-0.015, 0.85, 0.066], [0.015, 0.85, 0.066], [0.045, 0.86, 0.05]], 0.0075, { tubular: 20, radial: 8 }), 'bone', COL.bone, { part: 'Лобковые кости и симфиз' });

  // =====================================================================
  //  МЫШЦЫ
  // =====================================================================
  const bump = (u, v) => Math.pow(Math.sin(PI * u), 0.55) * Math.pow(Math.sin(PI * v), 0.55);
  function torsoMuscle(id, { y0, y1, th, thick, inset, nu = 20, nv = 28, part, anchor, color = COL.muscle }) {
    const g = pillow((u, v, h) => {
      const y = y0 + (y1 - y0) * v;
      const [a, b] = th(v);
      return torsoPt(a + (b - a) * u, y, -inset - 0.005 + h);
    }, thick, nu, nv);
    return add(id, g, 'muscle', color, { part, anchor });
  }
  const spindle = (peak, at = 0.5, tail = 0.004) => (t) => tail + (peak - tail) * Math.pow(Math.sin(PI * Math.min(1, t <= at ? (t / at) * 0.5 : 0.5 + ((t - at) / (1 - at)) * 0.5)), 0.7);
  const MT = (pts, r, opts = {}) => varTube(pts, r, { tubular: 36, radial: 16, ...opts });

  for (const s of SIDES) {
    const side = s < 0 ? 'правая' : 'левая';
    torsoMuscle('pectoralis', { y0: 1.215, y1: 1.405, th: (v) => [s * 0.09, s * (0.6 + 0.55 * Math.pow(v, 0.8))], thick: (u, v) => 0.016 * bump(u, v) * (1 - 0.35 * u) + 0.0005, inset: 0.014, part: `Большая грудная (${side})`, anchor: s < 0 });
    torsoMuscle('rectusAbdominis', {
      y0: 0.865, y1: 1.235, th: (v) => [s * 0.022, s * (0.24 + 0.09 * v)],
      thick: (u, v) => { let k = 1; for (const c of [0.55, 0.72, 0.87]) k -= 0.45 * Math.exp(-(((v - c) / 0.025) ** 2)); return 0.011 * bump(u, v) * k + 0.0005; },
      inset: 0.012, nv: 48, part: `Прямая мышца живота (${side} половина)`, anchor: s < 0,
    });
    torsoMuscle('obliques', { y0: 0.9, y1: 1.22, th: (v) => [s * (0.33 + 0.06 * v), s * (1.85 - 0.2 * v)], thick: (u, v) => 0.009 * bump(u, v) + 0.0005, inset: 0.013, part: `Наружная косая (${side})`, anchor: s < 0, color: '#a33a30' });
    torsoMuscle('latissimus', { y0: 0.93, y1: 1.36, th: (v) => [s * (PI - 0.05 - (PI - 0.05 - 1.95) * smoothstep(0.55, 1, v)), s * (2.25 - 0.65 * v)], thick: (u, v) => 0.011 * bump(u, v) + 0.0005, inset: 0.015, part: `Широчайшая мышца спины (${side})`, anchor: s < 0, color: '#a5322e' });

    add('deltoid', MT([[s * 0.15, 1.432, -0.006], [s * 0.19, 1.408, -0.01], [s * 0.207, 1.34, -0.012], [s * 0.217, 1.28, -0.014]], interp([[0, 0.03], [0.3, 0.046], [0.7, 0.035], [1, 0.006]])), 'muscle', '#ad3a31', { part: `Дельтовидная (${side})`, anchor: s < 0 });
    add('biceps', MT([[s * 0.192, 1.36, 0.004], [s * 0.21, 1.25, 0.008], [s * 0.228, 1.14, 0.004], [s * 0.236, 1.105, 0.0]], spindle(0.019, 0.55, 0.004)), 'muscle', COL.muscle, { part: `Бицепс (${side})`, anchor: s < 0 });
    add('triceps', MT([[s * 0.188, 1.37, -0.03], [s * 0.208, 1.26, -0.035], [s * 0.226, 1.14, -0.034], [s * 0.226, 1.11, -0.032]], spindle(0.02, 0.4, 0.005)), 'muscle', '#a03330', { part: `Трицепс (${side})`, anchor: s < 0 });
    add('forearmMuscles', MT([[s * 0.232, 1.1, 0.0], [s * 0.25, 1.0, 0.008], [s * 0.268, 0.9, 0.012]], interp([[0, 0.01], [0.2, 0.019], [0.6, 0.013], [1, 0.004]])), 'muscle', '#ab3832', { part: `Сгибатели кисти и пальцев (${side})`, anchor: s < 0 });
    add('forearmMuscles', MT([[s * 0.238, 1.1, -0.026], [s * 0.258, 1.0, -0.02], [s * 0.276, 0.9, -0.006]], interp([[0, 0.01], [0.2, 0.017], [0.6, 0.012], [1, 0.004]])), 'muscle', '#a2302c', { part: `Разгибатели кисти и пальцев (${side})` });

    add('gluteus', blob(0.07, 0.088, 0.044), 'muscle', '#a5322d', { pos: V(s * 0.078, 0.88, -0.07), rot: [0, 0, s * 0.3], part: `Большая ягодичная (${side})`, anchor: s < 0 });
    add('gluteus', blob(0.058, 0.038, 0.032), 'muscle', '#b03b33', { pos: V(s * 0.112, 0.95, -0.045), rot: [0, s * 0.3, s * 0.2], part: `Средняя ягодичная (${side})` });

    add('quadriceps', MT([[s * 0.104, 0.87, 0.03], [s * 0.1, 0.72, 0.034], [s * 0.093, 0.56, 0.032]], spindle(0.028, 0.5, 0.006)), 'muscle', '#ad3732', { part: `Прямая мышца бедра (${side})`, anchor: s < 0 });
    add('quadriceps', MT([[s * 0.13, 0.85, 0.0], [s * 0.122, 0.7, 0.012], [s * 0.108, 0.55, 0.024]], spindle(0.028, 0.45, 0.006)), 'muscle', '#a2312d', { part: `Латеральная широкая мышца бедра (${side})` });
    add('quadriceps', MT([[s * 0.075, 0.72, 0.016], [s * 0.069, 0.6, 0.022], [s * 0.078, 0.535, 0.03]], spindle(0.024, 0.7, 0.006)), 'muscle', '#a83530', { part: `Медиальная широкая мышца бедра (${side})` });
    add('quadriceps', MT([[s * 0.092, 0.56, 0.036], [s * 0.09, 0.505, 0.047], [s * 0.09, 0.45, 0.032]], 0.0055, { tubular: 16, radial: 8 }), 'organ', COL.tendon, { part: 'Сухожилие и связка надколенника' });
    add('hamstrings', MT([[s * 0.115, 0.86, -0.05], [s * 0.118, 0.7, -0.04], [s * 0.112, 0.53, -0.03]], spindle(0.025, 0.5, 0.005)), 'muscle', '#a5332e', { part: `Двуглавая мышца бедра (${side})`, anchor: s < 0 });
    add('hamstrings', MT([[s * 0.08, 0.86, -0.054], [s * 0.075, 0.7, -0.042], [s * 0.07, 0.54, -0.03]], spindle(0.023, 0.5, 0.005)), 'muscle', '#9f302c', { part: `Полусухожильная и полуперепончатая (${side})` });
    add('sartorius', MT([[s * 0.132, 0.915, 0.045], [s * 0.12, 0.8, 0.058], [s * 0.088, 0.68, 0.048], [s * 0.066, 0.56, 0.02], [s * 0.07, 0.47, 0.004]], (t) => [0.0085, 0.0045], { tubular: 50, radial: 10 }), 'muscle', '#b4423a', { part: `Портняжная (${side})`, anchor: s < 0 });
    add('gastrocnemius', MT([[s * 0.075, 0.47, -0.03], [s * 0.075, 0.38, -0.035], [s * 0.08, 0.25, -0.028]], spindle(0.021, 0.42, 0.005)), 'muscle', '#a8352f', { part: `Медиальная головка (${side})`, anchor: s < 0 });
    add('gastrocnemius', MT([[s * 0.103, 0.47, -0.03], [s * 0.102, 0.39, -0.034], [s * 0.095, 0.27, -0.028]], spindle(0.019, 0.42, 0.005)), 'muscle', '#a1302c', { part: `Латеральная головка (${side})` });
    add('gastrocnemius', MT([[s * 0.088, 0.26, -0.03], [s * 0.086, 0.15, -0.033], [s * 0.086, 0.06, -0.05]], 0.005, { tubular: 16, radial: 8 }), 'organ', COL.tendon, { part: 'Ахиллово (пяточное) сухожилие' });
    add('tibialisAnterior', MT([[s * 0.1, 0.46, 0.022], [s * 0.098, 0.3, 0.018], [s * 0.086, 0.13, 0.01], [s * 0.084, 0.07, 0.016]], interp([[0, 0.008], [0.15, 0.015], [0.5, 0.011], [0.75, 0.004], [1, 0.003]])), 'muscle', '#ab3832', { part: `Передняя большеберцовая (${side})`, anchor: s < 0 });
    add('sternocleidomastoid', MT([[s * 0.052, 1.585, -0.02], [s * 0.034, 1.52, 0.008], [s * 0.018, 1.45, 0.034]], interp([[0, 0.006], [0.4, 0.0085], [1, 0.005]])), 'muscle', '#a9382f', { part: `Грудино‑ключично‑сосцевидная (${side})`, anchor: s < 0 });
  }
  {
    const w = interp([[0, 0.04], [0.3, 0.38], [0.52, 0.8], [0.62, 1.2], [0.7, 1.05], [0.82, 0.72], [1, 0.55]]);
    torsoMuscle('trapezius', { y0: 1.11, y1: 1.58, th: (v) => [PI - w(v), PI + w(v)], thick: (u, v) => 0.011 * bump(u, v) * (1 - 0.5 * smoothstep(0.75, 1, v)) + 0.0005, inset: 0.011, nu: 36, nv: 40, part: 'Трапециевидная мышца', anchor: true, color: '#a73530' });
  }
  // диафрагма
  {
    const g = new THREE.SphereGeometry(1, 48, 16, 0, PI * 2, 0, 1.7);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      p.setY(i, p.getY(i) - 0.13 * Math.exp(-((x / 0.25) ** 2)) + 0.05 * -x);
    }
    g.scale(0.135, 0.075, 0.098);
    g.computeVertexNormals();
    anim.diaphragm = add('diaphragm', g, 'organ', '#b44c40', { pos: V(0, 1.085, -0.008), side: THREE.DoubleSide, opacity: 0.88, part: 'Купол диафрагмы', anchor: true });
    anim.diaphragmY = 1.085;
  }

  // =====================================================================
  //  ВНУТРЕННИЕ ОРГАНЫ
  // =====================================================================
  // ---- головной мозг ----
  {
    const brainGroup = new THREE.Group();
    root.add(brainGroup);
    for (const s of SIDES) {
      const g = blob(0.049, 0.052, 0.078, (v, p) => {
        if (v.x * -s > 0) p.x *= 0.34;
        if (v.y < -0.3) p.y = -0.3 * 0.052 + (p.y + 0.3 * 0.052) * 0.55;
        if (v.y < 0.1 && v.z > -0.3 && v.z < 0.5 && v.x * s > 0) p.x *= 1.08; // височная доля
        const n = fbm(p.x * 160 + 3, p.y * 160, p.z * 160, 2);
        const ridge = 1 - Math.abs(2 * n - 1);
        p.addScaledVector(v, ridge * 0.0032);
      }, 6);
      paintNoise(g, '#f2b0aa', { amp: 0.06, extra: (c, x, y, z) => { const n = fbm(x * 160 + 3, y * 160, z * 160, 2); const r = 1 - Math.abs(2 * n - 1); c.multiplyScalar(0.5 + 0.6 * r); } });
      add('brain', g, 'organ', '#f2b0aa', { pos: V(s * 0.0185, 1.672, -0.008), part: s < 0 ? 'Правое полушарие большого мозга' : 'Левое полушарие большого мозга', anchor: s < 0, parent: brainGroup });
    }
    const cb = blob(0.046, 0.022, 0.03);
    paintNoise(cb, '#d98f96', { amp: 0.05, extra: (c, x, y) => c.multiplyScalar(0.8 + 0.2 * Math.abs(Math.sin(y * 900))) });
    add('brain', cb, 'organ', '#d98f96', { pos: V(0, 1.618, -0.058), part: 'Мозжечок', parent: brainGroup });
    add('brain', varTube([[0, 1.64, -0.02], [0, 1.605, -0.03], [0, 1.575, -0.042]], (t) => 0.0115 - 0.004 * t, { tubular: 12, radial: 12 }), 'organ', '#dcb0a0', { part: 'Ствол мозга (средний мозг, мост, продолговатый мозг)', parent: brainGroup });
  }
  // ---- щитовидная железа ----
  for (const s of SIDES) add('thyroid', blob(0.008, 0.019, 0.009), 'organ', '#d1495b', { pos: V(s * 0.016, 1.465, 0.026), rot: [0, 0, s * 0.15], part: s < 0 ? 'Правая доля' : 'Левая доля', anchor: s < 0 });
  add('thyroid', varTube([[-0.012, 1.455, 0.03], [0, 1.453, 0.033], [0.012, 1.455, 0.03]], 0.005, { tubular: 10, radial: 8 }), 'organ', '#d1495b', { part: 'Перешеек' });
  // ---- трахея и бронхи ----
  add('trachea', varTube([[0, 1.535, 0.022], [0, 1.46, 0.02], [0, 1.37, 0.01], [0, 1.295, -0.002]], (t) => 0.0085 * (1 + 0.09 * Math.max(0, Math.cos(t * PI * 2 * 18))), { tubular: 160, radial: 16 }), 'organ', '#bfe0ea', { part: 'Трахея (хрящевые полукольца)', anchor: true });
  add('trachea', blob(0.016, 0.014, 0.014), 'organ', '#a9d3e0', { pos: V(0, 1.535, 0.024), part: 'Гортань (начало дыхательных путей)' });
  const lungDefs = [
    { id: 'lungR', s: -1, c: V(-0.066, 1.28, -0.008), r: [0.06, 0.135, 0.076] },
    { id: 'lungL', s: 1, c: V(0.07, 1.272, -0.008), r: [0.055, 0.13, 0.074] },
  ];
  {
    const R = rng(11);
    const br = [];
    const trBottom = V(0, 1.295, -0.002);
    const inLung = (p) => lungDefs.some((L) => ((p.x - L.c.x) / L.r[0]) ** 2 + ((p.y - L.c.y) / L.r[1]) ** 2 + ((p.z - L.c.z) / L.r[2]) ** 2 < 0.62);
    function branch(a, dir, len, r, depth) {
      let b = a.clone().addScaledVector(dir, len);
      let tries = 0;
      while (!inLung(b) && depth < 3 && tries < 6) { len *= 0.7; b = a.clone().addScaledVector(dir, len); tries++; }
      br.push(varTube([a, a.clone().lerp(b, 0.5), b], r, { tubular: 6, radial: 7, caps: true }));
      if (depth >= 4) return;
      for (let k = 0; k < 2; k++) {
        const d = dir.clone().add(V((R() - 0.5) * 1.1, (R() - 0.5) * 1.1 - 0.25, (R() - 0.5) * 1.1)).normalize();
        branch(b, d, len * 0.72, r * 0.72, depth + 1);
      }
    }
    branch(trBottom, V(-0.85, -0.5, -0.1).normalize(), 0.03, 0.0065, 0);
    branch(trBottom, V(0.9, -0.35, -0.1).normalize(), 0.038, 0.0058, 0);
    add('bronchi', mergeParts(br), 'organ', '#bfe0ea', { part: 'Главные, долевые и сегментарные бронхи', anchor: true });
  }
  // ---- лёгкие ----
  anim.lungs = [];
  for (const L of lungDefs) {
    const g = new THREE.Group();
    g.position.copy(L.c);
    root.add(g);
    anim.lungs.push(g);
    const s = L.s;
    const geo = blob(L.r[0], L.r[1], L.r[2], (v, p) => {
      // верхушка округлая (купол над ключицей), книзу лёгкое расширяется
      const f = 1 - 0.4 * Math.pow(smoothstep(0.0, 1, v.y), 1.8);
      p.x *= f; p.z *= f;
      p.y -= L.r[1] * 0.55 * Math.max(0, v.y - 0.5) ** 2;   // верхушка куполом, а не остриём
      if (v.x * -s > 0) p.x *= 0.58;                 // медиальная поверхность (обращена к сердцу)
      else p.x *= 1 + 0.08 * (1 - v.y * v.y);         // рёберная поверхность выпуклая
      if (v.z > 0) p.z *= 0.86;                       // передний край тоньше
      if (v.z < 0 && v.y < 0) p.y *= 1 + 0.22 * -v.z; // сзади лёгкое опускается ниже
      if (v.y < 0) p.y += 0.35 * L.r[1] * (1 - (v.x * v.x + v.z * v.z)) * smoothstep(0, -1, v.y); // вогнутое основание
      if (s > 0 && v.x < 0 && v.z > 0 && v.y < 0.25) p.x *= 0.62 + 0.38 * smoothstep(0.7, 0.2, v.z); // сердечная вырезка
    });
    paintNoise(geo, '#f08a94', {
      amp: 0.14, freq: 120,
      extra: (c, x, y, z) => {
        const nx = x / L.r[0], ny = y / L.r[1], nz = z / L.r[2];
        const obl = Math.abs(ny + 0.7 * nz);
        let dark = obl < 0.045 ? 0.55 : 1;
        if (s < 0 && Math.abs(ny - 0.12) < 0.03 && ny + 0.7 * nz > 0 && nz > -0.2) dark = 0.55; // горизонтальная щель (правое)
        c.multiplyScalar(dark);
      },
    });
    add(L.id, geo, 'organ', '#f08a94', { parent: g, opacity: 0.86, part: s < 0 ? 'Правое лёгкое: верхняя, средняя и нижняя доли' : 'Левое лёгкое: верхняя и нижняя доли', anchor: true });
  }
  // ---- сердце ----
  {
    const hg = new THREE.Group();
    hg.position.set(0.018, 1.235, 0.035);
    root.add(hg);
    anim.heart = hg;
    const inner = new THREE.Group();
    inner.rotation.set(-0.35, 0, 0.75);
    hg.add(inner);
    const vent = blob(0.04, 0.055, 0.036, (v, p) => {
      const f = 0.55 + 0.45 * smoothstep(-1, 0.4, v.y);
      p.x *= f; p.z *= f;
    });
    paintNoise(vent, '#c4242e', { amp: 0.12, extra: (c, x, y, z) => { if (Math.abs(x - 0.004) < 0.0035 && z > 0) c.multiplyScalar(0.7); } });
    add('heart', vent, 'organ', '#c4242e', { parent: inner, part: 'Желудочки сердца (правый и левый)', anchor: true });
    add('heart', blob(0.024, 0.024, 0.022), 'organ', '#8e2a33', { parent: inner, pos: V(-0.028, 0.035, 0.004), part: 'Правое предсердие' });
    add('heart', blob(0.022, 0.02, 0.022), 'organ', '#93303a', { parent: inner, pos: V(0.016, 0.042, -0.02), part: 'Левое предсердие' });
    add('heart', blob(0.011, 0.007, 0.012), 'organ', '#8e2a33', { parent: inner, pos: V(-0.03, 0.05, 0.02), part: 'Ушко правого предсердия' });
    add('heart', varTube([[0.0, 0.044, 0.019], [0.006, 0.01, 0.034], [0.01, -0.03, 0.023], [0.008, -0.048, 0.01]], 0.0022, { tubular: 16, radial: 6 }), 'artery', '#c8202a', { parent: inner, part: 'Передняя межжелудочковая (коронарная) артерия' });
    add('heart', varTube([[-0.03, 0.022, 0.01], [-0.026, 0.0, 0.022], [-0.01, -0.02, 0.027]], 0.0018, { tubular: 12, radial: 6 }), 'artery', '#c8202a', { parent: inner, part: 'Правая коронарная артерия' });
  }
  // ---- пищевод, желудок ----
  add('esophagus', varTube([[0, 1.53, 0.008], [0, 1.45, -0.002], [0.003, 1.35, -0.02], [0.008, 1.25, -0.035], [0.015, 1.16, -0.026], [0.026, 1.095, -0.006]], 0.0065, { tubular: 60, radial: 12 }), 'organ', '#d4694f', { part: 'Пищевод', anchor: true });
  add('stomach', varTube([[0.025, 1.095, -0.005], [0.055, 1.115, -0.005], [0.085, 1.09, 0.01], [0.09, 1.04, 0.035], [0.065, 1.0, 0.052], [0.025, 0.985, 0.056], [-0.005, 0.995, 0.052], [-0.025, 1.012, 0.04]], interp([[0, 0.012], [0.12, 0.03], [0.35, 0.036], [0.6, 0.032], [0.8, 0.021], [1, 0.0105]]), { tubular: 70, radial: 24 }), 'organ', '#ee8f6a', { part: 'Желудок: кардия, дно, тело, привратник', anchor: true });
  // ---- печень и желчный пузырь ----
  {
    // клиновидная форма: массивная правая доля, тонкая левая доля, уходящая за среднюю линию;
    // верхняя поверхность выпуклая (под куполом диафрагмы), нижний передний край острый
    const g = blob(0.108, 0.064, 0.072, (v, p) => {
      p.y *= 1 - 0.6 * smoothstep(-0.6, 1, v.x);
      if (v.y < 0) p.y *= 0.62;
      if (v.y < 0 && v.z > 0) p.y *= 1 - 0.5 * v.z;                 // острый нижний край
      if (v.y < 0 && v.x < -0.3) p.y *= 1 + 0.35 * smoothstep(-0.3, -0.9, v.x); // правая доля ниже
      if (v.x > 0.45) p.z *= 1 - 0.45 * smoothstep(0.45, 1, v.x);  // заострённая левая доля
      if (v.y > 0) p.y *= 1 + 0.12 * (1 - v.x * v.x);
    }, 6);
    paintNoise(g, '#9c3420', { amp: 0.12, extra: (c, x, y, z) => { if (Math.abs(x - 0.03) < 0.003 && z > 0.02 && y > -0.01) c.multiplyScalar(0.7); } });
    add('liver', g, 'organ', '#9c3420', { pos: V(-0.035, 1.085, 0.018), rot: [0, 0, 0.08], part: 'Печень: правая и левая доли', anchor: true });
  }
  add('gallbladder', varTube([[-0.04, 1.022, 0.07], [-0.042, 1.04, 0.055], [-0.035, 1.06, 0.035]], interp([[0, 0.013], [0.5, 0.011], [1, 0.004]]), { tubular: 16, radial: 14 }), 'organ', '#4fb33a', { part: 'Желчный пузырь', anchor: true });
  // ---- поджелудочная, селезёнка ----
  add('pancreas', varTube([[-0.022, 0.995, 0.01], [0.0, 1.005, 0.0], [0.03, 1.015, -0.015], [0.06, 1.03, -0.025], [0.09, 1.045, -0.03]], (t) => interp([[0, 0.017], [0.25, 0.012], [0.7, 0.0105], [1, 0.006]])(t) * (1 + 0.12 * Math.sin(t * 45)), { tubular: 60, radial: 14 }), 'organ', '#f2c24c', { part: 'Поджелудочная железа: головка, тело, хвост', anchor: true, freq: 220 });
  add('spleen', blob(0.022, 0.048, 0.033, (v, p) => { if (v.x < 0) p.x *= 0.5; }), 'organ', '#8b2f7a', { pos: V(0.1, 1.075, -0.04), rot: [-0.3, 0, 0.3], part: 'Селезёнка', anchor: true });
  // ---- кишечник ----
  {
    const duo = [V(-0.025, 1.012, 0.04), V(-0.045, 1.0, 0.025), V(-0.046, 0.975, 0.01), V(-0.025, 0.964, 0.0), V(0.005, 0.968, 0.0), V(0.026, 0.982, 0.004)];
    add('smallIntestine', varTube(duo, 0.0115, { tubular: 40, radial: 12 }), 'organ', '#f3b39a', { part: 'Двенадцатиперстная кишка' });
    const R = rng(5);
    const pts = [V(0.026, 0.982, 0.004), V(0.06, 0.972, 0.03)];
    const rows = [0.964, 0.948, 0.932, 0.916, 0.9, 0.884, 0.87];
    rows.forEach((y, ri) => {
      const dirL = ri % 2 === 0;
      const z = ri % 2 === 0 ? 0.052 : 0.028;
      for (let k = 0; k <= 4; k++) {
        const t = k / 4;
        const x = dirL ? 0.07 - t * 0.135 : -0.065 + t * 0.135;
        pts.push(V(x + (R() - 0.5) * 0.008, y + Math.sin(k * 2.1 + ri) * 0.005, z + (R() - 0.5) * 0.016));
      }
    });
    pts.push(V(-0.072, 0.882, 0.03), V(-0.084, 0.888, 0.03));
    add('smallIntestine', varTube(pts, 0.0108, { tubular: 600, radial: 12, tension: 0.5 }), 'organ', '#f5ab98', { part: 'Тощая и подвздошная кишка', anchor: true });
  }
  {
    const pts = [[-0.085, 0.872, 0.03], [-0.092, 0.9, 0.032], [-0.098, 0.96, 0.03], [-0.095, 1.008, 0.035], [-0.08, 1.022, 0.05], [-0.04, 0.99, 0.06], [0.0, 0.982, 0.062], [0.04, 0.99, 0.058], [0.085, 1.035, 0.042], [0.105, 1.0, 0.024], [0.105, 0.94, 0.02], [0.098, 0.89, 0.03], [0.07, 0.862, 0.044], [0.035, 0.866, 0.044], [0.01, 0.86, 0.0], [0.0, 0.84, -0.04], [0.0, 0.805, -0.05], [0.0, 0.786, -0.045]];
    const base = interp([[0, 0.026], [0.08, 0.021], [0.7, 0.019], [0.8, 0.016], [0.88, 0.018], [0.97, 0.015], [1, 0.01]]);
    add('largeIntestine', varTube(pts, (t) => base(t) * (t < 0.82 ? 1 + 0.13 * Math.abs(Math.sin(t * PI * 30)) : 1), { tubular: 400, radial: 18 }), 'organ', '#c7803f', { part: 'Ободочная и прямая кишка', anchor: true });
    add('largeIntestine', varTube([[-0.085, 0.866, 0.03], [-0.078, 0.85, 0.034], [-0.07, 0.842, 0.03]], 0.0042, { tubular: 10, radial: 8 }), 'organ', '#c7803f', { part: 'Червеобразный отросток (аппендикс)' });
  }
  // ---- почки, надпочечники, мочевыделение ----
  for (const s of SIDES) {
    const id = s < 0 ? 'kidneyR' : 'kidneyL';
    const yk = s < 0 ? 0.995 : 1.015;
    const kg = blob(0.024, 0.05, 0.019, (v, p) => {
      const k = smoothstep(0.3, 0.9, -s * v.x) * (1 - smoothstep(0.2, 0.55, Math.abs(v.y)));
      p.x *= 1 - 0.5 * k;
    });
    add(id, kg, 'organ', '#b23a2c', { pos: V(s * 0.056, yk, -0.06), rot: [0, 0, s * 0.18], part: s < 0 ? 'Правая почка' : 'Левая почка', anchor: true });
    const ag = blob(s < 0 ? 0.012 : 0.008, s < 0 ? 0.012 : 0.017, 0.006, (v, p) => {
      const f = 1 - 0.6 * smoothstep(-0.2, 1, v.y);
      p.x *= f; p.z *= f;
      if (s > 0) p.x += 0.005 * v.y * v.y * -s;
    });
    add('adrenals', ag, 'organ', '#f4b52e', { pos: V(s * 0.047, yk + 0.056, -0.056), part: s < 0 ? 'Правый надпочечник' : 'Левый надпочечник', anchor: s < 0 });
    add('ureters', varTube([[s * 0.036, yk - 0.005, -0.055], [s * 0.034, 0.95, -0.042], [s * 0.044, 0.89, -0.02], [s * 0.03, 0.862, 0.016], [s * 0.018, 0.858, 0.026]], 0.0026, { tubular: 40, radial: 6 }), 'organ', '#d8b090', { part: s < 0 ? 'Правый мочеточник' : 'Левый мочеточник', anchor: s < 0 });
  }
  add('bladder', blob(0.033, 0.028, 0.029, (v, p) => { if (v.y > 0.3) p.y *= 0.85; }), 'organ', '#e8cf5a', { pos: V(0, 0.862, 0.028), part: 'Мочевой пузырь', anchor: true });

  // =====================================================================
  //  КРОВЕНОСНАЯ СИСТЕМА
  // =====================================================================
  function vessel(id, pts, r, type, o = {}) {
    const g = varTube(pts, r, { tubular: Math.max(24, pts.length * 12), radial: 8 });
    const oxy = type === 'artery' || type === 'oxy';
    const m = add(id, g, oxy ? 'artery' : 'vein', oxy ? COL.artery : COL.vein, o);
    if (o.flow !== false) flows.push({ sid: id, curve: g.userData.curve, oxy, speed: oxy ? 0.12 : 0.07 });
    return m;
  }
  vessel('aorta', [[0.008, 1.245, 0.03], [0.0, 1.285, 0.034], [0.005, 1.315, 0.02], [0.015, 1.31, -0.015], [0.02, 1.28, -0.045], [0.015, 1.2, -0.05], [0.01, 1.1, -0.035], [0.005, 1.0, -0.02], [0.0, 0.94, -0.02]], interp([[0, 0.012], [0.3, 0.011], [1, 0.0085]]), 'artery', { part: 'Восходящая аорта, дуга, грудная и брюшная аорта', anchor: true });
  for (const s of SIDES) {
    const side = s < 0 ? 'правая' : 'левая';
    vessel('carotid', [[s * 0.01, 1.312, 0.012], [s * 0.022, 1.38, 0.016], [s * 0.025, 1.47, 0.018], [s * 0.03, 1.55, 0.012], [s * 0.035, 1.6, 0.0]], 0.0042, 'artery', { part: `Общая и внутренняя сонная артерия (${side})`, anchor: s < 0 });
    vessel('carotid', [[s * 0.03, 1.548, 0.014], [s * 0.045, 1.585, 0.04], [s * 0.05, 1.62, 0.055]], 0.0025, 'artery', { part: `Наружная сонная артерия (${side})` });
    vessel('armArteries', [[s * 0.012, 1.31, 0.0], [s * 0.06, 1.385, 0.0], [s * 0.12, 1.39, 0.0], [s * 0.175, 1.36, 0.004], [s * 0.205, 1.25, 0.008], [s * 0.23, 1.105, 0.008], [s * 0.258, 0.98, 0.014], [s * 0.282, 0.865, 0.016]], interp([[0, 0.0048], [0.5, 0.0038], [1, 0.0026]]), 'artery', { part: `Подключичная, подмышечная, плечевая и лучевая артерии (${side})`, anchor: s < 0 });
    vessel('armArteries', [[s * 0.23, 1.105, 0.008], [s * 0.24, 0.98, -0.004], [s * 0.262, 0.865, 0.006]], 0.0025, 'artery', { part: `Локтевая артерия (${side})` });
    vessel('armArteries', [[s * 0.282, 0.865, 0.016], [s * 0.284, 0.82, 0.02], [s * 0.27, 0.81, 0.02], [s * 0.262, 0.865, 0.006]], 0.0017, 'artery', { part: `Ладонная дуга (${side})` });
    vessel('legArteries', [[0, 0.94, -0.02], [s * 0.03, 0.91, -0.01], [s * 0.06, 0.87, 0.01], [s * 0.085, 0.82, 0.03], [s * 0.085, 0.7, 0.025], [s * 0.08, 0.58, 0.0], [s * 0.085, 0.5, -0.03], [s * 0.09, 0.4, -0.012], [s * 0.09, 0.25, -0.002], [s * 0.085, 0.1, 0.01], [s * 0.086, 0.045, 0.06]], interp([[0, 0.0065], [0.15, 0.0058], [0.6, 0.004], [1, 0.0025]]), 'artery', { part: `Подвздошная, бедренная, подколенная, большеберцовая артерии (${side})`, anchor: s < 0 });
    vessel('legVeins', [[s * 0.078, 0.045, 0.058], [s * 0.08, 0.1, 0.004], [s * 0.082, 0.25, -0.01], [s * 0.08, 0.4, -0.02], [s * 0.078, 0.5, -0.036], [s * 0.072, 0.58, -0.006], [s * 0.076, 0.7, 0.018], [s * 0.074, 0.82, 0.024], [s * 0.05, 0.87, 0.004], [s * 0.024, 0.91, -0.014], [-0.012, 0.94, -0.012]], interp([[0, 0.0032], [0.5, 0.0055], [1, 0.0075]]), 'vein', { part: `Глубокие вены ноги и подвздошная вена (${side})`, anchor: s < 0 });
    vessel('legVeins', [[s * 0.068, 0.04, 0.035], [s * 0.065, 0.1, 0.012], [s * 0.062, 0.3, -0.004], [s * 0.058, 0.5, -0.008], [s * 0.062, 0.7, 0.024], [s * 0.074, 0.815, 0.03]], 0.0024, 'vein', { part: `Большая подкожная вена (${side})` });
    vessel('jugular', [[s * 0.04, 1.6, -0.006], [s * 0.04, 1.5, 0.01], [s * 0.045, 1.42, 0.016], [s * 0.05, 1.392, 0.018]], interp([[0, 0.0045], [1, 0.0058]]), 'vein', { part: `Внутренняя яремная вена (${side})`, anchor: s < 0 });
    vessel('armVeins', [[s * 0.29, 0.862, 0.004], [s * 0.266, 0.98, 0.0], [s * 0.24, 1.105, -0.006], [s * 0.212, 1.25, -0.004], [s * 0.182, 1.36, -0.008], [s * 0.12, 1.386, 0.012], [s * 0.05, 1.392, 0.018]], interp([[0, 0.0026], [1, 0.0048]]), 'vein', { part: `Вены руки и подключичная вена (${side})`, anchor: s < 0 });
    vessel('svc', [[s * 0.05, 1.392, 0.018], [s * 0.01 - 0.012, 1.38, 0.022], [-0.024, 1.37, 0.022]], 0.0055, 'vein', { part: s < 0 ? 'Правая плечеголовная вена' : 'Левая плечеголовная вена' });
    // почечные сосуды
    const yk = s < 0 ? 0.995 : 1.015;
    vessel('renalVessels', [[0.006, yk + 0.004, -0.03], [s * 0.025, yk + 0.002, -0.044], [s * 0.04, yk, -0.056]], 0.0032, 'artery', { part: s < 0 ? 'Правая почечная артерия' : 'Левая почечная артерия', anchor: s < 0 });
    vessel('renalVessels', [[s * 0.04, yk - 0.008, -0.052], [s * 0.02, yk - 0.01, -0.03], [-0.016, yk - 0.01, -0.016]], 0.0036, 'vein', { part: s < 0 ? 'Правая почечная вена' : 'Левая почечная вена' });
    // лёгочные сосуды
    vessel('pulmonaryArtery', [[0.004, 1.245, 0.062], [0.006, 1.285, 0.052], [s * 0.025, 1.285, 0.02], [s * 0.05, 1.272, -0.002], [s * 0.075, 1.255, -0.01]], interp([[0, 0.0095], [0.4, 0.008], [1, 0.006]]), 'deoxy', { part: s < 0 ? 'Лёгочный ствол и правая лёгочная артерия' : 'Лёгочный ствол и левая лёгочная артерия', anchor: s < 0 });
    for (const dy of [0.03, -0.025]) {
      vessel('pulmonaryVeins', [[s * 0.075, 1.255 + dy, -0.015], [s * 0.045, 1.25 + dy * 0.5, -0.008], [s * 0.014, 1.248, -0.004]], 0.0042, 'oxy', { part: `${dy > 0 ? 'Верхняя' : 'Нижняя'} ${s < 0 ? 'правая' : 'левая'} лёгочная вена`, anchor: s < 0 && dy > 0 });
    }
  }
  vessel('svc', [[-0.024, 1.37, 0.022], [-0.025, 1.31, 0.026], [-0.016, 1.262, 0.03]], 0.0068, 'vein', { part: 'Верхняя полая вена', anchor: true });
  vessel('ivc', [[-0.012, 0.94, -0.012], [-0.018, 1.0, -0.018], [-0.022, 1.1, -0.014], [-0.018, 1.18, 0.006], [-0.012, 1.215, 0.022]], interp([[0, 0.0085], [1, 0.0095]]), 'vein', { part: 'Нижняя полая вена', anchor: true });

  // ---- капилляры (условное изображение сетей) ----
  {
    const pos = [], col = [];
    const red = new THREE.Color(COL.artery), blue = new THREE.Color(COL.vein), tmp = new THREE.Color();
    function net(center, size, seed, count = 10) {
      const R = rng(seed);
      for (let k = 0; k < count; k++) {
        let p = center.clone().add(V((R() - 0.5) * size.x, (R() - 0.5) * size.y, (R() - 0.5) * size.z));
        let dir = V(R() - 0.5, R() - 0.5, R() - 0.5).normalize();
        const steps = 9;
        const step = Math.max(size.x, size.y, size.z) * 0.09;
        const keep = (q) => { // сеть остаётся внутри эллипсоида своего участка
          const f = Math.hypot((q.x - center.x) / size.x, (q.y - center.y) / size.y, (q.z - center.z) / size.z) / 0.62;
          return f > 1 ? q.sub(center).divideScalar(f).add(center) : q;
        };
        for (let i = 0; i < steps; i++) {
          const q = keep(p.clone().addScaledVector(dir, step));
          dir.add(V(R() - 0.5, R() - 0.5, R() - 0.5).multiplyScalar(1.1)).normalize();
          pos.push(p.x, p.y, p.z, q.x, q.y, q.z);
          tmp.copy(red).lerp(blue, i / steps); col.push(tmp.r, tmp.g, tmp.b);
          tmp.copy(red).lerp(blue, (i + 1) / steps); col.push(tmp.r, tmp.g, tmp.b);
          if (R() < 0.4) {
            const bdir = dir.clone().add(V(R() - 0.5, R() - 0.5, R() - 0.5)).normalize();
            const b2 = keep(q.clone().addScaledVector(bdir, step * 0.8));
            pos.push(q.x, q.y, q.z, b2.x, b2.y, b2.z);
            tmp.copy(red).lerp(blue, (i + 1) / steps); col.push(tmp.r, tmp.g, tmp.b);
            tmp.copy(red).lerp(blue, (i + 1.6) / steps); col.push(tmp.r, tmp.g, tmp.b);
          }
          p = q;
        }
      }
    }
    let seed = 100;
    for (const s of SIDES) {
      net(V(s * 0.278, 0.82, 0.016), V(0.04, 0.05, 0.012), seed++, 14);
      net(V(s * 0.09, 0.035, 0.06), V(0.05, 0.02, 0.08), seed++, 14);
      net(V(s * 0.08, 1.27, 0.0), V(0.05, 0.14, 0.08), seed++, 16);
      net(V(s * 0.062, s < 0 ? 0.995 : 1.015, -0.07), V(0.02, 0.06, 0.02), seed++, 8);
      net(V(s * 0.038, 1.675, 0.0), V(0.04, 0.06, 0.09), seed++, 10);
      net(V(s * 0.095, 0.7, 0.012), V(0.06, 0.14, 0.06), seed++, 12);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    add('capillaries', g, 'line', '#ffffff', { part: 'Капиллярные сети (условно, в увеличенном масштабе)', anchor: true });
  }

  // ---- частицы кровотока ----
  {
    const tex = (() => {
      const c = document.createElement('canvas'); c.width = c.height = 32;
      const x = c.getContext('2d');
      const gr = x.createRadialGradient(16, 16, 0, 16, 16, 16);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = gr; x.fillRect(0, 0, 32, 32);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
    })();
    const bySid = new Map();
    for (const f of flows) {
      f.table = sampleCurve(f.curve, 120);
      const n = Math.max(3, Math.round(f.table.length / 0.03));
      f.offsets = Array.from({ length: n }, (_, i) => i / n);
      if (!bySid.has(f.sid)) bySid.set(f.sid, []);
      bySid.get(f.sid).push(f);
    }
    for (const [sid, list] of bySid) {
      const count = list.reduce((a, f) => a + f.offsets.length, 0);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
      const col = new Float32Array(count * 3);
      let i = 0;
      for (const f of list) {
        const c = new THREE.Color(f.oxy ? '#ff6b6b' : '#6f9bff');
        for (let k = 0; k < f.offsets.length; k++, i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
      }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      const m = new THREE.PointsMaterial({ size: 0.012, map: tex, vertexColors: true, transparent: true, depthWrite: false, sizeAttenuation: true, opacity: 0.95 });
      const pts = new THREE.Points(g, m);
      pts.frustumCulled = false;
      pts.userData = { flows: list, isFlow: true };
      root.add(pts);
      getStruct(sid).extras.push(pts);
    }
  }
  function updateFlow(time) {
    for (const s of structures.values()) {
      for (const pts of s.extras) {
        if (!pts.visible) continue;
        const arr = pts.geometry.attributes.position.array;
        let i = 0;
        for (const f of pts.userData.flows) {
          const { pts: tab, n, length } = f.table;
          const shift = (time * f.speed) / length;
          for (const o of f.offsets) {
            let t = (o + shift) % 1;
            const fi = t * n, k = Math.floor(fi), fr = fi - k;
            const a = k * 3, b = Math.min(n, k + 1) * 3;
            arr[i * 3] = tab[a] + (tab[b] - tab[a]) * fr;
            arr[i * 3 + 1] = tab[a + 1] + (tab[b + 1] - tab[a + 1]) * fr;
            arr[i * 3 + 2] = tab[a + 2] + (tab[b + 2] - tab[a + 2]) * fr;
            i++;
          }
        }
        pts.geometry.attributes.position.needsUpdate = true;
      }
    }
  }

  // =====================================================================
  //  НЕРВНАЯ СИСТЕМА
  // =====================================================================
  {
    const cordPts = [];
    for (let y = 1.565; y >= 1.07; y -= 0.02) {
      const { p } = spineAt(y);
      const canal = y > 1.43 ? 0.0075 : y > 1.1 ? 0.0062 : 0.0078;
      cordPts.push(V(0, y, p.z - (vertebraR(y) + canal * 0.9)));
    }
    const parts = [varTube(cordPts, (t) => 0.0048 - 0.0018 * smoothstep(0.85, 1, t), { tubular: 80, radial: 10 })];
    add('spinalCord', parts[0], 'nerve', COL.nerve, { part: 'Спинной мозг', anchor: true });
    const nerves = [];
    for (let y = 1.555; y > 1.08; y -= 0.0205) {
      const { p } = spineAt(y);
      const cz = p.z - (vertebraR(y) + 0.006);
      for (const s of SIDES) nerves.push(varTube([V(s * 0.003, y, cz), V(s * 0.02, y - 0.006, cz + 0.004), V(s * 0.036, y - 0.012, cz + 0.008)], 0.0013, { tubular: 6, radial: 5 }));
    }
    // конский хвост
    const R = rng(3);
    for (let k = 0; k < 8; k++) {
      const sx = (k - 3.5) * 0.002;
      const a = cordPts[cordPts.length - 1];
      nerves.push(varTube([V(sx * 0.3, a.y, a.z), V(sx, 0.98, -0.06 + R() * 0.004), V(sx * 1.6, 0.9, -0.075)], 0.0009, { tubular: 10, radial: 4 }));
    }
    add('spinalCord', mergeParts(nerves), 'nerve', COL.nerve, { part: 'Спинномозговые нервы и «конский хвост»' });
  }
  for (const s of SIDES) {
    const side = s < 0 ? 'правая' : 'левая';
    const plex = [[s * 0.02, 1.47, -0.035], [s * 0.06, 1.42, -0.02], [s * 0.12, 1.395, -0.005], [s * 0.17, 1.365, 0.0]];
    add('armNerves', varTube(plex, 0.0032, { tubular: 20, radial: 6 }), 'nerve', COL.nerve, { part: `Плечевое сплетение (${side})`, anchor: s < 0 });
    add('armNerves', varTube([plex[3], [s * 0.205, 1.25, 0.0], [s * 0.226, 1.11, 0.0], [s * 0.255, 0.98, 0.01], [s * 0.276, 0.86, 0.014], [s * 0.278, 0.8, 0.017]], 0.0019, { tubular: 40, radial: 6 }), 'nerve', COL.nerve, { part: `Срединный нерв (${side})` });
    add('armNerves', varTube([plex[3], [s * 0.198, 1.25, -0.012], [s * 0.216, 1.115, -0.03], [s * 0.244, 0.98, -0.006], [s * 0.262, 0.86, 0.006], [s * 0.258, 0.8, 0.013]], 0.0018, { tubular: 40, radial: 6 }), 'nerve', COL.nerve, { part: `Локтевой нерв (${side})` });
    add('armNerves', varTube([plex[3], [s * 0.192, 1.3, -0.03], [s * 0.222, 1.2, -0.028], [s * 0.246, 1.12, -0.006], [s * 0.266, 0.98, -0.008], [s * 0.285, 0.86, 0.004]], 0.0018, { tubular: 40, radial: 6 }), 'nerve', COL.nerve, { part: `Лучевой нерв (${side})` });
    add('sciatic', varTube([[s * 0.03, 0.93, -0.068], [s * 0.06, 0.885, -0.08], [s * 0.09, 0.85, -0.065], [s * 0.095, 0.75, -0.045], [s * 0.092, 0.6, -0.034], [s * 0.09, 0.53, -0.032]], 0.0042, { tubular: 40, radial: 8 }), 'nerve', COL.nerve, { part: `Седалищный нерв (${side})`, anchor: s < 0 });
    add('sciatic', varTube([[s * 0.09, 0.53, -0.032], [s * 0.088, 0.4, -0.03], [s * 0.085, 0.2, -0.02], [s * 0.078, 0.07, -0.02], [s * 0.082, 0.02, 0.02]], 0.0026, { tubular: 40, radial: 6 }), 'nerve', COL.nerve, { part: `Большеберцовый нерв (${side})` });
    add('sciatic', varTube([[s * 0.09, 0.53, -0.032], [s * 0.108, 0.47, -0.022], [s * 0.115, 0.44, 0.0], [s * 0.105, 0.35, 0.012], [s * 0.094, 0.15, 0.008], [s * 0.089, 0.05, 0.03]], 0.002, { tubular: 40, radial: 6 }), 'nerve', COL.nerve, { part: `Общий малоберцовый нерв (${side})` });
    add('vagus', varTube([[s * 0.012, 1.585, -0.03], [s * 0.03, 1.53, 0.0], [s * 0.033, 1.45, 0.008], [s * 0.025, 1.36, 0.0], [s * 0.018, 1.26, -0.03], [s * 0.012, 1.17, -0.03], [s * 0.02, 1.1, -0.004], [0.035, 1.065, 0.02]], 0.0017, { tubular: 60, radial: 6 }), 'nerve', COL.nerve, { part: `Блуждающий нерв (${side})`, anchor: s < 0 });
  }
  {
    const ic = [];
    for (const rc of ribCurves) {
      if (rc.i > 11) continue;
      const pts = rc.pts.map((p) => V(p.x * 0.955, p.y - 0.007, rc.z0 + (p.z - rc.z0) * 0.955));
      ic.push(varTube(pts, 0.0011, { tubular: 30, radial: 4 }));
    }
    add('intercostal', mergeParts(ic), 'nerve', COL.nerve, { part: 'Межрёберные нервы Th1–Th11', anchor: true });
  }

  // =====================================================================
  //  ОДЕЖДА (не анатомическая структура: отдельная группа, не выбирается
  //  щелчком; видимость и прозрачность задаёт main.js)
  // =====================================================================
  const clothes = new THREE.Group();
  clothes.name = 'clothes';
  const clothMats = [];
  function cloth(color, rough = 0.85) {
    const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0, side: THREE.DoubleSide, envMapIntensity: 0.4 });
    clothMats.push(m);
    return m;
  }
  {
    const shirt = cloth('#3f6e8c'), shorts = cloth('#2a2f37'), shoe = cloth('#e9e9ea', 0.6), sole = cloth('#3a3d42', 0.9);
    const put = (geo, m) => { const mesh = new THREE.Mesh(geo, m); mesh.renderOrder = 6; clothes.add(mesh); return mesh; };
    // часть конечности: точки берутся с той же кривой, что и у кожи
    function limbPart(pts, rf, t0, t1, pad, n = 10, o = {}) {
      const c = new THREE.CatmullRomCurve3(pts.map((p) => V(...p)));
      const sub = [];
      for (let i = 0; i <= n; i++) sub.push(c.getPointAt(t0 + (t1 - t0) * (i / n)));
      return varTube(sub, (t) => rf(t0 + (t1 - t0) * t) + pad, { caps: false, ...o });
    }
    // футболка: туловище от пояса до основания шеи
    const ringsTop = [];
    for (let y = 0.972; y <= 1.452; y += 0.008) {
      const ring = [];
      const off = 0.007 + 0.005 * smoothstep(1.12, 0.972, y); // чуть свободнее книзу
      for (let j = 0; j < 72; j++) ring.push(torsoPt((j / 72) * PI * 2, y, off));
      ringsTop.push(ring);
    }
    put(ringSurface(ringsTop), shirt);
    // шорты: от таза до середины бедра
    const ringsLow = [];
    for (let y = 0.762; y <= 0.978; y += 0.008) {
      const ring = [];
      for (let j = 0; j < 72; j++) ring.push(torsoPt((j / 72) * PI * 2, y, 0.009));
      ringsLow.push(ring);
    }
    put(ringSurface(ringsLow), shorts);
    // пояс
    const belt = [];
    for (let j = 0; j <= 72; j++) belt.push(torsoPt((j / 72) * PI * 2, 0.965, 0.013));
    put(varTube(belt.slice(0, 72), 0.009, { closed: true, tubular: 96, radial: 8, caps: false }), shorts);

    const armR = interp([[0, 0.055], [0.1, 0.052], [0.2, 0.046], [0.38, 0.041], [0.5, 0.034], [0.6, 0.038], [0.75, 0.031], [0.95, 0.024], [1, 0.023]]);
    const legR = interp([[0, 0.086], [0.16, 0.08], [0.32, 0.068], [0.48, 0.052], [0.575, 0.055], [0.66, 0.056], [0.8, 0.043], [0.92, 0.032], [1, 0.03]]);
    for (const s of SIDES) {
      const armPts = [[s * 0.15, 1.415, -0.01], [s * 0.19, 1.40, -0.01], [s * 0.21, 1.32, -0.012], [s * 0.225, 1.20, -0.018], [s * 0.238, 1.10, -0.018], [s * 0.255, 0.98, -0.004], [s * 0.27, 0.875, 0.008], [s * 0.274, 0.855, 0.01]];
      put(limbPart(armPts, armR, 0, 0.3, 0.011, 12, { tubular: 30, radial: 28 }), shirt); // короткий рукав
      put(blob(0.069, 0.064, 0.067), shirt).position.set(s * 0.165, 1.405, -0.012);       // плечо
      const legPts = [[s * 0.088, 0.94, -0.005], [s * 0.093, 0.80, 0.002], [s * 0.092, 0.66, 0.006], [s * 0.089, 0.52, 0.004], [s * 0.088, 0.44, -0.008], [s * 0.087, 0.30, -0.012], [s * 0.085, 0.17, -0.01], [s * 0.084, 0.075, -0.012]];
      put(limbPart(legPts, legR, 0, 0.36, 0.016, 12, { tubular: 36, radial: 32 }), shorts); // штанина
      // кеды: чуть больше стопы, с подошвой
      const fh = interp([[0, 0.032], [0.2, 0.048], [0.5, 0.04], [0.8, 0.024], [1, 0.018]]);
      const fw = interp([[0, 0.032], [0.2, 0.037], [0.5, 0.045], [0.8, 0.048], [1, 0.045]]);
      const fpts = [[s * 0.085, 0.046, -0.072], [s * 0.087, 0.049, -0.02], [s * 0.09, 0.044, 0.04], [s * 0.094, 0.032, 0.1], [s * 0.096, 0.024, 0.156]];
      const shoeGeo = varTube(fpts, (t) => [fh(t), fw(t)], { ref: V(0, 1, 0), tubular: 40, radial: 24 });
      const sp = shoeGeo.attributes.position;
      for (let i = 0; i < sp.count; i++) {
        if (sp.getY(i) < 0.014) sp.setY(i, 0.014);
        // открытый верх (место для щиколотки)
        if (sp.getY(i) > 0.075) sp.setY(i, 0.075);
      }
      shoeGeo.computeVertexNormals();
      put(shoeGeo, shoe);
      const soleGeo = varTube(fpts.map((p) => [p[0], 0.008, p[2]]), (t) => [0.008, fw(t) + 0.003], { ref: V(0, 1, 0), tubular: 40, radial: 20 });
      put(soleGeo, sole);
    }
  }
  root.add(clothes);

  // ---- всё внутреннее — под кожей ----
  {
    const GAP = { skeleton: 0.003, muscles: 0.001, circulatory: 0.0035, nervous: 0.003 };
    const skins = getStruct('skin').meshes.filter((m) => ['skin', 'skinv'].includes(m.material.userData.kind));
    const jobs = [], tables = [];
    for (const s of structures.values()) {
      if (s.id === 'skin') continue;
      const gap = GAP[s.systems[0]] ?? 0.003;
      for (const mesh of s.meshes) jobs.push({ mesh, gap });
    }
    for (const f of flows) tables.push({ pts: f.table.pts, gap: 0.004 });
    fitInside(skins, jobs, tables);
  }

  // ---- якорные точки для подписей ----
  const tmpBox = new THREE.Box3();
  root.updateMatrixWorld(true);
  for (const s of structures.values()) {
    const list = s.anchors.length ? s.anchors : s.meshes;
    const box = new THREE.Box3();
    list.forEach((m) => box.union(tmpBox.setFromObject(m)));
    s.anchorPoint = box.getCenter(new THREE.Vector3());
    const full = new THREE.Box3();
    s.meshes.forEach((m) => full.union(tmpBox.setFromObject(m)));
    s.box = full;
  }

  return { root, structures, anim, updateFlow, clothes, clothMats };
}
