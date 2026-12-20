// =============================================================
//  music.js — музыка для раздела «Танцы». Записей нет: ударные, бас
//  и мелодию синтезирует браузер по нотам, придуманным для сайта.
//  Звук следует за долями танца, поэтому движения всегда в ритм.
// =============================================================
// Такт — строка из шагов по четверти доли. x — удар.
// bass и lead — ноты (MIDI) по половине доли, 0 — пауза.
const T = {
  disco: { kick: 'x...', snare: '....x...', hat: '..x.', bass: [45, 57, 45, 57, 41, 53, 43, 55], lead: [69, 0, 72, 69, 0, 76, 74, 0, 72, 0, 69, 0, 67, 69, 0, 0], wave: 'sawtooth' },
  hiphop: { kick: 'x.....x...x.....', snare: '....x...', hat: 'x.x.x.xx', bass: [33, 0, 0, 33, 0, 36, 0, 0], lead: [0, 0, 72, 0, 70, 0, 67, 0, 0, 0, 72, 0, 75, 72, 0, 0], wave: 'square' },
  moonwalk: { kick: 'x...', snare: '....x...', hat: 'x.x.', bass: [42, 37, 40, 42, 40, 37, 35, 37], lead: [0, 0, 66, 0, 0, 69, 0, 0, 0, 0, 71, 0, 69, 0, 0, 0], wave: 'triangle' },
  robot: { kick: 'x.......x.x.....', snare: '....x...', hat: 'x.', bass: [36, 36, 0, 36, 39, 0, 34, 0], lead: [60, 72, 63, 72, 67, 72, 63, 70, 58, 70, 62, 70, 65, 70, 62, 67], wave: 'square' },
  twist: { kick: 'x...', snare: '....x..x', hat: 'x..x', bass: [40, 44, 47, 49, 50, 49, 47, 44], lead: [64, 0, 68, 64, 71, 0, 68, 0, 69, 0, 71, 73, 71, 0, 68, 0], wave: 'triangle' },
  macarena: { kick: 'x...', snare: '....x.x.', hat: '..x.', bass: [44, 0, 44, 51, 42, 0, 42, 49], lead: [68, 68, 0, 68, 70, 0, 68, 0, 66, 66, 0, 66, 63, 0, 66, 0], wave: 'square' },
  floss: { kick: 'x...', snare: '....x...', hat: 'x.x.', bass: [41, 0, 41, 41, 44, 0, 39, 0], lead: [77, 0, 75, 0, 72, 75, 0, 0, 70, 0, 72, 0, 68, 0, 0, 0], wave: 'square' },
  salsa: { kick: 'x.....x.', snare: '..x...x.', hat: 'x.xx', bass: [45, 0, 0, 52, 0, 0, 57, 0], lead: [69, 0, 76, 72, 0, 69, 0, 76, 0, 74, 71, 0, 68, 0, 71, 0], wave: 'triangle' },
  waltz: { kick: 'x...........', snare: '', hat: '....x...x...', bass: [48, 0, 0, 0, 0, 0, 43, 0, 0, 0, 0, 0], lead: [67, 0, 72, 0, 76, 0, 74, 0, 71, 0, 67, 0, 69, 0, 72, 0, 77, 0, 76, 0, 72, 0, 67, 0], wave: 'sine', chord: 1 },
  ballet: { kick: '', snare: '', hat: '', bass: [45, 0, 0, 0, 52, 0, 0, 0, 41, 0, 0, 0, 48, 0, 0, 0], lead: [76, 0, 0, 72, 69, 0, 72, 0, 74, 0, 0, 71, 67, 0, 71, 0, 72, 0, 0, 69, 65, 0, 69, 0, 71, 72, 71, 69, 68, 0, 0, 0], wave: 'sine' },
  lezginka: { kick: 'x..x..', snare: '...x.x', hat: 'x.x', bass: [45, 0, 45, 44, 0, 44], lead: [69, 72, 71, 69, 68, 69, 71, 74, 72, 71, 69, 68, 69, 68, 65, 64, 65, 68, 69, 0, 69, 69, 0, 0], wave: 'sawtooth' },
  karajorga: { kick: 'x.....x.', snare: '..x...xx', hat: 'x.x.', bass: [38, 0, 45, 0, 38, 45, 0, 45], lead: [62, 69, 67, 69, 65, 67, 62, 0, 60, 62, 65, 62, 67, 65, 62, 0, 74, 72, 69, 72, 67, 69, 65, 0, 62, 65, 67, 65, 62, 60, 62, 0], wave: 'pluck' },
};
const HZ = (m) => 440 * 2 ** ((m - 69) / 12);

export function initMusic() {
  let ac = null, out, noise, next = 0, id = null, on = true;
  function open() {
    if (ac) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    const lim = ac.createDynamicsCompressor(); lim.connect(ac.destination);
    out = ac.createGain(); out.gain.value = 0; out.connect(lim);
    noise = ac.createBuffer(1, ac.sampleRate * 0.3, ac.sampleRate);
    const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  function tone(type, f, at, len, vol, o = {}) {
    const s = ac.createOscillator(), g = ac.createGain(), lp = ac.createBiquadFilter();
    s.type = type; s.frequency.setValueAtTime(f, at);
    if (o.to) s.frequency.exponentialRampToValueAtTime(o.to, at + len);
    lp.type = 'lowpass'; lp.frequency.value = o.cut || 2200;
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + (o.att || 0.006)); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    s.connect(lp).connect(g).connect(out); s.start(at); s.stop(at + len + 0.02);
  }
  function hit(at, len, vol, hp) {
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noise; f.type = 'highpass'; f.frequency.value = hp;
    g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    s.connect(f).connect(g).connect(out); s.start(at); s.stop(at + len);
  }
  const is = (p, i) => p && p[i % p.length] === 'x';
  function step(i, at, d) { // d — длина шага в секундах
    const p = T[id];
    if (is(p.kick, i)) tone('sine', 140, at, 0.18, 0.85, { to: 42 });
    if (is(p.snare, i)) hit(at, 0.13, 0.28, 1400);
    if (is(p.hat, i)) hit(at, 0.045, 0.11, 7000);
    if (i % 2) return;
    const k = i / 2, b = p.bass[k % p.bass.length], n = p.lead[k % p.lead.length];
    if (b) tone('triangle', HZ(b), at, Math.max(0.2, d * (p.chord ? 6 : 2.2)), 0.42, { cut: 700 });
    if (p.chord && (k % 6 === 2 || k % 6 === 4)) for (const q of [60, 64, 67]) tone('sine', HZ(q), at, d * 2, 0.06);
    if (!n) return;
    if (p.wave === 'pluck') { // две струны домбры
      tone('sawtooth', HZ(n), at, 0.34, 0.2, { att: 0.002, cut: 1900 }); tone('triangle', HZ(n - 5), at + 0.012, 0.26, 0.12, { att: 0.002 });
    } else tone(p.wave, HZ(n), at, p.wave === 'sine' ? d * 4 : d * 1.9, p.wave === 'sine' ? 0.2 : 0.09, { cut: 2600 });
  }
  return {
    get on() { return on; },
    toggle() { on = !on; if (!on && out) out.gain.setTargetAtTime(0, ac.currentTime, 0.03); },
    play(name, beat) { open(); id = name; next = Math.ceil(beat * 4); if (ac && ac.state === 'suspended') ac.resume().catch(() => {}); },
    stop() { id = null; if (out) out.gain.setTargetAtTime(0, ac.currentTime, 0.05); },
    // beat — текущая доля, rate — долей в секунду
    update(beat, rate) {
      if (!ac || !id || ac.state !== 'running') return;
      const now = Math.ceil(beat * 4);
      if (next < now) next = now;
      if (!on) return;
      out.gain.setTargetAtTime(0.4, ac.currentTime, 0.05);
      while (next / 4 < beat + 0.16 * rate) { step(next, ac.currentTime + Math.max(0, (next / 4 - beat) / rate), 0.25 / rate); next++; }
    },
  };
}
