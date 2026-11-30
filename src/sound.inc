// ---------- sound ----------
// Same engine as Gravsling and Stack Attack: every sound is rendered once at load into a buffer, then played on demand.
// Phones only allow sound after a tap, so any tap unlocks audio; if Web Audio stays locked, the same
// sounds play through plain audio elements made from WAV blobs.
const AC = window.AudioContext || window.webkitAudioContext;
const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
const SND = {};
const MUSIC_VOL = 0.26;
let musicOn = store.get('music', true), fxOn = store.get('fx', true), soundOn = store.get('sound', true);
let ac = null, master = null, musicSrc = null, musicGain = null, musicEl = null, musicHeld = false;
// every <audio> we make, so leaving the page can silence all of them; asleep = page left, wait for a tap
const ELS = new Set(); let asleep = false;
function track(a) { ELS.add(a); a.addEventListener('ended', () => ELS.delete(a)); return a; }
function kill(a) { try { a.pause(); a.loop = false; a.removeAttribute('src'); a.load(); } catch (e) {} ELS.delete(a); }

function envAt(g, t, a, peak, dec) { g.gain.value = 0.0001; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec); }
function noiseSrc(c, dur, seed) {
  const n = Math.ceil(c.sampleRate * dur), buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0); let s = seed || 99;
  for (let i = 0; i < n; i++) { s = (s * 16807) % 2147483647; d[i] = s / 1073741823.5 - 1; }
  const src = c.createBufferSource(); src.buffer = buf; return src;
}
function tone(c, out, type, f0, f1, t, a, peak, dec) {
  const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t);
  if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + a + dec);
  envAt(g, t, a, peak, dec); o.connect(g).connect(out); o.start(t); o.stop(t + a + dec + 0.05);
}
function noiseHit(c, out, t, type, freq, q, a, peak, dec, seed) {
  const n = noiseSrc(c, a + dec + 0.05, seed), f = c.createBiquadFilter(), g = c.createGain();
  f.type = type; f.frequency.value = freq; f.Q.value = q || 1; envAt(g, t, a, peak, dec); n.connect(f).connect(g).connect(out); n.start(t);
}
const hz = m => 440 * Math.pow(2, (m - 69) / 12);
// a brass voice: three detuned saws through a filter that opens on the attack, with a little vibrato
function brass(c, out, m, t, dur, vol) {
  const f = c.createBiquadFilter(), g = c.createGain(); f.type = 'lowpass'; f.Q.value = 1.4;
  f.frequency.setValueAtTime(500, t); f.frequency.exponentialRampToValueAtTime(3400, t + 0.06); f.frequency.exponentialRampToValueAtTime(1500, t + 0.3);
  g.gain.value = 0.0001; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.035);
  g.gain.setValueAtTime(vol * 0.85, t + Math.max(0.06, dur - 0.08)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.12);
  const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 5.5; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(dur > 0.4 ? 9 : 0, t + Math.min(dur, 0.5));
  lfo.connect(lg); lfo.start(t); lfo.stop(t + dur + 0.2);
  for (const det of [-9, 0, 8]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(m); o.detune.value = det; lg.connect(o.detune); o.connect(f); o.start(t); o.stop(t + dur + 0.2); }
  f.connect(g).connect(out);
}
function snareRoll(c, out, t0, t1, v0, v1) {
  const step = 1 / 22; for (let t = t0, i = 0; t < t1; t += step, i++) noiseHit(c, out, t, 'bandpass', 2400, 0.8, 0.002, v0 + (v1 - v0) * (t - t0) / (t1 - t0), 0.06, 40 + i);
}
function cymbal(c, out, t, vol) { noiseHit(c, out, t, 'highpass', 6500, 0.7, 0.004, vol, 1.6, 77); }
function timp(c, out, t, m, vol) { tone(c, out, 'sine', hz(m) * 1.5, hz(m), t, 0.004, vol, 0.9); noiseHit(c, out, t, 'lowpass', 300, 1, 0.003, vol * 0.5, 0.15, 5); }
// match chimes: quick matches in a row climb the major pentatonic
const PENTA = [72, 76, 79, 81, 84, 86, 88, 91, 93];
function chime(c, o, m) {
  tone(c, o, 'sine', hz(m), 0, 0, 0.004, 0.24, 0.9); tone(c, o, 'sine', hz(m) * 2.01, 0, 0, 0.004, 0.06, 0.45);
  tone(c, o, 'sine', hz(m + 7), 0, 0.07, 0.004, 0.12, 0.8); tone(c, o, 'triangle', hz(m + 12), 0, 0.07, 0.004, 0.04, 0.4);
  noiseHit(c, o, 0.01, 'highpass', 7000, 1, 0.01, 0.06, 0.3, 3);
}
function rand(seed) { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
const RECIPES = {
  tap: [0.1, 44100, (c, o) => tone(c, o, 'sine', 990, 880, 0, 0.003, 0.12, 0.06)],
  // picking up a tile: a soft stone click
  pick: [0.25, 44100, (c, o) => { noiseHit(c, o, 0, 'bandpass', 2600, 2, 0.002, 0.3, 0.05, 11); tone(c, o, 'sine', 1250, 1050, 0, 0.002, 0.16, 0.09); }],
  // a covered tile: a dull double knock
  nope: [0.35, 44100, (c, o) => { tone(c, o, 'sine', 180, 140, 0, 0.003, 0.32, 0.1); tone(c, o, 'sine', 160, 120, 0.11, 0.003, 0.26, 0.1); noiseHit(c, o, 0, 'lowpass', 700, 1, 0.002, 0.2, 0.06, 13); }],
  // shuffle: tiles clattering and a sweep
  shuffle: [1.2, 44100, (c, o) => {
    const r = rand(77); for (let k = 0; k < 16; k++) { const t = k * 0.05 + r() * 0.03; noiseHit(c, o, t, 'bandpass', 1800 + r() * 2400, 3, 0.002, 0.12 + r() * 0.1, 0.04, 50 + k); }
    const n = noiseSrc(c, 1.1, 9), f = c.createBiquadFilter(), g = c.createGain(); f.type = 'bandpass'; f.Q.value = 1.4;
    f.frequency.setValueAtTime(300, 0); f.frequency.exponentialRampToValueAtTime(3200, 0.8); envAt(g, 0, 0.3, 0.16, 0.6); n.connect(f).connect(g).connect(o); n.start(0);
  }],
  hint: [0.9, 44100, (c, o) => { tone(c, o, 'sine', hz(88), 0, 0, 0.004, 0.13, 0.4); tone(c, o, 'sine', hz(93), 0, 0.14, 0.004, 0.13, 0.55); }],
  undo: [0.5, 44100, (c, o) => { tone(c, o, 'triangle', 900, 420, 0, 0.004, 0.14, 0.3); noiseHit(c, o, 0, 'bandpass', 1500, 2, 0.003, 0.1, 0.08, 17); }],
  // board cleared: the fanfare from Stack Attack's new best
  win: [5.2, 44100, (c, o) => {
    const bus = c.createGain(); bus.gain.value = 0.85; bus.connect(o);
    const q = 0.21; snareRoll(c, bus, 0, 0.6, 0.04, 0.2);
    const mel = [[0, 67, 0.15], [1, 67, 0.15], [2, 67, 0.15], [3, 72, 0.6], [6, 69, 0.15], [7, 71, 0.15], [8, 72, 0.6], [11, 71, 0.15], [12, 72, 1.6]];
    for (const [b, m, d] of mel) { const t = 0.62 + b * q; brass(c, bus, m, t, d, 0.085); brass(c, bus, m - 12, t, d, 0.045); }
    const har = [[3, [64, 60]], [8, [65, 69]], [12, [64, 67, 60]]];
    for (const [b, ms] of har) for (const m of ms) brass(c, bus, m, 0.62 + b * q, b === 12 ? 1.6 : 0.6, 0.04);
    for (const b of [0, 3, 6, 8, 11, 12]) timp(c, bus, 0.62 + b * q, b === 12 ? 36 : 43, b === 12 ? 0.6 : 0.35);
    cymbal(c, bus, 0.62 + 3 * q, 0.18); cymbal(c, bus, 0.62 + 12 * q, 0.3);
    [84, 88, 91, 96, 100].forEach((m, i) => tone(c, bus, 'sine', hz(m), 0, 0.62 + 12 * q + 0.1 + i * 0.07, 0.004, 0.08, 0.7));
  }],
  // calm space music: slow pads in F lydian with a music-box line, a 32 s loop (rendered 36 s; the tail fades into the head)
  music: [36, 32000, (c, o) => {
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1700; lp.connect(o);
    const chords = [[41, 53, 60, 64, 69], [43, 55, 62, 67, 71], [45, 57, 64, 67, 72], [43, 55, 59, 62, 67], [41, 53, 60, 64, 69]];
    chords.forEach((ch, i) => ch.forEach((m, k) => {
      const t = i * 8, g = c.createGain(), peak = k === 0 ? 0.07 : 0.038;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 3); g.gain.setValueAtTime(peak, t + 7.5); g.gain.exponentialRampToValueAtTime(0.0001, t + 11.5);
      g.connect(lp);
      for (const [type, det, v] of [['sine', 0, 1], ['triangle', 6, 0.3], ['sine', -7, 0.5]]) {
        const osc = c.createOscillator(), vg = c.createGain(); osc.type = type; osc.frequency.value = hz(m); osc.detune.value = det; vg.gain.value = v;
        osc.connect(vg).connect(g); osc.start(t); osc.stop(t + 12);
      }
    }));
    const echo = c.createDelay(1), fb = c.createGain(), wet = c.createGain(); echo.delayTime.value = 0.42; fb.gain.value = 0.36; wet.gain.value = 0.55;
    echo.connect(fb).connect(echo); echo.connect(wet).connect(o);
    // a little music-box tune, four notes per two seconds
    const line = [84, 79, 76, 79, 83, 79, 74, 79, 84, 81, 76, 81, 83, 79, 74, 71];
    for (let k = 0; k * 0.5 < 34; k++) {
      if (k % 8 === 7) continue;
      const t = 0.5 + k * 0.5, m = line[k % 16], g = c.createGain(), osc = c.createOscillator(), o2 = c.createOscillator(), g2 = c.createGain();
      osc.type = 'sine'; o2.type = 'sine'; osc.frequency.value = hz(m); o2.frequency.value = hz(m) * 3; g2.gain.value = 0.18;
      envAt(g, t, 0.004, 0.028, 1.4); osc.connect(g); o2.connect(g2).connect(g); g.connect(o); g.connect(echo); osc.start(t); o2.start(t); osc.stop(t + 1.5); o2.stop(t + 1.5);
    }
    const n = noiseSrc(c, 36, 5), bf = c.createBiquadFilter(), ng = c.createGain(); bf.type = 'bandpass'; bf.frequency.value = 380; bf.Q.value = 0.8; ng.gain.value = 0.018;
    n.connect(bf).connect(ng).connect(o); n.start(0);
  }, (c, buf) => {
    const sr = buf.sampleRate, L = 32 * sr, X = 4 * sr, src = buf.getChannelData(0), out = c.createBuffer(1, L, sr), d = out.getChannelData(0);
    for (let i = 0; i < L; i++) { if (i < X) { const a = i / X; d[i] = src[i] * Math.sqrt(a) + src[L + i] * Math.sqrt(1 - a); } else d[i] = src[i]; }
    return out;
  }],
};
PENTA.forEach((m, i) => { RECIPES['match' + i] = [1.1, 44100, (c, o) => chime(c, o, m)]; });
function wavBlob(buf) {
  const d = buf.getChannelData(0), n = d.length, sr = buf.sampleRate, ab = new ArrayBuffer(44 + n * 2), v = new DataView(ab);
  const w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) { const s = Math.max(-1, Math.min(1, d[i])); v.setInt16(44 + i * 2, s * 32767, true); }
  return new Blob([ab], { type: 'audio/wav' });
}
function renderSounds() {
  if (!OAC) return;
  for (const [name, [dur, rate, make, post]] of Object.entries(RECIPES)) {
    try {
      const c = new OAC(1, Math.ceil(dur * rate), rate); make(c, c.destination);
      const p = c.startRendering();
      if (p && p.then) p.then(buf => {
        if (post) buf = post(c, buf);
        SND[name] = { buf, url: null }; try { SND[name].url = URL.createObjectURL(wavBlob(buf)); } catch (e) {}
        if (name === 'music') startMusic();
      }).catch(() => {});
    } catch (e) {}
  }
}
function live() { return ac && ac.state === 'running'; }
function play(name, vol) {
  if (!soundOn || !fxOn) return; const s = SND[name]; if (!s) return; vol = vol == null ? 1 : vol;
  if (live()) { try { const src = ac.createBufferSource(), g = ac.createGain(); src.buffer = s.buf; g.gain.value = vol; src.connect(g).connect(master); src.start(); } catch (e) {} return; }
  if (asleep || document.hidden) return;
  if (s.url) { try { const a = track(new Audio(s.url)); a.volume = Math.min(1, vol); const pr = a.play(); if (pr && pr.catch) pr.catch(() => {}); } catch (e) {} }
}
function startMusic() {
  if (!soundOn || !musicOn || musicHeld || asleep || !SND.music || document.hidden) return;
  if (live()) {
    if (musicSrc) return;
    if (musicEl) { kill(musicEl); musicEl = null; }
    try {
      musicGain = ac.createGain(); musicGain.gain.setValueAtTime(0.0001, ac.currentTime); musicGain.gain.exponentialRampToValueAtTime(MUSIC_VOL, ac.currentTime + 2);
      musicSrc = ac.createBufferSource(); musicSrc.buffer = SND.music.buf; musicSrc.loop = true; musicSrc.connect(musicGain).connect(master); musicSrc.start();
    } catch (e) { musicSrc = null; }
  } else if (!musicEl && SND.music.url) {
    try { const el = track(new Audio(SND.music.url)); el.loop = true; el.volume = MUSIC_VOL; musicEl = el; const pr = el.play(); if (pr && pr.catch) pr.catch(() => { if (musicEl === el) musicEl = null; }); } catch (e) { musicEl = null; }
  }
}
function stopMusic() {
  if (musicSrc) { try { musicSrc.stop(); } catch (e) {} musicSrc = null; }
  if (musicEl) { kill(musicEl); musicEl = null; }
}
// the victory theme plays on its own: the music steps aside, then comes back
function holdMusic(sec) { musicHeld = true; stopMusic(); clearTimeout(holdMusic.t); holdMusic.t = setTimeout(() => { musicHeld = false; if (!asleep) startMusic(); }, sec * 1000); }
function unlock() {
  if (document.hidden) return;
  asleep = false;
  if (AC) {
    try {
      if (!ac) {
        ac = new AC(); master = ac.createGain(); master.gain.value = 0.9;
        const comp = ac.createDynamicsCompressor(); master.connect(comp).connect(ac.destination);
        ac.onstatechange = () => { if (live() && !asleep) startMusic(); };
      }
      if (ac.state !== 'running') { const pr = ac.resume(); if (pr && pr.catch) pr.catch(() => {}); }
      const b = ac.createBuffer(1, 1, 22050), s = ac.createBufferSource(); s.buffer = b; s.connect(ac.destination); s.start(0);
    } catch (e) {}
  }
  startMusic();
}
for (const ev of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) addEventListener(ev, unlock, { capture: true, passive: true });
addEventListener('click', e => { const b = e.target && e.target.closest && e.target.closest('button'); if (b && b.id !== 'snd') play('tap', 0.7); }, true);
// leaving the page (app switch, tab hidden, browser closed) silences everything;
// the sound comes back on the next tap, never by itself
function hush() {
  asleep = true; clearTimeout(holdMusic.t); musicHeld = false; stopMusic();
  for (const a of [...ELS]) kill(a);
  if (ac && ac.state === 'running') { try { const pr = ac.suspend(); if (pr && pr.catch) pr.catch(() => {}); } catch (e) {} }
  const ms = navigator.mediaSession; if (ms) { try { ms.metadata = null; ms.playbackState = 'none'; } catch (e) {} }
}
document.addEventListener('visibilitychange', () => { if (document.hidden) hush(); });
addEventListener('pagehide', hush);
addEventListener('blur', hush);
addEventListener('freeze', hush);
renderSounds();
