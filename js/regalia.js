// =============================================================
//  regalia.js — исторические костюмы полководцев: треуголки,
//  венок, тюрбан, корона, фалды, плащи, эполеты, ленты и бороды.
//  Это дополнение к gear.js: детали крепятся к той же модели.
//  Оружия здесь нет специально.
// =============================================================
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { smoothstep, noise3 } from './geometry.js';

const TAU = Math.PI * 2;
export const bulge = (k, x, y) => k * Math.exp(-(((y - 1.07) / 0.12) ** 2) - ((x / 0.15) ** 2)); // живот: та же формула в шейдере формы

export function initRegalia({ put, lathe, std, surf, hose, Y0, headMesh, get }) {
  const gold = (c = '#d9ab3a') => std(c, { metalness: 0.65, roughness: 0.32 });
  const cloth = (c, o) => std(c, { roughness: 0.92, envMapIntensity: 0.3, ...o });
  const front = (x, y) => surf(x, y) + 0.011 + bulge(get().belly, x, y);
  const stay = (m, v = 2) => { m.geometry.setAttribute('aLimb', new THREE.BufferAttribute(new Float32Array(m.geometry.attributes.position.count).fill(v), 1)); return m; };
  // сетка (u, v) → точка
  function sheet(nu, nv, f, mat, wrap = false) {
    const pos = [], idx = [], col = [], c = new THREE.Color(1, 1, 1);
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const p = f(i / nu, j / nv); pos.push(p[0], p[1], p[2]); const k = p[3] ?? 1; col.push(c.r * k, c.g * k, c.b * k); }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; idx.push(a, b, b + 1, a, b + 1, a + 1); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx); g.computeVertexNormals();
    if (wrap) { // шов по кругу: нормали с двух сторон одинаковые
      const n = g.attributes.normal;
      for (let j = 0; j <= nv; j++) { const a = j, b = nu * (nv + 1) + j; const v = [n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)], l = Math.hypot(...v) || 1; for (const q of [a, b]) n.setXYZ(q, v[0] / l, v[1] / l, v[2] / l); }
    }
    mat.vertexColors = true;
    return put(g, mat);
  }

  // ---------------- головные уборы ----------------
  const H = () => get().head.top - Y0;
  const DOME = (h, b = 1.12) => [[b, -0.004], [b, h * 0.3], [b * 0.95, h * 0.55], [b * 0.78, h * 0.8], [b * 0.45, h * 0.97], [0, h]];
  // поля, поднятые вверх между n углами
  function brim(n, phase, ext, up, color, trim) {
    const { head } = get(), C = (a) => Math.pow(0.5 + 0.5 * Math.cos(n * (a - phase)), 1.6);
    const at = (a, v) => { const c = C(a), r = 0.006 + v * (0.014 + ext * c), y = Y0 + 0.004 + v * (up * (1 - c * 0.86) + 0.004) - 0.012 * c * v * v; return [Math.sin(a) * (head.hw * 1.12 + r), y, head.cz + Math.cos(a) * (head.hd * 1.12 + r)]; };
    sheet(120, 10, (u, v) => at(u * TAU, v), cloth(color), true);
    const pts = []; for (let i = 0; i < 96; i++) { const p = at(i / 96 * TAU, 1); pts.push(new THREE.Vector3(...p)); }
    put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 220, 0.0032, 8, true), trim ? gold(trim) : cloth(color));
    return at;
  }
  function cockade(p, colors) {
    colors.forEach((c, i) => { const m = put(new THREE.CylinderGeometry(0.017 - i * 0.005, 0.017 - i * 0.005, 0.004, 28), std(c), p[0], p[1], p[2] + i * 0.0016); m.rotation.x = Math.PI / 2; });
  }
  const HATS = {
    bicorne(l) { lathe(DOME(H() + 0.02), cloth(l.hatColor)); const at = brim(2, Math.PI / 2, 0.105, 0.125, l.hatColor); const p = at(-0.42, 0.72); p[2] += 0.004; cockade(p, ['#c9332b', '#f4f1ea', '#2f5fb0']); },
    bicorneSide(l) {
      lathe(DOME(H() + 0.02), cloth(l.hatColor)); const at = brim(2, 0, 0.075, 0.12, l.hatColor, '#d9ab3a');
      const s = put(new THREE.SphereGeometry(1, 28, 18), cloth('#f4f1ea'), 0, 0, 0), p = at(Math.PI / 2, 1); s.position.set(p[0] + 0.004, p[1] + 0.045, p[2] + 0.01); s.scale.set(0.014, 0.062, 0.022); s.rotation.x = 0.15;
      const q = at(Math.PI / 2, 0.6); const m = put(new THREE.CylinderGeometry(0.016, 0.016, 0.005, 28), std('#e88a1a'), q[0] + 0.004, q[1], q[2]); m.rotation.z = Math.PI / 2;
    },
    tricorne(l) { lathe(DOME(H() + 0.018), cloth(l.hatColor)); brim(3, 0, 0.07, 0.07, l.hatColor, '#d9ab3a'); },
    forage(l) { // мягкая фуражка без козырька
      const h = H() + 0.02;
      lathe([[1.08, -0.004], [1.1, h * 0.42]], cloth(l.band)); lathe([[1.1, h * 0.42], [1.36, h * 0.74], [1.38, h * 0.88], [1.15, h * 1.0], [0, h * 1.05]], cloth(l.hatColor));
      lathe([[1.105, h * 0.4], [1.112, h * 0.46]], cloth('#f1ede2'));
    },
    marshal(l) {
      const { head } = get(), h = H() + 0.02;
      lathe([[1.08, 0], [1.1, h * 0.42]], cloth(l.band)); lathe([[1.1, h * 0.42], [1.42, h * 0.84], [1.42, h * 0.94], [1.2, h * 1.05], [0, h * 1.14]], cloth(l.hatColor));
      const v = put(new THREE.SphereGeometry(1, 32, 12), std('#0b0d12', { roughness: 0.5 }), 0, Y0 + 0.002, head.cz + head.hd + 0.018); v.scale.set(head.hw * 0.9, 0.004, 0.048); v.rotation.x = 0.28;
      const pts = []; for (let i = 0; i <= 20; i++) { const a = -1.15 + 2.3 * i / 20; pts.push([Math.sin(a) * head.hw * 1.15, Y0 + 0.012, head.cz + Math.cos(a) * head.hd * 1.15]); } hose(pts, 0.0028, '#d9ab3a');
      star5(0, Y0 + h * 0.24, head.cz + head.hd * 1.12 + 0.004, 0.012, '#d21f1f');
    },
    diadem(l) { lathe([[1.13, 0.006], [1.15, 0.012], [1.15, 0.026], [1.13, 0.032]], cloth(l.hatColor)); lathe([[1.155, 0.016], [1.16, 0.019], [1.155, 0.022]], gold()); },
    headband(l) { lathe([[1.15, -0.012], [1.18, -0.006], [1.18, 0.012], [1.15, 0.018]], cloth(l.hatColor)); },
    curls(l) { // кудри: много маленьких завитков поверх причёски
      const { head } = get(), h = H(), list = [], g0 = new THREE.SphereGeometry(1, 9, 7), N = 420;
      for (let i = 0; i < N; i++) {
        const v = 1 - (i + 0.5) / N * 1.45, a = i * 2.39996, r = Math.sqrt(Math.max(0, 1 - v * v)), z = Math.cos(a) * r, y = v > 0 ? v * (h + 0.022) : v * 0.15;
        if (z > 0.3 && v < 0.5 && Math.abs(Math.sin(a) * r) < 0.84 || v < -0.06 && z > 0.12) continue; // лицо открыто
        const s = 0.0135 + 0.006 * noise3(i * 3.1, 2, 5);
        list.push(g0.clone().scale(s, s * 0.9, s).translate(Math.sin(a) * r * head.hw * 1.16, Y0 + y, head.cz + z * head.hd * 1.1));
      }
      put(mergeGeometries(list), cloth(l.hatColor, { roughness: 0.6 })); list.forEach((g) => g.dispose()); g0.dispose();
    },
    laurel() {
      const { head } = get(), m = gold('#c9a53c'), g = new THREE.SphereGeometry(1, 12, 8);
      for (let i = 0; i < 46; i++) {
        const a = 0.12 + (i >> 1) / 23 * (Math.PI - 0.25), s = i % 2 ? 1 : -1;
        for (const q of [0, 1]) { const f = put(g.clone(), m, s * Math.sin(a) * head.hw * 1.15, Y0 + 0.018 + (q ? 0.011 : -0.007), head.cz + Math.cos(a) * head.hd * 1.15); f.scale.set(0.004, 0.0065, 0.017); f.rotation.set(q ? -0.55 : 0.45, s * (a - Math.PI / 2), 0, 'YXZ'); }
      }
    },
    mongol(l) { const h = H() + 0.02; fur('#6b4a2e', 1.12, 0.036); lathe([[1.1, 0.02], [1.02, h * 0.7], [0.72, h * 1.15], [0.36, h * 1.5], [0.12, h * 1.72], [0, h * 1.75]], cloth(l.hatColor)); put(new THREE.SphereGeometry(0.009, 16, 12), std('#c9332b'), 0, Y0 + h * 1.8, get().head.cz); },
    borik(l) {
      const h = H() + 0.03; fur('#4a3323', 1.12, 0.042); lathe([[1.12, 0.03], [1.12, h * 0.75], [0.95, h * 1.05], [0.55, h * 1.3], [0.2, h * 1.45], [0, h * 1.47]], cloth(l.hatColor));
      for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, { head } = get(), P = (r, y) => [Math.sin(a) * head.hw * r, Y0 + y, head.cz + Math.cos(a) * head.hd * r]; hose([P(1.13, h * 0.5), P(1.13, h * 0.78), P(0.96, h * 1.07), P(0.56, h * 1.32), P(0.21, h * 1.47)], 0.0018, '#d9ab3a'); }
      put(new THREE.SphereGeometry(0.01, 16, 12), gold(), 0, Y0 + h * 1.52, get().head.cz);
    },
    crown(l) {
      const h = H() + 0.03, { head } = get(); fur('#3d2c20', 1.1, 0.026);
      lathe([[1.12, 0.018], [1.13, h * 0.6], [0.98, h * 1.0], [0.6, h * 1.4], [0.24, h * 1.75], [0, h * 1.95]], cloth(l.hatColor)); lathe([[1.15, 0.024], [1.17, h * 0.5], [1.15, h * 0.52]], gold());
      for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, x = Math.sin(a) * head.hw * 1.15, z = head.cz + Math.cos(a) * head.hd * 1.15; put(new THREE.ConeGeometry(0.013, 0.038, 4), gold(), x, Y0 + h * 0.5 + 0.018, z).rotation.y = a; put(new THREE.SphereGeometry(0.0055, 12, 8), std(i % 2 ? '#c9332b' : '#2ba8a0', { roughness: 0.15 }), x * 1.03, Y0 + h * 0.34, head.cz + Math.cos(a) * head.hd * 1.185); }
    },
    turban(l) {
      const { head } = get(), h = H() + 0.03, m = cloth(l.hatColor);
      lathe(DOME(h * 1.15, 1.02), cloth('#a3222b'));
      for (let i = 0; i < 7; i++) { // витки ткани наискосок
        const k = i / 6, tilt = (i % 2 ? 1 : -1) * 0.13, r = 1.17 - 0.2 * k * k, y = 0.006 + h * 0.86 * k, pts = [];
        for (let j = 0; j < 40; j++) { const a = j / 40 * TAU; pts.push(new THREE.Vector3(Math.sin(a) * head.hw * r, Y0 + y + Math.sin(a) * tilt * 0.1, head.cz + Math.cos(a) * head.hd * r)); }
        put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 96, 0.0165 - 0.003 * k, 12, true), m);
      }
      put(new THREE.SphereGeometry(0.0095, 16, 12), std('#2ba84a', { roughness: 0.15 }), 0, Y0 + 0.03, head.cz + head.hd * 1.17 + 0.017);
    },
  };
  function fur(color, r, w) { // меховой край: неровный валик
    const { head } = get();
    sheet(140, 14, (u, v) => { const a = u * TAU, b = v * TAU, n = 0.75 + 0.5 * noise3(Math.sin(a) * 30 + Math.cos(b) * 5, Math.cos(a) * 30, Math.sin(b) * 5 + 3), q = w * 0.5 * n; return [Math.sin(a) * (head.hw * r + Math.cos(b) * q * 0.6), Y0 + 0.012 + Math.sin(b) * q, head.cz + Math.cos(a) * (head.hd * r + Math.cos(b) * q * 0.6), 0.6 + 0.5 * n]; }, cloth(color, { roughness: 1 }), true);
  }
  function star5(x, y, z, r, color, n = 5) {
    const s = new THREE.Shape(); for (let i = 0; i < n * 2; i++) { const a = i * Math.PI / n, q = i % 2 ? r * (n > 5 ? 0.6 : 0.42) : r; s[i ? 'lineTo' : 'moveTo'](Math.sin(a) * q, Math.cos(a) * q); }
    return put(new THREE.ExtrudeGeometry(s, { depth: 0.0022, bevelEnabled: true, bevelSize: 0.0008, bevelThickness: 0.001, bevelSegments: 1 }), std(color, { metalness: 0.5, roughness: 0.3 }), x, y, z);
  }

  // ---------------- ткань от пояса ----------------
  const tag = (m) => { m.userData.cloth = true; return stay(m, 6); };
  // самый дальний от оси край тела по кругу: ткань не должна пропускать бёдра
  let prof = null; const NA = 48, Y1 = 0.8, NY = 11;
  function around(a, y) {
    if (!prof) {
      prof = new Float32Array(NA * NY); const v = new THREE.Vector3();
      for (const m of get().body) { const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); if (v.y < Y1 || v.y > 1.01 || Math.abs(v.x) > 0.205) continue; const j = Math.min(NY - 1, Math.floor((v.y - Y1) / 0.02)) * NA + Math.floor(((Math.atan2(v.x, v.z) / TAU + 1) % 1) * NA); prof[j] = Math.max(prof[j], Math.hypot(v.x, v.z)); } }
    }
    let r = 0; const q = ((a / TAU + 2) % 1) * NA - 0.5, k = Math.floor(q), f = q - k, R = (j, i) => prof[j * NA + (i + NA) % NA];
    for (let j = Math.max(0, Math.min(NY - 1, Math.floor((y - Y1) / 0.02))); j < NY; j++) r = Math.max(r, R(j, k) * (1 - f) + R(j, k + 1) * f);
    return r;
  }
  // юбка, халат или фалды мундира: a0 — сколько открыто спереди
  function skirt(color, hem, kind, a0 = 0) {
    const zf = surf(0, 0.95) + 0.02 + bulge(get().belly, 0, 0.99), zb = -surf(0, 0.95, -1) + 0.022, strips = kind === 'strips', top = kind === 'tails' ? 0.994 : 0.982;
    const len = top - hem;
    return tag(sheet(strips ? 192 : 128, 26, (u, v) => {
      const a = a0 + u * (TAU - 2 * a0), y = top - len * v, w = smoothstep(0, 1, v), fold = strips ? 0 : 0.035 * v * Math.sin(a * 13 + 2 * v) + 0.02 * v * Math.sin(a * 7);
      const rx = 0.158 + 0.03 * smoothstep(0, 0.2, len * v) + len * (strips ? 0.17 : 0.07) * w, rf = zf + 0.012 + len * 0.17 * w, rb = zb + 0.006 + len * 0.1 * w, c = Math.cos(a);
      const s = strips ? 0.62 + 0.38 * Math.pow(Math.abs(Math.sin(a * 16)), 0.35) : 1 - 0.25 * v * Math.max(0, -Math.sin(a * 13 + 2 * v));
      let X = Math.sin(a) * rx, Z = c * (c > 0 ? rf : rb); const need = around(Math.atan2(X, Z), y) + 0.02 + 0.012 * w, r = Math.hypot(X, Z);
      if (r < need) { X *= need / r; Z *= need / r; }
      return [X * (1 + fold), y, Z * (1 + fold), s];
    }, cloth(color), a0 === 0));
  }
  function cape(color) {
    // край спины на каждой высоте; ткань свисает с самой выступающей точки
    const back = new Float32Array(34), v3 = new THREE.Vector3();
    for (const m of get().body) { const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i++) { v3.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); const j = Math.floor((1.48 - v3.y) / 0.02); if (j >= 0 && j < 34 && Math.abs(v3.x) < 0.2) back[j] = Math.min(back[j], v3.z); } }
    for (let j = 1; j < 34; j++) back[j] = Math.min(back[j], back[j - 1]);
    const zb = (y) => { const q = Math.max(0, Math.min(32.99, (1.48 - y) / 0.02)), k = Math.floor(q); return back[k] + (back[k + 1] - back[k]) * (q - k); };
    tag(sheet(64, 40, (u, v) => {
      const s = u * 2 - 1, y = 1.462 - 1.14 * v, w = 0.105 + 0.12 * smoothstep(0, 0.16, v) + 0.05 * v;
      const x = s * w, over = Math.pow(Math.abs(s), 3) * 0.05 * smoothstep(0.03, 0.2, v);
      const top = smoothstep(0.1, 0, v), z = zb(y - 0.02) - 0.026 - 0.014 * (1 - top) - 0.13 * v + over * (1 - 0.6 * v) + (0.006 + 0.016 * v) * Math.sin(s * 11 + v * 2);
      return [x, y - 0.02 * Math.abs(s) * top, z, 0.82 + 0.18 * Math.cos(s * 11 + v * 2)];
    }, cloth(color)));
    for (const s of [-1, 1]) tag(put(new THREE.SphereGeometry(0.016, 20, 14), gold(), s * 0.098, 1.452, 0.035)).scale.z = 0.6;
    const pts = []; for (let i = 0; i <= 10; i++) { const x = -0.098 + 0.196 * i / 10; pts.push([x, 1.452 - 0.05 * Math.sin(Math.PI * i / 10), front(x, 1.44 - 0.05 * Math.sin(Math.PI * i / 10)) + 0.006]); }
    tag(hose(pts, 0.0035, '#d9ab3a'));
  }

  // ---------------- знаки на мундире ----------------
  const down = new THREE.Raycaster();
  const topY = (x, z) => { down.set(new THREE.Vector3(x, 1.7, z), new THREE.Vector3(0, -1, 0)); const h = down.intersectObjects(get().body, false)[0]; return h ? h.point.y : 1.44; };
  function epaulettes(color, flat) {
    for (const s of [-1, 1]) {
      const y0 = topY(s * 0.105, -0.012), y1 = topY(s * 0.16, -0.012), a = Math.atan2(y1 - y0, 0.055);
      const b = tag(put(new THREE.BoxGeometry(0.1, 0.006, 0.05), gold(color), s * 0.128, (y0 + y1) / 2 + 0.013, -0.012)); b.rotation.z = s * a;
      if (flat) { for (const q of [0.03, 0]) tag(star5(s * (0.128 + q), topY(s * (0.128 + q), -0.012) + 0.022, -0.012, 0.012, '#c9332b')).rotation.x = -Math.PI / 2; continue; }
      const p = tag(put(new THREE.CylinderGeometry(0.036, 0.04, 0.012, 32), gold(color), s * 0.172, y1 + 0.006, -0.012)); p.rotation.z = s * a * 0.9; p.scale.z = 1.15;
      const f = tag(put(new THREE.CylinderGeometry(0.04, 0.048, 0.042, 48, 1, true), gold(color), s * 0.18, y1 - 0.018, -0.012)); f.rotation.z = s * a * 0.6; f.scale.z = 1.12;
    }
  }
  function buttons(color, open) {
    const m = gold(color), g = new THREE.SphereGeometry(0.0062, 14, 10);
    for (const s of open ? [-1, 1] : [0]) for (let i = 0; i < 6; i++) { const y = 1.36 - i * 0.062, x = s * (open + 0.014 + 0.02 * smoothstep(1.1, 1.4, y)); stay(put(g.clone(), m, x, y, front(x, y) + 0.006)).scale.z = 0.6; }
  }
  // знак лежит на груди: поворот по наклону ткани
  function lay(m, x, y, d) { const e = 0.014, a = (front(x + e, y) - front(x - e, y)) / (2 * e), b = (front(x, y + e) - front(x, y - e)) / (2 * e), n = new THREE.Vector3(-a, -b, 1).normalize(); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n); m.position.set(x, y, front(x, y)).addScaledVector(n, d); return stay(m); }
  function stars(n) { for (let i = 0; i < n; i++) { const x = 0.094 - (i % 2) * 0.03, y = 1.29 - i * 0.05; lay(star5(0, 0, 0, 0.021, i % 2 ? '#d9ab3a' : '#dfe4ea', 8), x, y, 0.006); lay(star5(0, 0, 0, 0.009, '#c9332b', 8), x, y, 0.009); } }
  function ribbons() { ['#c9332b', '#e88a1a', '#2f5fb0', '#1fa35b', '#d9ab3a', '#c9332b', '#8b5cf6', '#e88a1a'].forEach((c, i) => { const x = -0.055 - (i % 4) * 0.0185, y = 1.318 - (i >> 2) * 0.0125; lay(put(new THREE.BoxGeometry(0.0175, 0.0115, 0.004), cloth(c)), x, y, 0.008); }); }
  function belt(color) {
    const zf = surf(0, 0.985) + 0.017 + bulge(get().belly, 0, 0.985), zb = -surf(0, 0.985, -1) + 0.018, rx = 0.166;
    tag(sheet(96, 6, (u, v) => { const a = u * TAU, c = Math.cos(a), q = 0.006 * Math.sin(v * Math.PI); let X = Math.sin(a) * rx, Z = c * (c > 0 ? zf : zb); const r = Math.hypot(X, Z), k = Math.max(1, (around(Math.atan2(X, Z), 0.97) + 0.022) / r) + q / r; return [X * k, 0.966 + 0.046 * v, Z * k]; }, cloth(color, { roughness: 0.6 }), true));
    const b = tag(put(new THREE.BoxGeometry(0.045, 0.036, 0.008), gold(), 0, 0.99, zf + 0.008)); return b;
  }

  // ---------------- борода и усы: по форме лица ----------------
  const g1 = (x, s) => Math.exp(-((x / s) ** 2));
  const MASK = {
    moustache: (x, y, z) => 0.0044 * smoothstep(0.036, 0.014, x) + 0.0008 - Math.abs(y + 0.0492 + 0.22 * Math.max(0, x - 0.01)) - (x > 0.036 ? 1 : 0),
    goatee: (x, y, z) => Math.max(MASK.moustache(x, y, z), Math.min(-0.0735 - y, 0.028 - x, y + 0.13)),
    sideburns: (x, y, z) => x < 0.045 ? -1 : Math.min(z + 0.004, 0.034 - z - 0.25 * (y + 0.03), y + 0.062, 0.022 - y),
    full: (x, y, z) => {
      const lip = (Math.hypot(x / 0.0245, (y + 0.0615) / 0.0088) - 1) * 0.0088;
      return Math.max(MASK.moustache(x, y, z), Math.min(lip, y + 0.128, -0.012 - 0.62 * Math.max(0, z) - y, x > 0.05 ? z + 0.002 : 1));
    },
  };
  const hairMat = (color) => {
    const m = cloth(color, { roughness: 0.75, vertexColors: true });
    m.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aM;\nvarying float vM;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvM = aM;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vM;').replace('#include <color_fragment>', '#include <color_fragment>\nif (vM < 0.0) discard;');
    };
    m.customProgramCacheKey = () => 'beard';
    return m;
  };
  function beard([kind, color, len]) {
    const src = headMesh, P = src.geometry.attributes.position, N = src.geometry.attributes.normal, ix = src.geometry.userData.fullIndex || src.geometry.index, f = MASK[kind];
    const v = new THREE.Vector3(), n = new THREE.Vector3(), map = new Map(), pos = [], col = [], mk = [], idx = [], M = new Float32Array(P.count).fill(-1);
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(src.matrixWorld); if (v.y > 1.675 || v.z < -0.01) continue; M[i] = f(Math.abs(v.x), v.y - 1.645, v.z); }
    const add = (i) => {
      let j = map.get(i); if (j !== undefined) return j;
      v.fromBufferAttribute(P, i).applyMatrix4(src.matrixWorld); n.fromBufferAttribute(N, i).transformDirection(src.matrixWorld);
      const e = smoothstep(-0.0005, 0.009, M[i]), st = noise3(v.x * 520 + v.y * 60, v.z * 520, v.y * 55), t = 0.0007 + e * (kind === 'full' ? 0.0085 : kind === 'goatee' ? 0.006 : 0.0045) * (0.7 + 0.6 * st);
      j = pos.length / 3; map.set(i, j); pos.push(v.x + n.x * t, v.y + n.y * t - e * 0.002, v.z + n.z * t); const c = 0.62 + 0.75 * st; col.push(c, c, c); mk.push(M[i]);
      return j;
    };
    const a = ix.array;
    for (let i = 0; i < a.length; i += 3) if (M[a[i]] > 0 || M[a[i + 1]] > 0 || M[a[i + 2]] > 0) idx.push(add(a[i]), add(a[i + 1]), add(a[i + 2]));
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('aM', new THREE.Float32BufferAttribute(mk, 1));
    g.setIndex(idx); g.computeVertexNormals();
    const mat = hairMat(color); put(g, mat);
    if (!len) return;
    // длинная прядь от подбородка вниз
    const wide = kind === 'full' ? 0.043 : 0.019, m2 = cloth(color, { roughness: 0.75 });
    sheet(72, 30, (u, w) => {
      const q = u * TAU, y = 1.568 - (len + 0.034) * w, r = (0.5 + 0.5 * smoothstep(0, 0.25, w)) * Math.pow(Math.max(0, 1 - Math.pow(w, 2.4)), 0.6), st = noise3(Math.sin(q) * 9 + 5, Math.cos(q) * 9, w * 3.2);
      const x = Math.sin(q) * wide * r * (0.86 + 0.3 * st), z = 0.062 + 0.034 * smoothstep(0, 0.4, w) + Math.cos(q) * (kind === 'full' ? 0.024 : 0.014) * r * (0.8 + 0.4 * st);
      return [x, y - 0.012 * (st - 0.5) * w, z, 0.6 + 0.75 * st];
    }, m2, true);
  }

  // надеть всё, что описано в look (l) и в герое
  function dress(l, h) {
    if (l.skirt) skirt(...l.skirt);
    if (l.tails) skirt(l.tails, 0.56, 'tails', 1.15);
    if (l.belt) belt(l.belt);
    if (l.cape) cape(l.cape);
    if (l.epaulettes) epaulettes(l.epaulettes);
    if (l.boards) epaulettes(l.boards, true);
    if (l.buttons) buttons(l.buttons, l.open ? l.open[1] : 0);
    if (l.star) stars(l.star);
    if (l.ribbons) ribbons();
    if (h.beard) beard(h.beard);
  }
  return { HATS, dress };
}

// ---------------- позы ----------------
// t — секунды: человек чуть дышит и переминается
export function heroPose(kind, t, P) {
  const b = Math.sin(t * 1.5), s = Math.sin(t * 0.45);
  P.off = [0.012 * s, -0.014, 0]; P.root = [0, 0, 0.012 * s]; P.waist = [0.03 * s, 0.006 * b, -0.012 * s]; P.neck = [0.12 * Math.sin(t * 0.31), 0.02 * Math.sin(t * 0.5), 0];
  P.stage = [0, 0, 0];
  const set = (S, hand, pole, wrist = [0, 0, 0]) => { S.hand = hand; S.pole = pole; S.wrist = wrist; };
  set(P.R, [0.27, 0.9, 0.03], [0.35, 0, -1]); set(P.L, [0.27, 0.9, 0.03], [0.35, 0, -1]);
  P.R.foot = [0.11, 0, 0.01]; P.L.foot = [0.11, 0, 0]; P.R.fyaw = P.L.fyaw = 0.28;
  if (kind === 'waistcoat') { set(P.R, [0.075, 1.17 + 0.002 * b, 0.175], [1, -0.55, 0], [0, -0.9, 0]); set(P.L, [0.2, 0.93, -0.1], [0.8, 0, -0.8]); P.L.foot = [0.12, 0, 0.07]; P.neck[0] += 0.12; }
  if (kind === 'proud') { set(P.L, [0.2, 1.015, 0.055], [1, 0, -0.35], [0.4, 0, 0]); P.neck[1] -= 0.06; P.R.foot = [0.13, 0, 0.07]; }
  if (kind === 'lame') { P.root[2] -= 0.045; P.off[0] += 0.03; P.R.foot = [0.17, 0, 0.09]; P.R.fyaw = 0.45; set(P.L, [0.2, 1.015, 0.055], [1, 0, -0.35], [0.4, 0, 0]); set(P.R, [0.24, 0.96, 0.12], [0.5, 0, -1]); }
  if (kind === 'calm') { P.L.foot = [0.12, 0, 0.05]; }
  return P;
}
