// =============================================================
//  sound.js — звуки животных и игры. Всё рождается в браузере,
//  без файлов. Выключатель — в настройках («Звуки»).
// =============================================================
import { settings } from './perf.js';

let ac = null, out = null;
export function audio() { // false — звук выключен или браузер его не умеет
  if (settings.sound === false) return null;
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
  if (!ac) { ac = new AC(); out = ac.createDynamicsCompressor(); out.connect(ac.destination); }
  if (ac.state === 'suspended') ac.resume().catch(() => {});
  return ac;
}
const hiss = (sec) => { const n = ac.createBufferSource(), b = ac.createBuffer(1, ac.sampleRate * sec, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; n.buffer = b; return n; };
const filt = (type, f, q = 1) => { const x = ac.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; return x; };
const env = (t, pts) => { const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); for (const [dt, v] of pts) g.gain.exponentialRampToValueAtTime(v, t + dt); return g; };

// «Цык»: короткое свистящее «ц» и сразу сухой щелчок зубами «к»
function tskAt(t, k) {
  const n = hiss(0.09), hp = filt('bandpass', 6200, 1.1), g = env(t, [[0.004, 0.085], [0.032, 0.012], [0.05, 0.0001]]);
  n.connect(hp).connect(g).connect(out); n.start(t);
  const c = t + 0.036, m = hiss(0.05), bp = filt('bandpass', 2350 * k, 5), h = env(c, [[0.0015, 0.75], [0.02, 0.0001]]);
  m.connect(bp).connect(h).connect(out); m.start(c);
  const o = ac.createOscillator(), q = env(c, [[0.0015, 0.12], [0.028, 0.0001]]);
  o.type = 'triangle'; o.frequency.setValueAtTime(1500 * k, c); o.frequency.exponentialRampToValueAtTime(820 * k, c + 0.028); o.connect(q).connect(out); o.start(c); o.stop(c + 0.04);
}
let tskEnd = 0;
// n щелчков с шагом gap секунд; новая серия не начинается, пока не кончилась прошлая и небольшая пауза
export function tsk(n = 2, gap = 0.17) {
  if (!audio()) return false;
  const t = ac.currentTime + 0.03;
  if (t < tskEnd) return false;
  for (let i = 0; i < n; i++) tskAt(t + i * gap, 1 + (i % 2) * 0.07 + Math.random() * 0.03);
  tskEnd = t + n * gap + 0.25;
  return true;
}
// «Гав-гав»: хриплый тон быстро взлетает и падает, пасть открывается и закрывается
export function bark(n = 2) {
  if (!audio()) return;
  for (let i = 0; i < n; i++) {
    const t = ac.currentTime + 0.04 + i * 0.34, o = ac.createOscillator(), a = filt('bandpass', 560, 1.6), b = filt('bandpass', 1250, 3), k = 1 - i * 0.08;
    o.type = 'sawtooth'; o.frequency.setValueAtTime(170 * k, t); o.frequency.exponentialRampToValueAtTime(400 * k, t + 0.045); o.frequency.exponentialRampToValueAtTime(140 * k, t + 0.2);
    a.frequency.setValueAtTime(420, t); a.frequency.linearRampToValueAtTime(820, t + 0.06); a.frequency.linearRampToValueAtTime(380, t + 0.2);
    const g = env(t, [[0.025, 0.46], [0.23, 0.0001]]), z = hiss(0.25), ng = ac.createGain(); ng.gain.value = 0.35; z.connect(ng);
    for (const x of [a, b]) { o.connect(x); ng.connect(x); x.connect(g); } g.connect(out);
    o.start(t); o.stop(t + 0.26); z.start(t);
  }
}
// довольная собака часто дышит
export function pant() {
  if (!audio()) return;
  const t = ac.currentTime + 0.05, n = hiss(4), f = filt('bandpass', 1100, 0.9), g = ac.createGain(); g.gain.setValueAtTime(0.0001, t);
  for (let i = 0; i < 18; i++) { const a = t + i * 0.21; g.gain.linearRampToValueAtTime(i % 2 ? 0.09 : 0.16, a + 0.06); g.gain.linearRampToValueAtTime(0.004, a + 0.19); }
  n.connect(f).connect(g).connect(out); n.start(t);
}
// мурчание: 25 мягких толчков в секунду, на вдохе и на выдохе
export function purr() {
  if (!audio()) return;
  const t = ac.currentTime + 0.05, n = ac.createBufferSource(), b = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), d = b.getChannelData(0); let l = 0;
  for (let i = 0; i < d.length; i++) { l += 0.06 * (Math.random() * 2 - 1 - l); const p = (i / ac.sampleRate * 25) % 1; d[i] = l * 5 * Math.exp(-p * 5); }
  n.buffer = b; n.loop = true;
  const f = filt('lowpass', 420, 0.7), g = ac.createGain(); g.gain.setValueAtTime(0.0001, t);
  for (let i = 0; i < 3; i++) { const a = t + i * 1.35; g.gain.linearRampToValueAtTime(0.52, a + 0.35); g.gain.linearRampToValueAtTime(0.12, a + 0.72); g.gain.linearRampToValueAtTime(0.38, a + 1); g.gain.linearRampToValueAtTime(0.06, a + 1.33); }
  g.gain.linearRampToValueAtTime(0.0001, t + 4.3); n.connect(f).connect(g).connect(out); n.start(t); n.stop(t + 4.4);
}
// «Мяу»: голос проходит «м — я — у», рот открывается и закрывается
export function meow(k = 1) {
  if (!audio()) return;
  const t = ac.currentTime + 0.04, L = 0.72, o = ac.createOscillator(), a = filt('bandpass', 900, 2.2), b = filt('bandpass', 2500, 5), g = env(t, [[0.09, 0.42], [0.42, 0.36], [L, 0.0001]]), v = ac.createOscillator(), vg = ac.createGain();
  o.type = 'sawtooth'; o.frequency.setValueAtTime(430 * k, t); o.frequency.linearRampToValueAtTime(690 * k, t + 0.2); o.frequency.linearRampToValueAtTime(600 * k, t + 0.42); o.frequency.linearRampToValueAtTime(400 * k, t + L);
  v.frequency.value = 6.5; vg.gain.value = 11; v.connect(vg).connect(o.frequency);
  a.frequency.setValueAtTime(620, t); a.frequency.linearRampToValueAtTime(1750, t + 0.22); a.frequency.linearRampToValueAtTime(700, t + L);
  b.frequency.setValueAtTime(1700, t); b.frequency.linearRampToValueAtTime(3000, t + 0.2); b.frequency.linearRampToValueAtTime(1900, t + L);
  const bg = ac.createGain(); bg.gain.value = 0.45;
  o.connect(a).connect(g); o.connect(b).connect(bg).connect(g); g.connect(out);
  for (const x of [o, v]) { x.start(t); x.stop(t + L + 0.05); }
}
// «Ап-чхи!»: вдох, пауза и короткий выдох с шипением
export function sneeze() {
  if (!audio()) return;
  const t = ac.currentTime + 0.02, n = hiss(0.5), f = filt('bandpass', 2600, 0.8), g = env(t, [[0.02, 0.5], [0.09, 0.2], [0.34, 0.0001]]); f.frequency.setValueAtTime(3800, t); f.frequency.exponentialRampToValueAtTime(900, t + 0.3); n.connect(f).connect(g).connect(out); n.start(t);
  const o = ac.createOscillator(), h = env(t, [[0.02, 0.22], [0.16, 0.0001]]); o.type = 'triangle'; o.frequency.setValueAtTime(620, t); o.frequency.exponentialRampToValueAtTime(240, t + 0.15); o.connect(h).connect(out); o.start(t); o.stop(t + 0.2);
}
// аплодисменты: много коротких хлопков, сначала густо, потом реже
export function cheer() {
  if (!audio()) return;
  const t = ac.currentTime + 0.05, L = 2.8, n = ac.createBufferSource(), b = ac.createBuffer(1, ac.sampleRate * L, ac.sampleRate), d = b.getChannelData(0), sr = ac.sampleRate;
  for (let i = 0; i < 300; i++) { const at = Math.random() ** 1.5 * (L - 0.05), s = Math.floor(at * sr), v = (0.25 + Math.random() * 0.5) * Math.min(1, at * 5 + 0.3) * (1 - at / L); for (let k = 0; k < sr * 0.014; k++) d[s + k] += (Math.random() * 2 - 1) * v * Math.exp(-k / (sr * 0.003)); }
  n.buffer = b; const f = filt('bandpass', 1500, 0.6), g = ac.createGain(); g.gain.value = 0.5; n.connect(f).connect(g).connect(out); n.start(t);
}
// короткие сигналы: нашёл, конец следа, льдинка, лакомство
const TONES = { found: [[76, 0], [81, 0.1], [84, 0.2]], done: [[72, 0], [76, 0.12], [79, 0.24], [84, 0.38]], ice: [[91, 0], [98, 0.09], [103, 0.2]], treat: [[67, 0], [71, 0.08]], find: [[79, 0], [86, 0.11]] };
export function chime(kind) {
  if (!audio()) return;
  for (const [m, dt] of TONES[kind] || []) for (const [k, v] of [[1, 0.16], [2.76, 0.035]]) {
    const t = ac.currentTime + 0.03 + dt, o = ac.createOscillator(), g = env(t, [[0.008, v], [0.55 / Math.sqrt(k), 0.0001]]);
    o.frequency.value = 440 * 2 ** ((m - 69) / 12) * k; o.connect(g).connect(out); o.start(t); o.stop(t + 0.6);
  }
}
// «Тук‑тук»: два низких мягких удара сердца
export function thump() {
  if (!audio()) return;
  for (const [dt, f, v] of [[0, 62, 0.5], [0.19, 78, 0.3]]) {
    const t = ac.currentTime + 0.02 + dt, o = ac.createOscillator(), g = env(t, [[0.012, v], [0.16, 0.0001]]);
    o.frequency.setValueAtTime(f * 1.5, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.06); o.connect(g).connect(out); o.start(t); o.stop(t + 0.18);
  }
}
