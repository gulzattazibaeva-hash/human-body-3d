// =============================================================
//  pose.js — «суставы» модели. Тело собрано из сотен отдельных
//  мешей без скелета анимации, поэтому сгибание считает видеокарта:
//  шейдер по координатам точки понимает, к какой части тела она
//  относится, и поворачивает её вокруг сустава. Так вместе с кожей
//  двигаются кости, мышцы, органы, сосуды и одежда.
//  Ноги и руки ставятся обратной кинематикой: задаём, где стопа
//  и кисть, а колено и локоть находятся сами.
// =============================================================
import * as THREE from 'three';
import { ARM_IN } from './woman.js';

// суставы взрослой модели (правая/левая сторона — знак x)
const J = {
  neck: [0, 1.5, -0.012], waist: [0, 1.06, -0.01], root: [0, 0.93, 0],
  sh: [0.165, 1.4, -0.012], el: [0.236, 1.11, -0.018], wr: [0.2695, 0.885, 0.006],
  hip: [0.09, 0.9, 0], kn: [0.0885, 0.49, -0.002], an: [0.084, 0.085, -0.012],
};
const v3 = (a, s = 1) => new THREE.Vector3(a[0] * s, a[1], a[2]);
const glv = (a) => `vec3(${a.map((x) => x.toFixed(4)).join(',')})`;

const HEAD = `
attribute float aLimb;
uniform float uPoseOn, uPoseIn; uniform vec4 uPoseQ[15]; uniform vec3 uPoseT;
vec3 pzP; vec3 pzN; bool pzDone = false;
void pzRot(vec4 q, vec3 c, float w) {
  if (w <= 0.0) return;
  q = normalize(mix(vec4(0.0, 0.0, 0.0, 1.0), q, w));
  vec3 p = pzP - c;
  pzP = c + p + 2.0 * cross(q.xyz, cross(q.xyz, p) + q.w * p);
  pzN = pzN + 2.0 * cross(q.xyz, cross(q.xyz, pzN) + q.w * pzN);
}
void pzRun(vec3 r, vec3 n) {
  pzP = r; pzN = n; pzDone = true;
  if (uPoseOn < 0.5) return;
  float ax = abs(r.x) + uPoseIn * 0.9 * step(0.9, r.y) * smoothstep(0.1, 0.15, abs(r.x)), y = r.y;
  vec3 m = vec3(r.x < 0.0 ? -1.0 : 1.0, 1.0, 1.0);
  int k = r.x < 0.0 ? 3 : 9;
  float b = mix(0.195, 0.167, smoothstep(0.92, 1.2, y)) - 0.25 * max(0.0, y - 1.31);
  float h = mix(0.008, 0.03, smoothstep(1.15, 1.36, y));
  float arm = aLimb > 5.5 ? 0.0 : aLimb > 3.5 ? aLimb - 4.0 : aLimb > 1.5 ? 0.0 : aLimb > 0.5 ? 1.0 : smoothstep(b - h, b + h, ax) * step(y, 1.5);
  float leg = (1.0 - smoothstep(0.8, 0.94, y)) * mix(1.0, smoothstep(0.0, 0.06, ax), smoothstep(0.72, 0.8, y)) * (1.0 - arm);
  if (aLimb > 5.5) leg = 0.0; // юбки, халаты и плащи висят от пояса и не гнутся с ногой
  if (aLimb > 2.5 && aLimb < 3.5) { leg *= 0.35; pzP.y += 0.6 * max(0.0, 0.865 - y); } // низ таза подтянут, чтобы не висел между ног
  if (arm > 0.0) {
    pzRot(uPoseQ[k + 2], (${glv(J.wr)} - vec3(uPoseIn, 0.0, 0.0)) * m, arm * (1.0 - smoothstep(0.863, 0.907, y)));
    pzRot(uPoseQ[k + 1], (${glv(J.el)} - vec3(uPoseIn, 0.0, 0.0)) * m, arm * (1.0 - smoothstep(1.07, 1.15, y)));
    pzRot(uPoseQ[k], (${glv(J.sh)} - vec3(uPoseIn, 0.0, 0.0)) * m, arm);
  }
  if (leg > 0.0) {
    pzRot(uPoseQ[k + 5], ${glv(J.an)} * m, leg * (1.0 - smoothstep(0.065, 0.115, y)));
    pzRot(uPoseQ[k + 4], ${glv(J.kn)} * m, leg * (1.0 - smoothstep(0.445, 0.535, y)));
    pzRot(uPoseQ[k + 3], ${glv(J.hip)} * m, leg);
  }
  pzRot(uPoseQ[0], ${glv(J.neck)}, smoothstep(1.465, 1.555, y));
  pzRot(uPoseQ[1], ${glv(J.waist)}, max(smoothstep(0.98, 1.26, y), arm));
  pzRot(uPoseQ[2], ${glv(J.root)}, 1.0);
  pzP += uPoseT;
}`;

const SIDE = [-1, 1];
// параметры позы: числа, которые плавно перетекают друг в друга.
// Сторона: R — правая (x<0), L — левая. out — «наружу» от середины тела.
export function restPose() {
  const limb = () => ({ hand: [0.27, 0.89, 0.02], pole: [0.25, 0, -1], wrist: [0, 0, 0], foot: [0.095, 0, 0], fyaw: 0.12, fpitch: 0, knee: 0 });
  return { off: [0, -0.012, 0], root: [0, 0, 0], waist: [0, 0, 0], neck: [0, 0, 0], stage: [0, 0, 0], R: limb(), L: limb() };
}
function follow(a, b, k) { // плавно подтянуть a к b
  for (const q in b) {
    if (typeof b[q] === 'number') a[q] += (b[q] - a[q]) * k;
    else follow(a[q], b[q], k);
  }
}

export function initPose(root) {
  const Q = Array.from({ length: 15 }, () => new THREE.Vector4(0, 0, 0, 1));
  const U = { uPoseOn: { value: 0 }, uPoseIn: { value: 0 }, uPoseQ: { value: Q }, uPoseT: { value: new THREE.Vector3() } };
  const seen = new WeakSet();
  let patchedRoot = false;

  // 4…5 — доля руки в точке уже посчитана при лепке (sculpt.js);
  // 1 — меш целиком относится к руке, 2 — точно не рука, 3 — таз и туловище, 0 — решает шейдер по точке
  function limbOf(o) {
    const g = o.geometry;
    if (!g || g.attributes.aLimb || !o.isMesh) return;
    o.updateWorldMatrix(true, false);
    const b = new THREE.Box3().setFromBufferAttribute(g.attributes.position).applyMatrix4(o.matrixWorld);
    const hi = Math.max(Math.abs(b.min.x), Math.abs(b.max.x)), lo = b.min.x * b.max.x < 0 ? 0 : Math.min(Math.abs(b.min.x), Math.abs(b.max.x));
    const v = hi < 0.2 ? (b.min.y > 0.7 ? 3 : 2) : lo > 0.08 && (lo + hi) / 2 > 0.16 ? 1 : 0;
    // именно числа с плавающей точкой: с байтами видеокарта пересобирает шейдер прямо на первом кадре
    if (v) g.setAttribute('aLimb', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(v), 1));
  }
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  depth.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>' + HEAD).replace('#include <project_vertex>', `#include <project_vertex>
if (uPoseOn > 0.5) { pzRun((modelMatrix * vec4(transformed, 1.0)).xyz, vec3(0.0, 1.0, 0.0)); mvPosition = viewMatrix * vec4(pzP, 1.0); gl_Position = projectionMatrix * mvPosition; }`);
  };
  function patch(obj) {
    obj.traverse((o) => {
      if (!o.material) return;
      limbOf(o);
      o.frustumCulled = false;
      if (o.isMesh) o.customDepthMaterial = depth; // тень повторяет позу
      if (seen.has(o.material)) return;
      const m = o.material, prev = m.onBeforeCompile, key = m.customProgramCacheKey();
      seen.add(m);
      m.onBeforeCompile = function (sh, r) {
        prev.call(this, sh, r);
        Object.assign(sh.uniforms, U);
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', '#include <common>' + HEAD)
          .replace('#include <defaultnormal_vertex>', `#include <defaultnormal_vertex>
if (uPoseOn > 0.5) {
  pzRun((modelMatrix * vec4(position, 1.0)).xyz, inverseTransformDirection(transformedNormal, viewMatrix));
  transformedNormal = (viewMatrix * vec4(pzN, 0.0)).xyz;
}`)
          .replace('#include <project_vertex>', `#include <project_vertex>
if (uPoseOn > 0.5) {
  if (!pzDone) pzRun((modelMatrix * vec4(transformed, 1.0)).xyz, vec3(0.0, 1.0, 0.0));
  mvPosition = viewMatrix * vec4(pzP, 1.0);
  gl_Position = projectionMatrix * mvPosition;
}`);
      };
      m.customProgramCacheKey = () => key + '|pose';
      m.needsUpdate = true;
    });
  }

  // ---------------- кинематика ----------------
  const q = () => new THREE.Quaternion(), E = new THREE.Euler();
  const eul = (a, order = 'YXZ') => q().setFromEuler(E.set(a[1], a[0], a[2], order)); // [поворот, наклон вперёд, вбок]
  const basis = (dir, axis) => {
    const x = axis.clone().addScaledVector(dir, -axis.dot(dir)).normalize();
    return new THREE.Matrix4().makeBasis(x, dir, new THREE.Vector3().crossVectors(x, dir));
  };
  const arm = (s) => { const q = [J.sh, J.el, J.wr].map((a) => v3([a[0] - U.uPoseIn.value, a[1], a[2]], s)); return chain(...q, new THREE.Vector3(-1, 0, 0)); };
  const ease = SIDE.map((s) => ({
    arm: arm(s),
    leg: chain(v3(J.hip, s), v3(J.kn, s), v3(J.an, s), new THREE.Vector3(1, 0, 0)),
  }));
  function chain(a, b, c, axis) {
    const u = b.clone().sub(a), l = c.clone().sub(b), l1 = u.length(), l2 = l.length();
    u.normalize(); l.normalize();
    return { a, u, l, l1, l2, inv: basis(u, axis).invert() };
  }
  // конец цепочки — в точку target, локоть/колено — в сторону pole
  function solve(c, target, pole) {
    const d = target.clone().sub(c.a), max = (c.l1 + c.l2) * 0.9985;
    const len = Math.min(max, Math.max(0.12, d.length()));
    d.normalize();
    const ax = new THREE.Vector3().crossVectors(pole, d);
    if (ax.lengthSq() < 1e-6) ax.set(1, 0, 0); ax.normalize();
    const out = new THREE.Vector3().crossVectors(d, ax).normalize();
    const cos = (c.l1 * c.l1 + len * len - c.l2 * c.l2) / (2 * c.l1 * len), ang = Math.acos(Math.max(-1, Math.min(1, cos)));
    if (out.dot(pole) < 0) out.negate();
    const up = d.clone().multiplyScalar(Math.cos(ang)).addScaledVector(out, Math.sin(ang));
    const low = d.clone().multiplyScalar(len).addScaledVector(up, -c.l1).normalize();
    const q1 = q().setFromRotationMatrix(basis(up, ax).multiply(c.inv));
    const q2 = q().setFromUnitVectors(c.l, low.applyQuaternion(q1.clone().invert()));
    return [q1, q2];
  }
  const set = (i, a) => { const s = a.w < 0 ? -1 : 1; Q[i].set(a.x * s, a.y * s, a.z * s, a.w * s); };

  const cur = restPose();
  const piv = v3(J.root), TOE = 0.14, SOLE = J.an[1];
  function apply() {
    const P = cur;
    const stage = q().setFromAxisAngle(new THREE.Vector3(0, 1, 0), P.stage[2]);
    const pel = eul(P.root), ipel = pel.clone().invert();
    set(0, eul(P.neck)); set(1, eul(P.waist)); set(2, stage.clone().multiply(pel));
    U.uPoseT.value.set(...P.off).add(piv).applyQuaternion(stage).sub(piv).add(new THREE.Vector3(P.stage[0], 0, P.stage[1]));
    SIDE.forEach((s, i) => {
      const S = i ? P.L : P.R, c = ease[i], k = 3 + i * 6;
      const [a1, a2] = solve(c.arm, new THREE.Vector3(S.hand[0] * s, S.hand[1], S.hand[2]), new THREE.Vector3(S.pole[0] * s, S.pole[1], S.pole[2]).normalize());
      set(k, a1); set(k + 1, a2); set(k + 2, eul([S.wrist[1] * s, S.wrist[0], S.wrist[2] * s]));
      // стопа: носок или пятка остаются на полу, когда стопа наклонена
      const yaw = S.fyaw * s, p = S.fpitch, cz = p > 0 ? -TOE : 0.06;
      const y = SOLE * Math.cos(p) - cz * Math.sin(p), z = SOLE * Math.sin(p) + cz * Math.cos(p) - cz;
      const t = new THREE.Vector3(S.foot[0] * s + Math.sin(yaw) * z, S.foot[1] + y, J.an[2] + S.foot[2] + Math.cos(yaw) * z);
      t.sub(piv).sub(new THREE.Vector3(...P.off)).applyQuaternion(ipel).add(piv);
      const ky = yaw + S.knee * s;
      const [l1, l2] = solve(c.leg, t, new THREE.Vector3(Math.sin(ky), 0.12, Math.cos(ky)).applyQuaternion(ipel).normalize());
      const foot = eul([yaw, p, 0]);
      set(k + 3, l1); set(k + 4, l2); set(k + 5, l1.clone().multiply(l2).invert().multiply(ipel).multiply(foot));
    });
  }

  // то же, что в шейдере, но для одной точки (подписи органов)
  const tq = q(), ID = q(), tp = new THREE.Vector3();
  const st = THREE.MathUtils.smoothstep;
  function rot(p, i, c, s, w) {
    if (w <= 0) return;
    tq.set(Q[i].x * w, Q[i].y * w, Q[i].z * w, 1 - w + Q[i].w * w).normalize();
    tp.set((c[0] - (c[0] > 0.15 ? U.uPoseIn.value : 0)) * s, c[1], c[2]); p.sub(tp).applyQuaternion(tq).add(tp);
  }
  function point(p) {
    if (!U.uPoseOn.value) return p;
    const s = p.x < 0 ? -1 : 1, x = Math.abs(p.x), y = p.y, k = s < 0 ? 3 : 9;
    if (x > 0.2 && y < 1.4) { rot(p, k + 2, J.wr, s, 1 - st(y, 0.863, 0.907)); rot(p, k + 1, J.el, s, 1 - st(y, 1.07, 1.15)); rot(p, k, J.sh, s, 1); rot(p, 1, J.waist, 1, 1); }
    else {
      if (x > 0.03) { rot(p, k + 5, J.an, s, 1 - st(y, 0.065, 0.115)); rot(p, k + 4, J.kn, s, 1 - st(y, 0.445, 0.535)); rot(p, k + 3, J.hip, s, 1 - st(y, 0.8, 0.94)); }
      rot(p, 0, J.neck, 1, st(y, 1.465, 1.555)); rot(p, 1, J.waist, 1, st(y, 0.98, 1.26));
    }
    rot(p, 2, J.root, 1, 1);
    return p.add(U.uPoseT.value);
  }

  return {
    get on() { return U.uPoseOn.value > 0; },
    patch, point,
    // женская модель: плечи уже, суставы рук ближе к телу
    setFem(on) { U.uPoseIn.value = on ? ARM_IN : 0; SIDE.forEach((s, i) => (ease[i].arm = arm(s))); },
    start() {
      if (!patchedRoot) { patch(root); patchedRoot = true; }
      if (!U.uPoseOn.value) follow(cur, restPose(), 1);
      U.uPoseOn.value = 1; apply();
    },
    stop() { U.uPoseOn.value = 0; },
    // k — доля пути к новой позе за кадр
    to(P, k) { follow(cur, P, k); apply(); },
    // после смены танца не раскручиваться через много оборотов
    unwind(yaw) { const T = Math.PI * 2; cur.stage[2] -= Math.round((cur.stage[2] - yaw) / T) * T; },
  };
}
