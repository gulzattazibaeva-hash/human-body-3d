// =============================================================
//  petpose.js — суставы Пульса и Снежинки. Точки модели не меняются:
//  видеокарта поворачивает плечи, локти, бёдра, колени, спину, шею и
//  хвост каждого зверя по его «чертежу» (rig в cat.js и dog.js).
//  Та же математика есть на процессоре: по ней лапы встают на пол.
// =============================================================
import * as THREE from 'three';
import { smoothstep } from './geometry.js';

const f1 = (x) => x.toFixed(4), f3 = (a) => `vec3(${a.map(f1).join(', ')})`;
const PI = Math.PI, TAU = PI * 2;
const wrap = (a) => a - TAU * Math.round(a / TAU);

// uLeg: [бедро или плечо, в сторону, колено или локоть, стопа] для лап: левая и правая передние, левая и правая задние
// uBody: спина — наклон, поворот, скручивание; наклон шеи. uBend: хвост вбок и вверх, голова набок, поворот шеи
// uSpec: очки подняты на лоб, очки съехали на нос
export const poseUniforms = () => ({ uOn: { value: 0 }, uLeg: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) }, uBody: { value: new THREE.Vector4() }, uBend: { value: new THREE.Vector4() }, uSpec: { value: new THREE.Vector2() } });

export const poseCode = (R) => `
uniform float uOn; uniform vec4 uLeg[4]; uniform vec4 uBody, uBend; uniform vec2 uSpec;
vec3 pX(vec3 v, float a) { float c = cos(a), s = sin(a); return vec3(v.x, c * v.y - s * v.z, s * v.y + c * v.z); }
vec3 pY(vec3 v, float a) { float c = cos(a), s = sin(a); return vec3(c * v.x + s * v.z, v.y, c * v.z - s * v.x); }
vec3 pZ(vec3 v, float a) { float c = cos(a), s = sin(a); return vec3(c * v.x - s * v.y, s * v.x + c * v.y, v.z); }
void petPose(vec3 r, inout vec3 p, inout vec3 n) {
  if (uOn < 0.5) return;
  if (r.y < ${f1(R.top)} && r.z > ${f1(R.tz[1])}) {
    bool f = r.z > ${f1(R.zm)}; float sd = r.x > 0.0 ? 1.0 : -1.0; vec4 L = uLeg[(f ? 0 : 2) + (r.x > 0.0 ? 0 : 1)];
    vec3 A = f ? ${f3(R.J[0][0])} : ${f3(R.J[1][0])}, B = f ? ${f3(R.J[0][1])} : ${f3(R.J[1][1])}, C = f ? ${f3(R.J[0][2])} : ${f3(R.J[1][2])};
    A.x *= sd; B.x *= sd; C.x *= sd;
    float side = smoothstep(0.003, 0.034, abs(r.x)), w1 = side * max(1.0 - smoothstep(${f1(R.low - 0.03)}, ${f1(R.low)}, r.y), (1.0 - smoothstep(${f1(R.low)}, ${f1(R.top)}, r.y)) * (1.0 - smoothstep(${f1(R.zw[0])}, ${f1(R.zw[1])}, abs(r.z - A.z))));
    float w2 = w1 * (1.0 - smoothstep(B.y - 0.045, B.y + 0.045, r.y)), w3 = w1 * (1.0 - smoothstep(C.y - 0.03, C.y + 0.03, r.y));
    p = C + pX(p - C, L.w * w3); n = pX(n, L.w * w3);
    p = B + pX(p - B, L.z * w2); n = pX(n, L.z * w2);
    p = A + pX(pZ(p - A, L.y * w1), L.x * w1); n = pX(pZ(n, L.y * w1), L.x * w1);
  }
  float wt = (1.0 - smoothstep(${f1(R.tz[1])}, ${f1(R.tz[0])}, r.z)) * step(0.36, r.y); vec3 T = ${f3(R.tail)};
  if (wt > 0.0) { p = T + pY(pX(p - T, uBend.y * wt), uBend.x * wt); n = pY(pX(n, uBend.y * wt), uBend.x * wt); }
  float wn = smoothstep(${f1(R.nz[0])}, ${f1(R.nz[1])}, r.z) * smoothstep(${f1(R.ny[0])}, ${f1(R.ny[1])}, r.y); vec3 N = ${f3(R.neck)};
  p = N + pY(pX(p - N, uBody.w * wn), uBend.w * wn); n = pY(pX(n, uBody.w * wn), uBend.w * wn);
  float wf = smoothstep(${f1(R.sz[0])}, ${f1(R.sz[1])}, r.z); vec3 S = ${f3(R.spine)};
  p = S + pY(pX(pZ(p - S, uBody.z * wf), uBody.x * wf), uBody.y * wf); n = pY(pX(pZ(n, uBody.z * wf), uBody.x * wf), uBody.y * wf);
}`;

// ---------------- то же на процессоре ----------------
const rx = (v, a) => { const c = Math.cos(a), s = Math.sin(a), y = v[1]; v[1] = c * y - s * v[2]; v[2] = s * y + c * v[2]; };
const ry = (v, a) => { const c = Math.cos(a), s = Math.sin(a), x = v[0]; v[0] = c * x + s * v[2]; v[2] = c * v[2] - s * x; };
const rz = (v, a) => { const c = Math.cos(a), s = Math.sin(a), x = v[0]; v[0] = c * x - s * v[1]; v[1] = s * x + c * v[1]; };
const about = (p, o, f) => { p[0] -= o[0]; p[1] -= o[1]; p[2] -= o[2]; f(p); p[0] += o[0]; p[1] += o[1]; p[2] += o[2]; };

// точка r из позы покоя → где она сейчас (в осях зверя)
export function posePoint(S, U, r, p = [0, 0, 0]) {
  const M = S.move, R = S.rig, B = U.uBody.value, E = U.uBend.value, H = U.uHead.value, [x, y, z] = r; p[0] = x; p[1] = y; p[2] = z;
  const w = smoothstep(M.hz[0], M.hz[1], z) * smoothstep(M.hy[0], M.hy[1], y);
  if (w > 0) { const o = M.o, h = M.shift || [0, 0, 0], k = 1 + M.big * w; about(p, o, (v) => { rz(v, E.z * w); rx(v, H.y * w); ry(v, H.x * w); v[0] *= k; v[1] *= k; v[2] *= k; }); for (let i = 0; i < 3; i++) p[i] += h[i] * w; }
  if (y < R.top && z > R.tz[1]) {
    const f = z > R.zm ? 0 : 1, sd = x > 0 ? 1 : -1, L = U.uLeg.value[f * 2 + (x > 0 ? 0 : 1)], J = R.J[f], at = (q) => [q[0] * sd, q[1], q[2]];
    const side = smoothstep(0.003, 0.034, Math.abs(x)), w1 = side * Math.max(1 - smoothstep(R.low - 0.03, R.low, y), (1 - smoothstep(R.low, R.top, y)) * (1 - smoothstep(R.zw[0], R.zw[1], Math.abs(z - J[0][2]))));
    const w2 = w1 * (1 - smoothstep(J[1][1] - 0.045, J[1][1] + 0.045, y)), w3 = w1 * (1 - smoothstep(J[2][1] - 0.03, J[2][1] + 0.03, y));
    if (w3) about(p, at(J[2]), (v) => rx(v, L.w * w3)); if (w2) about(p, at(J[1]), (v) => rx(v, L.z * w2)); if (w1) about(p, at(J[0]), (v) => { rz(v, L.y * w1); rx(v, L.x * w1); });
  }
  const wt = y > 0.36 ? 1 - smoothstep(R.tz[1], R.tz[0], z) : 0; if (wt) about(p, R.tail, (v) => { rx(v, E.y * wt); ry(v, E.x * wt); });
  const wn = smoothstep(R.nz[0], R.nz[1], z) * smoothstep(R.ny[0], R.ny[1], y); if (wn) about(p, R.neck, (v) => { rx(v, B.w * wn); ry(v, E.w * wn); });
  const wf = smoothstep(R.sz[0], R.sz[1], z); if (wf) about(p, R.spine, (v) => { rz(v, B.z * wf); rx(v, B.x * wf); ry(v, B.y * wf); });
  return p;
}

// ---------------- лапа тянется к точке: какие нужны углы ----------------
const ang = (y, z) => Math.atan2(z, y), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// i — номер лапы, d — где подушечка (в осях туловища), phi — наклон стопы. Ответ: [плечо, в сторону, локоть, стопа]
export function reach(R, i, d, phi) {
  const J = R.J[i >> 1], s = i % 2 ? -1 : 1, u = [0, 1, 2].map((k) => [J[k + 1][1] - J[k][1], J[k + 1][2] - J[k][2]]), dx0 = J[3][0] - J[0][0], dx = (d[0] - J[0][0] * s) * s;
  const L1 = Math.hypot(...u[0]), L2 = Math.hypot(...u[1]), g1 = ang(...u[0]), g2 = ang(...u[1]), g3 = ang(...u[2]), L3 = Math.hypot(...u[2]), turn = Math.sign(wrap(g1 - ang(u[0][0] + u[1][0], u[0][1] + u[1][1])));
  let y = d[1] - J[0][1], z = d[2] - J[0][2], a1 = 0, a2 = 0, a3 = 0, sp = 0; const Y = y, Z = z;
  for (let k = 0; k < 3; k++) {
    const hy = y - L3 * Math.cos(g3 + phi), hz = z - L3 * Math.sin(g3 + phi), D = clamp(Math.hypot(hy, hz), Math.abs(L1 - L2) + 0.012, (L1 + L2) * 0.998);
    const b = Math.acos(clamp((L1 * L1 + D * D - L2 * L2) / (2 * L1 * D), -1, 1)), q = ang(hy, hz) + turn * b, h = ang(hy, hz);
    a1 = wrap(q - g1); a2 = wrap(ang(D * Math.cos(h) - L1 * Math.cos(q), D * Math.sin(h) - L1 * Math.sin(q)) - g2 - a1); a3 = wrap(phi - a1 - a2);
    if (k === 2) break;
    const c = Math.cos(-a1), n = Math.sin(-a1), y1 = c * Y - n * Z, vz = n * Y + c * Z, vy = -Math.sqrt(Math.max(0.01, dx * dx + y1 * y1 - dx0 * dx0)); // лапа в сторону: наклон в плече, длина та же
    sp = clamp(wrap(Math.atan2(y1, dx) - Math.atan2(vy, dx0)), -1.1, 1.1); y = Math.cos(a1) * vy - Math.sin(a1) * vz; z = Math.sin(a1) * vy + Math.cos(a1) * vz;
  }
  return [a1, sp * s, a2, a3];
}

// ---------------- поза: набор чисел, который заполняет танец ----------------
// лапа: [стоит на точке?, x наружу, y, z, наклон стопы, плечо, в сторону, локоть, кисть]
const NUM = ['x', 'z', 'dy', 'yaw', 'tw', 'pitch', 'roll', 'c', 'g', 'lift', 'nk', 'eye', 'up', 'slip', 'wag', 'sq'];
export const blankPose = () => ({ x: 0, z: 0, dy: 0, yaw: 0, tw: 0, pitch: 0, roll: 0, c: 1, g: 0, lift: 0, nk: 0, eye: 1, up: 0, slip: 0, wag: 1, sq: 0, sp: [0, 0, 0], hd: [0, 0, 0], tl: [0, 0], leg: [0, 1, 2, 3].map(() => [1, 0, 0, 0, 0, 0, 0, 0, 0]) });
export function easePose(a, b, k) { // a плавно идёт к b; полные обороты не раскручиваются обратно
  for (const q of ['yaw', 'roll', 'pitch']) a[q] += TAU * Math.round((b[q] - a[q]) / TAU);
  for (const q of NUM) a[q] += (b[q] - a[q]) * k;
  for (const q of ['sp', 'hd', 'tl']) for (let i = 0; i < a[q].length; i++) a[q][i] += (b[q][i] - a[q][i]) * k;
  for (let i = 0; i < 4; i++) for (let j = 0; j < 9; j++) a.leg[i][j] += (b.leg[i][j] - a.leg[i][j]) * k;
}

// точки, которыми зверь может коснуться пола: самые наружные в каждой клетке
export function touchPoints(geo, R) {
  const p = geo.attributes.position, M = new Map(), h = 0.055;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i); if (z < R.tz[0] && y > 0.36) continue; // хвост не считается
    const k = `${Math.round(x / h)},${Math.round(y / h)},${Math.round(z / h)}`, v = y < 0.09 ? -y : Math.hypot(x, y - R.spine[1]) + Math.abs(z) * 0.3, o = M.get(k); if (!o || v > o[0]) M.set(k, [v, x, y, z]);
  }
  return [...M.values()].map((q) => q.slice(1));
}

const eul = new THREE.Euler(), quat = new THREE.Quaternion(), inv = new THREE.Quaternion(), v3 = new THREE.Vector3(), tmp = [0, 0, 0];
// поставить зверя в позу P: углы суставов → видеокарте, место и поворот → группе; лапы на полу. K — размер
export function applyPose(pet, S, P, X = 0, Z = 0, K = 1) {
  const U = pet.U, R = S.rig, hip = R.J[1][0], g = pet.group; U.uOn.value = 1;
  U.uBody.value.set(P.sp[0], P.sp[1], P.sp[2], P.nk); U.uHead.value.set(P.hd[0], P.hd[1]); U.uBend.value.set(P.tl[0], P.tl[1], P.hd[2], 0); U.uSpec.value.set(P.up, P.slip);
  const pz = hip[2] * (1 - P.c); inv.setFromEuler(eul.set(P.pitch, P.tw, P.roll, 'YXZ')).invert();
  for (let i = 0; i < 4; i++) {
    const l = P.leg[i], s = i % 2 ? -1 : 1, k = Math.max(0, Math.min(1, l[0])); let a = [l[5], l[6] * s, l[7], l[8]];
    if (k > 0.001) {
      v3.set(l[1] * s, l[2] - hip[1] - P.dy, l[3]).applyQuaternion(inv); const d = [v3.x, v3.y + hip[1], v3.z + pz]; let phi = l[4] - P.pitch;
      if (i < 2) { about(d, R.spine, (q) => { ry(q, -P.sp[1]); rx(q, -P.sp[0]); rz(q, -P.sp[2]); }); phi -= P.sp[0]; }
      const b = reach(R, i, d, phi); a = a.map((q, j) => q + (b[j] - q) * k);
    }
    U.uLeg.value[i].set(a[0], a[1], a[2], a[3]);
  }
  g.rotation.set(P.pitch, P.yaw + P.tw, P.roll, 'YXZ'); quat.copy(g.quaternion);
  const bx = X + P.x, bz = Z + P.z; v3.set(0, hip[1], pz).applyQuaternion(quat); g.position.set(-v3.x, hip[1] + P.dy - v3.y, -v3.z); g.scale.set(1 - P.sq * 0.5, 1 + P.sq, 1 - P.sq * 0.5);
  let low = 9; for (const t of pet.touch) { posePoint(S, U, t, tmp); const y = v3.set(tmp[0], tmp[1], tmp[2]).multiply(g.scale).applyQuaternion(quat).y + g.position.y; if (y < low) low = y; }
  g.position.y += (low < 0 ? -low : -low * P.g) + P.lift; g.position.multiplyScalar(K); g.position.x += bx; g.position.z += bz; g.scale.multiplyScalar(K); g.updateMatrixWorld();
}
// обычная стойка: суставы выключены, зверь стоит ровно
export function dropPose(pet) { const U = pet.U, g = pet.group; U.uOn.value = 0; for (const l of U.uLeg.value) l.set(0, 0, 0, 0); U.uBody.value.set(0, 0, 0, 0); U.uBend.value.set(0, 0, 0, 0); U.uSpec.value.set(0, 0); g.rotation.set(0, 0, 0, 'XYZ'); g.scale.setScalar(1); }
