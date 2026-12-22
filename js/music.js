// =============================================================
//  music.js — музыка для раздела «Танцы». Записей нет: ударные, бас
//  и мелодию синтезирует браузер по нотам, придуманным для сайта.
//  Можно включить и свою песню с устройства: темп найдёт findBeat().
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
  charleston: { kick: 'x...', snare: '..x...x.', hat: 'x.xx', bass: [48, 55, 52, 55, 45, 52, 43, 50], lead: [72, 0, 76, 79, 0, 76, 0, 72, 74, 0, 77, 0, 74, 71, 67, 0], wave: 'triangle' },
  tango: { kick: 'x.....x.x...x...', snare: '......x.', hat: '', bass: [45, 0, 0, 44, 45, 0, 52, 0, 38, 0, 0, 37, 40, 0, 52, 0], lead: [69, 0, 0, 71, 72, 0, 71, 69, 77, 0, 76, 0, 74, 0, 72, 0, 71, 0, 0, 72, 74, 0, 72, 71, 72, 71, 69, 68, 69, 0, 0, 0], wave: 'sawtooth' },
  chacha: { kick: 'x...x...', snare: '......x.x.......', hat: 'x.x.', bass: [43, 0, 50, 0, 47, 50, 43, 0], lead: [0, 74, 0, 74, 71, 0, 67, 0, 0, 72, 0, 72, 69, 71, 72, 0], wave: 'square' },
  samba: { kick: 'x..xx..x', snare: 'x.x..x.x..x.x.x.', hat: 'xxxx', bass: [40, 0, 47, 47, 45, 0, 40, 40], lead: [76, 0, 74, 71, 0, 71, 74, 0, 72, 0, 71, 69, 0, 67, 69, 71], wave: 'triangle' },
  shuffle: { kick: 'x...', snare: '....x...', hat: '..x.', bass: [0, 41, 41, 41, 0, 41, 44, 39], lead: [65, 0, 72, 0, 68, 0, 72, 75, 0, 72, 0, 68, 70, 0, 67, 0], wave: 'sawtooth' },
  breakdance: { kick: 'x..x....x.x.....', snare: '....x..x.x..x...', hat: 'x.x.', bass: [40, 0, 0, 43, 0, 40, 38, 0], lead: [0, 0, 64, 0, 67, 0, 0, 64, 0, 0, 70, 69, 67, 0, 64, 0], wave: 'square' },
  kazachok: { kick: 'x...', snare: '..x.', hat: '', bass: [45, 52, 45, 52, 40, 47, 45, 52], lead: [69, 71, 72, 71, 69, 0, 69, 0, 68, 69, 71, 69, 68, 0, 64, 0, 76, 74, 72, 74, 76, 0, 72, 0, 71, 69, 68, 71, 69, 0, 69, 0], wave: 'pluck' },
  irish: { kick: 'x...', snare: '..xx..x.', hat: 'x.xx', bass: [38, 45, 38, 45, 36, 43, 38, 45], lead: [74, 78, 81, 78, 79, 76, 78, 74, 73, 76, 79, 76, 78, 74, 76, 73, 74, 78, 81, 83, 81, 79, 78, 76, 74, 76, 73, 69, 74, 0, 74, 0], wave: 'triangle' },
  sirtaki: { kick: 'x...', snare: '..x.', hat: '', bass: [43, 50, 47, 50, 48, 52, 43, 50], lead: [67, 0, 71, 72, 74, 0, 74, 0, 76, 74, 72, 0, 71, 0, 67, 0, 69, 0, 72, 71, 69, 0, 66, 0, 67, 69, 71, 69, 67, 0, 0, 0], wave: 'pluck' },
  bollywood: { kick: 'x..x..x.x..x.x..', snare: '....x.x.', hat: 'x.xx', bass: [38, 0, 38, 45, 38, 0, 39, 0], lead: [62, 63, 66, 67, 69, 0, 67, 66, 69, 70, 69, 67, 66, 63, 62, 0], wave: 'sawtooth' },
  polka: { kick: 'x...', snare: '..x.', hat: '', bass: [48, 55, 43, 55, 48, 55, 43, 47], lead: [76, 77, 79, 0, 76, 0, 72, 0, 74, 76, 77, 0, 74, 0, 71, 0, 72, 74, 76, 0, 79, 0, 84, 0, 83, 81, 79, 77, 76, 74, 72, 0], wave: 'square' },
  vogue: { kick: 'x...', snare: '....x...', hat: '..x.', bass: [36, 0, 36, 0, 39, 0, 41, 0], lead: [0, 0, 60, 0, 0, 0, 63, 0, 0, 0, 67, 0, 65, 0, 63, 0], wave: 'triangle' },
  horovod: { kick: 'x...', snare: '', hat: 'x.x.', bass: [48, 55, 52, 55, 53, 57, 43, 50], lead: [79, 0, 76, 79, 84, 0, 83, 81, 79, 0, 77, 76, 74, 0, 0, 0, 77, 0, 74, 77, 81, 0, 79, 77, 76, 74, 76, 79, 72, 0, 0, 0], wave: 'sine' },
};
const HZ = (m) => 440 * 2 ** ((m - 69) / 12);

// Темп и первая доля песни: всплески громкости (бочка и щелчки) по 5 мс,
// затем ищем, через сколько они повторяются (70–180 ударов в минуту).
export function findBeat(buf) {
  const hop = Math.round(buf.sampleRate / 200), FPS = buf.sampleRate / hop, cut = 1 - Math.exp(-2 * Math.PI * 180 / buf.sampleRate);
  const ch = []; for (let i = 0; i < buf.numberOfChannels; i++) ch.push(buf.getChannelData(i));
  const n = Math.floor(buf.length / hop), env = new Float32Array(n);
  let lp = 0, prev = 0;
  for (let f = 0; f < n; f++) {
    let lo = 0, hi = 0;
    for (let i = f * hop, end = i + hop; i < end; i++) {
      let s = 0; for (const c of ch) s += c[i];
      s /= ch.length; lp += cut * (s - lp);
      lo += lp * lp; hi += (s - lp) * (s - lp);
    }
    const v = Math.log1p(2000 * lo / hop) + 0.6 * Math.log1p(2000 * hi / hop);
    env[f] = Math.max(0, v - prev); prev = v;
  }
  // кусок из середины песни, до 90 секунд
  const a = Math.max(0, Math.floor(n / 2 - 45 * FPS)), b = Math.min(n, a + 90 * FPS);
  const ac = (L) => { let s = 0; for (let i = a; i + L < b; i++) s += env[i] * env[i + L]; return s / (b - a - L); };
  const lo = Math.floor(FPS * 60 / 180), hi = Math.ceil(FPS * 60 / 70), sc = [];
  for (let L = lo; L <= hi * 2 + 1; L++) sc[L] = ac(L);
  let best = lo, bv = -1;
  for (let L = lo; L <= hi; L++) { const v = sc[L] + 0.5 * (sc[2 * L] || 0); if (v > bv) { bv = v; best = L; } }
  let P = best;
  if (sc[best - 1] !== undefined && sc[best + 1] !== undefined) {
    const y0 = sc[best - 1], y1 = sc[best], y2 = sc[best + 1], d = y0 - 2 * y1 + y2;
    if (d < 0) P += 0.5 * (y0 - y2) / d;
  }
  // уточняем темп и первую долю вместе: сетка долей, на которую по всей
  // песне ложится больше всего всплесков
  const P0 = P;
  let off = 0, ov = -1;
  for (let q = P0 * 0.985; q <= P0 * 1.015; q += 0.025) {
    for (let ph = 0; ph < q; ph += 0.5) {
      let s = 0, c = 0; for (let t = ph; t < n; t += q, c++) s += env[Math.round(t)] || 0;
      s /= c;
      if (s > ov) { ov = s; off = ph; P = q; }
    }
  }
  let bpm = FPS * 60 / P;
  if (!(bpm > 0)) bpm = 120;
  return [bpm, off / FPS];
}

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
  // ---- своя песня: файл с устройства пользователя, никуда не отправляется ----
  let song = null, speed = 1;
  const songTime = () => !song ? 0 : song.src ? song.base + (ac.currentTime - song.t0) * speed : song.base;
  const songBpm = (target) => song.bpm * 2 ** Math.round(Math.log2(target / song.bpm));
  function songStart() {
    if (song.src) return;
    const s = ac.createBufferSource();
    s.buffer = song.buf; s.loop = true; s.playbackRate.value = speed; s.connect(song.g);
    s.start(0, song.base % song.buf.duration);
    song.src = s; song.t0 = ac.currentTime;
  }
  function songPause() {
    if (!song || !song.src) return;
    song.base = songTime(); song.src.stop(); song.src.disconnect(); song.src = null;
  }
  return {
    get on() { return on; },
    toggle() { on = !on; if (!on && out) out.gain.setTargetAtTime(0, ac.currentTime, 0.03); if (song) song.g.gain.setTargetAtTime(on ? 0.9 : 0, ac.currentTime, 0.03); },
    play(name, beat) {
      open(); id = name; next = Math.ceil(beat * 4);
      if (ac && ac.state === 'suspended') ac.resume().catch(() => {});
      if (song) { out.gain.setTargetAtTime(0, ac.currentTime, 0.03); songStart(); }
    },
    stop() { id = null; if (out) out.gain.setTargetAtTime(0, ac.currentTime, 0.05); songPause(); },
    get song() { return song && { name: song.name, bpm: Math.round(song.bpm) }; },
    async loadSong(file) {
      open();
      if (!ac) throw new Error('no audio');
      const data = await file.arrayBuffer();
      const buf = await new Promise((ok, bad) => { const p = ac.decodeAudioData(data, ok, bad); if (p && p.catch) p.catch(bad); });
      const [bpm, off] = findBeat(buf);
      this.clearSong();
      const g = ac.createGain(); g.gain.value = on ? 0.9 : 0; g.connect(ac.destination);
      song = { buf, bpm, off, g, base: 0, src: null, t0: 0, name: file.name.replace(/\.[^.]+$/, '') };
      return this.song;
    },
    clearSong() { if (!song) return; songPause(); song.g.disconnect(); song = null; },
    setSpeed(x) { if (song && song.src) { songPause(); speed = x; songStart(); } else speed = x; },
    // доля и долей в секунду по песне; target — обычный темп танца
    songBeat(target) { return (songTime() - song.off) * songBpm(target) / 60 + 4; },
    songRate(target) { return songBpm(target) / 60 * speed; },
    // beat — текущая доля, rate — долей в секунду
    update(beat, rate) {
      if (!ac || !id || ac.state !== 'running' || song) return;
      const now = Math.ceil(beat * 4);
      if (next < now) next = now;
      if (!on) return;
      out.gain.setTargetAtTime(0.4, ac.currentTime, 0.05);
      while (next / 4 < beat + 0.16 * rate) { step(next, ac.currentTime + Math.max(0, (next / 4 - beat) / rate), 0.25 / rate); next++; }
    },
  };
}
