// =============================================================
//  petfx.js — эффекты танцпола: цветные следы за лапами, отпечатки
//  на полу, ленты, лепестки, звёзды, конфетти и светлый круг.
//  Всё рисуется несколькими вызовами, поэтому телефон справляется.
// =============================================================
import * as THREE from 'three';

const TAU = Math.PI * 2, R = Math.random;
const rgb = (c) => { const q = new THREE.Color(c).convertLinearToSRGB(); return [q.r, q.g, q.b]; };
const hue = (h, l = 0.6) => { const q = new THREE.Color().setHSL(((h % 1) + 1) % 1, 0.95, l).convertLinearToSRGB(); return [q.r, q.g, q.b]; };
const canvas = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };

// ---------------- картинки частиц: белые, цвет даёт видеокарта ----------------
const KIND = { star: 0, square: 1, petal: 2, sparkle: 3, circle: 4, note: 5, heart: 6, paper: 7 };
const atlas = () => canvas(256, 128, (x) => {
  const cell = (i, f) => { x.save(); x.translate((i % 4) * 64 + 32, (i >> 2) * 64 + 32); x.fillStyle = x.strokeStyle = '#fff'; x.beginPath(); f(); x.restore(); };
  cell(0, () => { for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * TAU / 10, r = i % 2 ? 11 : 26; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x.fill(); });
  cell(1, () => { x.rect(-17, -17, 34, 34); x.lineWidth = 9; x.stroke(); });
  cell(2, () => { x.moveTo(0, 25); x.bezierCurveTo(-27, 8, -16, -25, 0, -17); x.bezierCurveTo(16, -25, 27, 8, 0, 25); x.fill(); });
  cell(3, () => { for (let i = 0; i < 8; i++) { const a = i * TAU / 8, r = i % 2 ? 5 : 28; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x.fill(); });
  cell(4, () => { x.arc(0, 0, 21, 0, TAU); x.lineWidth = 6; x.stroke(); x.beginPath(); x.arc(-7, -8, 4, 0, TAU); x.fill(); });
  cell(5, () => { x.ellipse(-8, 17, 10, 7.5, -0.35, 0, TAU); x.fill(); x.fillRect(-1, -24, 5, 42); x.beginPath(); x.moveTo(2, -24); x.quadraticCurveTo(20, -16, 15, 3); x.quadraticCurveTo(12, -10, 2, -10); x.fill(); });
  cell(6, () => { x.moveTo(0, 23); x.bezierCurveTo(-40, -6, -16, -31, 0, -12); x.bezierCurveTo(16, -31, 40, -6, 0, 23); x.fill(); });
  cell(7, () => { x.fillRect(-11, -20, 22, 40); });
});
const N = 260;
function makeParticles(scene) {
  const g = new THREE.BufferGeometry(), a = { position: [3], tint: [3], look: [4] }; // look: размер, поворот, картинка, прозрачность
  for (const k in a) { a[k] = new THREE.BufferAttribute(new Float32Array(N * a[k][0]), a[k][0]); a[k].setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a[k]); }
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { map: { value: atlas() }, uH: { value: 800 } },
    vertexShader: 'attribute vec3 tint; attribute vec4 look; varying vec3 vC; varying vec4 vL; uniform float uH; void main() { vC = tint; vL = look; vec4 q = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * q; gl_PointSize = look.w > 0.0 ? look.x * uH * projectionMatrix[1][1] * 0.5 / -q.z : 0.0; }',
    fragmentShader: 'uniform sampler2D map; varying vec3 vC; varying vec4 vL; void main() { vec2 p = gl_PointCoord - 0.5; float c = cos(vL.y), s = sin(vL.y); p = mat2(c, s, -s, c) * p * 1.42; if (abs(p.x) > 0.5 || abs(p.y) > 0.5) discard; float k = floor(vL.z + 0.5), r = floor(k / 4.0); vec2 u = vec2((k - r * 4.0 + p.x + 0.5) / 4.0, 1.0 - (r + p.y + 0.5) / 2.0); float a = texture2D(map, u).a * vL.w; if (a < 0.02) discard; gl_FragColor = vec4(vC, a); }',
  });
  const o = new THREE.Points(g, m); o.frustumCulled = false; o.raycast = () => {}; o.renderOrder = 33; o.visible = false; scene.add(o);
  const L = Array.from({ length: N }, () => ({ l: 0 })); let at = 0, live = 0;
  return {
    o, get live() { return live; },
    add(k, p, o2 = {}) { const q = L[at]; at = (at + 1) % N; Object.assign(q, { k: KIND[k], x: p[0], y: p[1], z: p[2], vx: 0, vy: 0, vz: 0, g: 0, drag: 0.6, sway: 0, l: 1, life: 1.6, size: 0.05, rot: R() * TAU, spin: 0, c: [1, 1, 1], a: 1, ph: R() * TAU }, o2); },
    update(dt, h) {
      m.uniforms.uH.value = h; live = 0;
      for (let i = 0; i < N; i++) {
        const q = L[i]; if (q.l <= 0) { a.look.array[i * 4 + 3] = 0; continue; }
        live++; q.l -= dt / q.life; const f = Math.exp(-dt * q.drag); q.vx *= f; q.vy = q.vy * f - q.g * dt; q.vz *= f; q.ph += dt * 2.4;
        q.x += (q.vx + Math.sin(q.ph) * q.sway) * dt; q.y += q.vy * dt; q.z += (q.vz + Math.cos(q.ph * 0.8) * q.sway) * dt; q.rot += q.spin * dt; if (q.y < 0.012) { q.y = 0.012; q.vx = q.vz = q.sway = q.spin = 0; }
        const u = 1 - q.l, al = q.a * Math.min(1, u * 7) * Math.min(1, q.l * 2.6);
        a.position.setXYZ(i, q.x, q.y, q.z); a.tint.setXYZ(i, ...q.c); a.look.setXYZW(i, q.size, q.rot, q.k, Math.max(0, al));
      }
      o.visible = live > 0; for (const k in a) a[k].needsUpdate = true;
    },
    clear() { for (const q of L) q.l = 0; live = 0; o.visible = false; },
  };
}

// Свечение поверх прозрачного холста: обычное сложение цветов делает холст непрозрачным, и
// погасший след чернеет на фоне. Здесь непрозрачность равна яркости: погасло — значит, исчезло.
const glow = (o) => {
  const m = new THREE.MeshBasicMaterial({ ...o, transparent: true, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor });
  m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <premultiplied_alpha_fragment>', 'gl_FragColor.rgb = clamp(gl_FragColor.rgb * gl_FragColor.a, 0.0, 1.0); gl_FragColor.a = max(gl_FragColor.r, max(gl_FragColor.g, gl_FragColor.b));'); };
  return m;
};

// ---------------- лента: след точки в воздухе ----------------
const LEN = 30;
function makeRibbons(scene, n) {
  const g = new THREE.BufferGeometry(), V = n * LEN * 2, p = new THREE.BufferAttribute(new Float32Array(V * 3), 3), c = new THREE.BufferAttribute(new Float32Array(V * 3), 3), I = [];
  for (const q of [p, c]) q.setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', p); g.setAttribute('color', c);
  for (let r = 0; r < n; r++) for (let i = 0; i < LEN - 1; i++) { const a = (r * LEN + i) * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setIndex(I);
  const m = glow({ vertexColors: true, side: THREE.DoubleSide });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.raycast = () => {}; o.renderOrder = 32; o.visible = false; o.userData.perf = true; scene.add(o);
  const L = Array.from({ length: n }, () => ({ pts: [], w: 0, fade: 1, col: null })), d = new THREE.Vector3(), e = new THREE.Vector3(), t = new THREE.Vector3(), col = new THREE.Color();
  return {
    // точка r-й ленты в этом кадре; w — ширина, col(k) — цвет вдоль следа
    push(r, x, y, z, w, cf, life) { const q = L[r]; q.w = w; q.cf = cf; q.life = life; const a = q.pts[0]; if (a && Math.hypot(a[0] - x, a[1] - y, a[2] - z) > 0.7) q.pts.length = 0; if (!q.pts.length || Math.hypot(q.pts[0][0] - x, q.pts[0][1] - y, q.pts[0][2] - z) > 0.012) { q.pts.unshift([x, y, z, 0]); if (q.pts.length > LEN) q.pts.pop(); } },
    update(dt, camera) {
      let any = false;
      for (let r = 0; r < n; r++) {
        const q = L[r], P = q.pts; for (const a of P) a[3] += dt / (q.life || 0.5); while (P.length && P[P.length - 1][3] >= 1) P.pop(); const last = P[P.length - 1]; if (P.length > 1) any = true;
        for (let i = 0; i < LEN; i++) {
          const v = (r * LEN + i) * 2, a = P[i] || last; if (!a || P.length < 2) { for (const k of [0, 1]) { p.setXYZ(v + k, 0, -9, 0); c.setXYZ(v + k, 0, 0, 0); } continue; }
          const b = P[Math.max(0, Math.min(P.length, i) - 1)], f = P[Math.min(P.length - 1, i + 1)], k = i < P.length ? 1 - a[3] : 0; d.set(f[0] - b[0], f[1] - b[1], f[2] - b[2]); e.set(a[0], a[1], a[2]).sub(camera.position); t.crossVectors(d, e).normalize().multiplyScalar(q.w * (0.25 + 0.75 * k) * 0.5);
          p.setXYZ(v, a[0] + t.x, a[1] + t.y, a[2] + t.z); p.setXYZ(v + 1, a[0] - t.x, a[1] - t.y, a[2] - t.z); q.cf(col, a[3]); col.multiplyScalar(k * k); c.setXYZ(v, col.r, col.g, col.b); c.setXYZ(v + 1, col.r, col.g, col.b);
        }
      }
      o.visible = any; p.needsUpdate = c.needsUpdate = true;
    },
    clear() { for (const q of L) q.pts.length = 0; o.visible = false; },
  };
}

// ---------------- отпечатки лап на полу ----------------
const PRINTS = 56;
function makePrints(scene) {
  const map = canvas(64, 64, (x) => { x.fillStyle = '#fff'; for (const [a, b, r, s, t] of [[32, 42, 15, 12, 0], [13, 28, 6, 8, -0.4], [25, 15, 6.5, 9, -0.1], [39, 15, 6.5, 9, 0.1], [51, 28, 6, 8, 0.4]]) { x.beginPath(); x.ellipse(a, b, r, s, t, 0, TAU); x.fill(); } });
  const g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).rotateY(Math.PI), m = glow({ map });
  const o = new THREE.InstancedMesh(g, m, PRINTS); o.frustumCulled = false; o.raycast = () => {}; o.renderOrder = 1; o.visible = false; o.userData.perf = true; scene.add(o);
  const L = Array.from({ length: PRINTS }, () => ({ l: 0, c: new THREE.Color() })), M = new THREE.Matrix4(), c = new THREE.Color(); let at = 0;
  for (let i = 0; i < PRINTS; i++) { o.setMatrixAt(i, M.makeScale(0, 0, 0)); o.setColorAt(i, c.set(0)); }
  return {
    add(x, z, yaw, size, color, life = 2.6) { const q = L[at]; q.l = 1; q.life = life; q.c.set(color); o.setMatrixAt(at, M.makeRotationY(yaw).scale(new THREE.Vector3(size, 1, size)).setPosition(x, 0.0025 + at * 0.00002, z)); at = (at + 1) % PRINTS; o.instanceMatrix.needsUpdate = true; },
    update(dt) { let any = false; for (let i = 0; i < PRINTS; i++) { const q = L[i]; if (q.l > 0) { q.l -= dt / q.life; any = true; } o.setColorAt(i, c.copy(q.c).multiplyScalar(Math.max(0, q.l) ** 1.3)); } o.visible = any; o.instanceColor.needsUpdate = true; },
    clear() { for (const q of L) q.l = 0; o.visible = false; },
  };
}

// ---------------- светлый круг на полу: узор свой у каждого настроения ----------------
const DISC = {
  glow() {},
  tiles(x) { for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { const a = (i * 7 + j * 3) % 5; x.globalAlpha = 0.12 + a * 0.14; x.fillRect(i * 64 + 4, j * 64 + 4, 56, 56); } },
  dots(x) { for (let r = 1; r < 6; r++) for (let i = 0; i < r * 7; i++) { const a = i / (r * 7) * TAU + r; x.globalAlpha = 0.35 + 0.5 * ((i * 5 + r) % 3) / 2; x.beginPath(); x.ellipse(256 + Math.cos(a) * r * 42, 256 + Math.sin(a) * r * 42, 8 + r * 2.2, 6 + r, a, 0, TAU); x.fill(); } },
  rays(x) { for (let i = 0; i < 16; i++) { x.globalAlpha = i % 2 ? 0.75 : 0.25; x.beginPath(); x.moveTo(256, 256); x.arc(256, 256, 256, i / 16 * TAU, (i + 0.62) / 16 * TAU); x.fill(); } },
  petals(x) { x.lineWidth = 3; for (let r = 1; r < 5; r++) for (let i = 0; i < 12; i++) { x.globalAlpha = 0.6 - r * 0.09; x.save(); x.translate(256, 256); x.rotate((i + (r % 2) / 2) / 12 * TAU); x.beginPath(); x.ellipse(0, -r * 48, 11 + r * 6, 30, 0, 0, TAU); x.stroke(); x.restore(); } },
  rings(x) { for (let r = 1; r < 8; r++) { x.globalAlpha = 0.75 - r * 0.07; x.lineWidth = 3 + (r % 3) * 3; x.beginPath(); x.arc(256, 256, r * 34, 0, TAU); x.stroke(); } },
  grid(x) { x.lineWidth = 3; x.globalAlpha = 0.7; for (let i = 0; i <= 12; i++) { x.beginPath(); x.moveTo(i * 42.7, 0); x.lineTo(i * 42.7, 512); x.moveTo(0, i * 42.7); x.lineTo(512, i * 42.7); x.stroke(); } },
};
function makeDisc(scene) {
  const tex = {}, m = glow({ opacity: 0 }), o = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 2.9).rotateX(-Math.PI / 2), m);
  o.position.y = 0.0012; o.renderOrder = -1; o.raycast = () => {}; o.visible = false; o.userData.perf = true; scene.add(o); let k = 0, want = 0, spin = 0;
  const make = (kind) => (tex[kind] ||= canvas(512, 512, (x) => { x.fillStyle = x.strokeStyle = '#fff'; DISC[kind](x); x.globalAlpha = 1; const g = x.createRadialGradient(256, 256, 0, 256, 256, 256); x.globalCompositeOperation = 'destination-in'; g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.55, 'rgba(0,0,0,.85)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 512, 512); x.globalCompositeOperation = 'lighter'; const h = x.createRadialGradient(256, 256, 0, 256, 256, 240); h.addColorStop(0, 'rgba(255,255,255,.34)'); h.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = h; x.fillRect(0, 0, 512, 512); }));
  return {
    on(kind, color, sp = 0) { m.map = make(kind); m.color.set(color); m.needsUpdate = true; want = 1; spin = sp; o.visible = true; }, off() { want = 0; }, tint(c) { m.color.copy(c); },
    update(dt, pulse) { if (!o.visible) return; k += (want - k) * Math.min(1, dt * 4); m.opacity = k * (0.34 + 0.3 * pulse); o.rotation.y += spin * dt; if (!want && k < 0.02) { k = 0; o.visible = false; } },
    clear() { k = want = 0; o.visible = false; },
  };
}
export function initPetFx(scene) {
  const parts = makeParticles(scene), ribbons = makeRibbons(scene, 8), prints = makePrints(scene), disc = makeDisc(scene);
  return { parts, ribbons, prints, disc, rgb, hue, clear() { for (const q of [parts, ribbons, prints, disc]) q.clear(); } };
}
