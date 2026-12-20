// =============================================================
//  moves.js — движения 12 танцев. Каждая функция получает время t
//  в долях музыки и заполняет позу P (см. pose.js): где таз, стопы
//  и кисти, куда повёрнуты грудь и голова.
// =============================================================
import { restPose } from './pose.js';

const PI = Math.PI, sin = Math.sin, cos = Math.cos, abs = Math.abs;
const mod = (a, n) => ((a % n) + n) % n;
const ss = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
const mix = (a, b, k) => (Array.isArray(a) ? a.map((x, i) => x + (b[i] - x) * k) : a + (b - a) * k);
// по списку поз: каждую долю — следующая, e — какую часть доли длится переход
const keys = (t, list, e = 0.5) => { const i = Math.floor(t), n = list.length; return mix(list[mod(i - 1, n)], list[mod(i, n)], ss((t - i) / e)); };
const hop = (t) => abs(sin(PI * t));      // пружина на каждую долю
const sw = (t) => sin(PI * t);            // влево-вправо за две доли
const arm = (S, hand, pole, wrist) => { S.hand = hand; if (pole) S.pole = pole; if (wrist) S.wrist = wrist; };
const foot = (S, out, z, lift = 0, yaw = 0.15, pitch = 0) => { S.foot = [out, lift, z]; S.fyaw = yaw; S.fpitch = pitch; };

const M = {
  disco(t, P) {
    const flip = mod(Math.floor(t / 8), 2), A = flip ? P.L : P.R, B = flip ? P.R : P.L, d = flip ? 1 : -1;
    const up = keys(t, [1, 0], 0.55), s = sw(t);
    arm(A, mix([-0.1, 1.0, 0.2], [0.46, 1.8, 0.12], up), mix([1, -0.2, 0.2], [0.7, -0.6, -0.4], up));
    arm(B, [0.19, 1.03, 0.05], [1, 0, -0.45], [0.5, 0, 0]);
    P.off = [0.035 * s, -0.07 - 0.02 * hop(t), 0]; P.root = [0, 0, -0.07 * s];
    P.waist = [-d * 0.3 * (up - 0.5), 0.02, 0.1 * s + d * 0.08 * up]; P.neck = [d * 0.45 * up, -0.2 * up, 0];
    foot(P.R, 0.2, 0, 0, 0.35, s > 0 ? 0.35 * s : 0); foot(P.L, 0.2, 0, 0, 0.35, s < 0 ? -0.35 * s : 0);
  },
  hiphop(t, P) {
    const b = hop(t), s = sw(t / 2), w = mod(t, 16) >= 8;
    P.off = [0.07 * s, -0.17 + 0.09 * b, 0]; P.root = [0.25 * s, 0.12, 0]; P.waist = [-0.3 * s, 0.1 - 0.12 * b, 0.08 * s]; P.neck = [0, 0.22 * (1 - b) - 0.05, 0.08 * s];
    for (const [S, k] of [[P.R, 0], [P.L, 1]]) {
      const push = keys(t + k, [1, 0], 0.4);
      if (w) arm(S, mix([0.1, 1.2, 0.2], [0.4, 1.5, 0.28], push), [1, -0.5, 0], [0.2, 0, 0]);   // руки вверх по очереди
      else arm(S, mix([0.2, 1.0, 0.14], [0.06, 1.3, 0.42], push), [1, -0.4, -0.2], [0.2, 0, 0]); // толчки вперёд
      const step = keys(t / 2 + k, [1, 0], 0.5);
      foot(S, 0.16 + 0.1 * step, 0.02, 0.07 * sin(PI * mod(t / 2 + k, 1)) * (mod(t / 2 + k, 2) < 1 ? 1 : 0), 0.4, 0);
    }
  },
  moonwalk(t, P) {
    const u = t / 2; P.stage = [0, 0, 1.15];
    for (const [S, k] of [[P.R, 0], [P.L, 1]]) {
      const c = mod(u + k, 2), q = ss(c % 1);
      if (c < 1) foot(S, 0.085, 0.17 - 0.36 * q, 0, 0.05, 0);              // плоская стопа скользит назад
      else foot(S, 0.085, -0.19 + 0.36 * q, 0, 0.05, 0.75 * sin(PI * Math.min(1, (c - 1) * 1.15 + 0.12))); // другая стоит на носке
    }
    P.off = [0, -0.09, 0.02]; P.root = [0, 0.1, 0]; P.waist = [0.1 * sin(PI * u), 0.04, 0]; P.neck = [0, 0.14, 0];
    const h = mod(t, 16) - 8, hat = ss(h) * (1 - ss(h - 7));
    arm(P.R, mix([0.2, 0.95, 0.06 - 0.16 * sin(PI * u)], [0.05, 1.69, 0.16], hat), mix([0.3, 0, -1], [1, -0.2, 0.1], hat), [0.6 * hat, 0, 0]);
    arm(P.L, [0.24, 0.95, 0.06 + 0.16 * sin(PI * u)], [0.3, 0, -1]);
  },
  robot(t, P) {
    const e = 0.16, lo = [0.2, 1.12, 0.22], up = [0.4, 1.42, 0.18], dn = [0.42, 1.0, 0.05], fw = [0.17, 1.32, 0.44], hi = [0.36, 1.66, 0.1];
    arm(P.R, keys(t, [lo, lo, fw, fw, up, dn, up, lo], e), keys(t, [[0.4, 0, -1], [0.4, 0, -1], [0.3, -1, 0], [0.3, -1, 0], [1, 0.2, -0.3], [1, 0.4, -0.2], [1, 0.2, -0.3], [0.4, 0, -1]], e));
    arm(P.L, keys(t, [lo, fw, fw, lo, dn, hi, dn, lo], e), keys(t, [[0.4, 0, -1], [0.3, -1, 0], [0.3, -1, 0], [0.4, 0, -1], [1, 0.4, -0.2], [1, -0.2, -0.2], [1, 0.4, -0.2], [0.4, 0, -1]], e));
    P.waist = [keys(t, [0, 0.45, 0.45, 0, -0.45, -0.45, 0, 0], e), keys(t, [0, 0, 0.12, 0, 0, 0, 0.3, 0], e), keys(t, [0, 0, 0, 0.14, 0, -0.14, 0, 0], e)];
    P.neck = [keys(t + 0.5, [0.6, 0, -0.6, -0.6, 0, 0.6, 0, 0], e), 0, keys(t, [0, 0.15, 0, 0, -0.15, 0, 0, 0], e)];
    P.off = [0, keys(t, [-0.03, -0.03, -0.09, -0.03], e), 0];
    const st = mod(t, 4) < 2 ? P.R : P.L;
    foot(P.R, 0.12, 0); foot(P.L, 0.12, 0); st.foot = [0.12, 0.1 * sin(PI * mod(t / 2, 1)) ** 2, 0.04];
  },
  twist(t, P) {
    const s = sin(PI * t), low = 0.5 - 0.5 * cos(PI * t / 8);
    P.off = [0.05 * sin(PI * t / 4), -0.08 - 0.17 * low, 0]; P.root = [0.55 * s, 0.06 + 0.12 * low, 0]; P.waist = [-0.85 * s, 0.06, 0]; P.neck = [0.3 * s, 0, 0.06 * s];
    arm(P.R, [0.27, 1.12, 0.22 + 0.16 * s], [0.6, -0.2, -1], [0.1, 0, 0]); arm(P.L, [0.27, 1.12, 0.22 - 0.16 * s], [0.6, -0.2, -1], [0.1, 0, 0]);
    // обе стопы крутятся на носках в одну сторону
    foot(P.R, 0.13, 0.03, 0, 0.1 - 0.6 * s, 0.3); foot(P.L, 0.13, -0.02, 0, 0.1 + 0.6 * s, 0.3);
    P.R.knee = 0.15; P.L.knee = 0.15;
  },
  macarena(t, P) {
    const dn = [0.26, 0.9, 0.04], fr = [0.19, 1.38, 0.47], sho = [-0.13, 1.38, 0.17], head = [0.1, 1.62, -0.13], hip = [-0.1, 1.0, 0.17], back = [0.13, 0.96, -0.17];
    const P0 = [0.5, -0.3, -1], PF = [0.4, -1, 0], PS = [0.8, -0.6, 0.5], PH = [1, 0.2, 0.1], PB = [1, 0, -0.7];
    const seq = [fr, fr, fr, fr, sho, sho, head, head, hip, hip, back, back, back, back, back, dn], pol = [PF, PF, PF, PF, PS, PS, PH, PH, [1, -0.2, 0.2], [1, -0.2, 0.2], PB, PB, PB, PB, PB, P0];
    const tw = [0, 0, 3, 3, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    const lag = (a) => a.map((_, i) => a[mod(i % 2 ? i : i - 1, 16)]); // левая рука повторяет на долю позже
    arm(P.R, keys(t, seq, 0.45), keys(t, pol, 0.45), [0, keys(t, tw, 0.45), 0]); arm(P.L, keys(t, lag(seq), 0.45), keys(t, lag(pol), 0.45), [0, keys(t, lag(tw), 0.45), 0]);
    const c = mod(t, 16), wig = c >= 12 && c < 15 ? 1 : 0.35, s = sw(t);
    const jump = c >= 15 ? sin(PI * (c - 15)) : 0;
    P.off = [0.05 * s * wig, -0.06 - 0.02 * hop(t) + 0.12 * jump, 0]; P.root = [0.25 * s * wig, 0, -0.16 * s * wig]; P.waist = [-0.2 * s * wig, 0, 0.16 * s * wig]; P.neck = [0, 0.05 * hop(t), 0];
    P.stage = [0, 0, PI / 2 * (Math.floor(t / 16) + ss(c - 15))];
    foot(P.R, 0.13, 0, 0.1 * jump, 0.15, 0.4 * jump); foot(P.L, 0.13, 0, 0.1 * jump, 0.15, 0.4 * jump);
  },
  floss(t, P) {
    const x = keys(t, [1, -1], 0.75), f = keys(t / 2 - 0.25, [1, -1], 0.5);
    arm(P.R, [0.1 - 0.36 * x, 0.97, 0.2 * f + 0.02], [0.2, -0.2, -1]); arm(P.L, [0.1 + 0.36 * x, 0.97, -0.2 * f + 0.02], [0.2, -0.2, -1]);
    P.off = [-0.1 * x, -0.07, 0]; P.root = [0, 0.04, 0.2 * x]; P.waist = [0, 0.05, -0.28 * x]; P.neck = [0, 0, 0.1 * x];
    foot(P.R, 0.16, 0); foot(P.L, 0.16, 0);
  },
  salsa(t, P) {
    const c = mod(t, 8), step = (o) => { const q = mod(c - o, 8); return ss(q / 0.6) * (1 - ss((q - 1.4) / 0.6)) * (q < 2.2 ? 1 : 0); };
    const fw = step(0), bk = step(4), s = sin(PI * t);
    foot(P.L, 0.1, 0.22 * fw, 0.03 * sin(PI * Math.min(1, mod(c, 8) / 0.6)) * (c < 0.6 ? 1 : 0), 0.2, 0.25 * hop(t / 2)); foot(P.R, 0.1, -0.22 * bk, 0, 0.2, 0.45 * bk);
    P.off = [0.055 * s, -0.07, 0.1 * fw - 0.1 * bk]; P.root = [0.3 * s, 0, -0.17 * s]; P.waist = [-0.5 * s, -0.02, 0.2 * s]; P.neck = [0.25 * s, -0.08, 0];
    const open = ss((mod(t, 16) - 8) * 2) * (1 - ss((mod(t, 16) - 15) * 1));
    arm(P.R, mix([0.27, 1.14, 0.2 + 0.09 * s], [0.5, 1.5 + 0.06 * s, 0.12], open), [0.9, -0.5, -0.6], [0, 0, 0.2 * s]);
    arm(P.L, mix([0.27, 1.14, 0.2 - 0.09 * s], [0.08, 1.2, 0.26], open), [0.9, -0.4, -0.5], [0, 0, -0.2 * s]);
    P.stage = [0, 0, 2 * PI * (Math.floor(t / 32) + ss((mod(t, 32) - 28) / 3.5))];
  },
  waltz(t, P) { // счёт на три: вниз — вверх — вверх
    const c = mod(t, 3), rise = sin(PI * Math.min(1, Math.max(0, (c - 0.4) / 2.6))) ** 2, a = t * 2 * PI / 12, side = mod(Math.floor(t / 3), 2) ? 1 : -1;
    P.stage = [0.3 * sin(a), 0.3 * cos(a) - 0.1, a + PI / 2];
    P.off = [0, -0.075 + 0.11 * rise, 0]; P.root = [0, 0.02, -0.04 * side * sin(PI * c / 3)]; P.waist = [0.12 * side, -0.05, 0.1 * side * sin(PI * c / 3)]; P.neck = [0.35, -0.12, 0.1];
    const A = side > 0 ? P.L : P.R, B = side > 0 ? P.R : P.L, q = ss(c / 0.9), g = ss((c - 1) / 0.9);
    foot(A, 0.09 + 0.08 * sin(PI * g), -0.17 + 0.32 * q - 0.15 * g, 0.05 * sin(PI * Math.min(1, c / 0.9)), 0.1, 0.7 * rise);
    foot(B, 0.09 + 0.1 * sin(PI * g), 0.15 * (1 - q) - 0.15 * g * 1.1, 0, 0.1, 0.7 * rise);
    arm(P.L, [0.56, 1.46, 0.2], [0.5, -0.8, -0.4]); arm(P.R, [0.14, 1.28, 0.36], [1, 0.1, -0.1], [0.2, 0, 0]);
  },
  ballet(t, P) {
    const full = 6 * PI * Math.floor(t / 32); // полные обороты не раскручиваем назад
    P.stage = [0, 0, full];
    const c = mod(t, 32), low = [0.1, 0.98, 0.24], first = [0.1, 1.25, 0.38], fifth = [0.09, 1.84, 0.1], second = [0.6, 1.42, 0.16];
    const POL = [1, 0.05, -0.2], PU = [1, 0.2, -0.1];
    let hR, hL, pR = POL, pL = POL;
    foot(P.R, 0.07, 0, 0, 0.95); foot(P.L, 0.07, 0, 0, 0.95); P.R.knee = P.L.knee = 0.15;
    if (c < 16) { // плие и подъём на носки
      const d = sin(PI * mod(c, 4) / 4) ** 2, plie = mod(c, 8) < 4, i = c / 4;
      hR = keys(i, [first, fifth, second, low], 1); hL = hR;
      if (plie) P.off = [0, -0.02 - 0.2 * d, 0]; else { P.off = [0, -0.02 + 0.11 * d, 0]; P.R.fpitch = P.L.fpitch = 0.9 * d; }
      P.neck = [0.25 * sin(PI * c / 8), -0.06, 0];
    } else if (c < 24) { // пируэт: одна нога у колена другой
      const k = ss((c - 16) / 1) * (1 - ss((c - 22.6) / 1.2)), turn = ss((c - 17) / 5.2);
      P.stage = [0, 0, full + 6 * PI * turn]; P.off = [0.045 * k, -0.06 * (1 - k) + 0.085 * k, 0];
      P.L.fpitch = 0.95 * k; P.L.foot = [0.07 - 0.02 * k, 0, 0];
      P.R.foot = [0.07 - 0.02 * k, 0.36 * k, 0.05 * k]; P.R.fpitch = 1.1 * k; P.R.knee = 0.35 * k + 0.15;
      hR = mix(low, first, k); hL = hR; P.neck = [0.5 * sin(2 * PI * 3 * turn) * k, -0.05, 0];
    } else { // арабеск
      const k = ss((c - 24) / 2) * (1 - ss((c - 30) / 2));
      P.stage = [0, 0, full + 6 * PI + 1.25 * k]; P.off = [0, -0.012, 0]; P.root = [0, 0.6 * k, 0]; P.waist = [0, -0.35 * k, 0]; P.neck = [0, -0.3 * k, 0];
      P.L.fyaw = 0.95 - 0.6 * k; P.L.knee = 0.15 * (1 - k); P.R.foot = [0.07, 0.7 * k, -0.62 * k]; P.R.fyaw = 0.95 - 0.8 * k; P.R.fpitch = 1.9 * k; P.R.knee = 0.15 * (1 - k);
      hR = mix(low, [0.69, 1.4, -0.12], k); hL = mix(low, [0.14, 1.62, 0.46], k); pL = mix(POL, [0.8, -0.6, 0], k);
    }
    arm(P.R, hR, pR === POL && hR[1] > 1.6 ? PU : pR, [0.15, 0, 0]); arm(P.L, hL, pL === POL && hL[1] > 1.6 ? PU : pL, [0.15, 0, 0]);
  },
  lezginka(t, P) {
    const k = keys(t / 8, [1, 0], 0.12), a = t * PI / 8; // каждые 8 долей руки меняются
    const out = [0.68, 1.45, 0.06], chest = [0.0, 1.36, 0.23], pole = [1, 0.25, -0.1];
    arm(P.R, mix(chest, out, k), pole, [0.35 * (1 - k), 0, 0]); arm(P.L, mix(out, chest, k), pole, [0.35 * k, 0, 0]);
    P.stage = [0.34 * sin(a), 0.34 * cos(a) - 0.15, a + PI / 2];
    P.off = [0, 0.035 + 0.02 * hop(2 * t), 0]; P.root = [0, 0.03, 0]; P.waist = [0.3 * (k - 0.5), -0.08, 0]; P.neck = [-0.7 * (k - 0.5), -0.1, 0];
    for (const [S, p] of [[P.R, 0], [P.L, 1]]) { // мелкие быстрые шаги на носках
      const q = mod(2 * t + p, 2), lift = q < 1 ? sin(PI * q) : 0, z = q < 1 ? -0.1 + 0.2 * ss(q) : 0.1 - 0.2 * (q - 1);
      foot(S, 0.065, z, 0.07 * lift, 0.12, 0.8 + 0.2 * lift);
    }
  },
  karajorga(t, P) {
    const s = sin(PI * t), part = mod(Math.floor(t / 8), 2), b = hop(t), r = (o) => sin(PI * t + o);
    P.off = [0.04 * sin(PI * t / 2), -0.1 + 0.035 * b, 0]; P.root = [0.1 * sin(PI * t / 2), 0.02, 0]; P.waist = [0.42 * s, 0.03, 0.1 * r(1.2)]; P.neck = [-0.3 * s + 0.2 * sin(PI * t / 4), -0.05, 0.1 * s];
    if (part) { // волна раскрытыми руками, как крылья
      arm(P.R, [0.58, 1.38 + 0.12 * r(0), 0.12], [0.6, 0.6, -0.5], [0.5 * r(-1), 0, 0.4 * r(-1)]); arm(P.L, [0.58, 1.38 - 0.12 * r(0), 0.12], [0.6, 0.6, -0.5], [-0.5 * r(-1), 0, -0.4 * r(-1)]);
    } else { // руки держат поводья, кисти играют
      arm(P.R, [0.16, 1.14 + 0.05 * r(0), 0.31 + 0.06 * r(1.6)], [1, 0.1, -0.5], [0.45 * r(0.8), 0, 0]); arm(P.L, [0.16, 1.14 - 0.05 * r(0), 0.31 - 0.06 * r(1.6)], [1, 0.1, -0.5], [-0.45 * r(0.8), 0, 0]);
    }
    const q = mod(t, 4), A = q < 2 ? P.R : P.L, B = q < 2 ? P.L : P.R, h = sin(PI * (q % 2) / 2) ** 2;
    foot(A, 0.12 + 0.06 * h, 0.16 * h, 0.02 * sin(PI * (q % 2)) ** 2, 0.3, -0.4 * h); foot(B, 0.12, 0); // нога выносится на пятку
  },
};
export const MOVE_IDS = Object.keys(M);
export function movePose(id, t) { const P = restPose(); M[id](t, P); return P; }
