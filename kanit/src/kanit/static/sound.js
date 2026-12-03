/* Muninn Proof · sound for the guided demo. No audio files.
   - narration: the browser's own speech voices (Windows voices work offline; Edge's "Natural" voices
     sound better but need internet, so they are used only when online)
   - cues and a quiet ambient pad, synthesized with WebAudio
   On/off is remembered in localStorage ('muninn-sound'). */
window.SOUND = (() => {
  const synth = window.speechSynthesis;
  let on = (() => { try { return localStorage.getItem('muninn-sound') !== 'off'; } catch { return true; } })();
  let speaking = false, ctx = null, master = null, pad = null;

  /* ---------- narration ---------- */
  function voiceFor(lang) {
    if (!synth) return null;
    const all = synth.getVoices().filter((v) => v.lang.toLowerCase().startsWith(lang));
    if (!all.length) return null;
    const natural = all.filter((v) => /natural|online/i.test(v.name));
    const local = all.filter((v) => v.localService);
    return (navigator.onLine && natural[0]) || local[0] || all[0];
  }
  if (synth) { synth.getVoices(); synth.onvoiceschanged = () => synth.getVoices(); }
  const plain = (html) => { const d = document.createElement('div'); d.innerHTML = html; return d.textContent.replace(/[“”"]/g, '').replace(/\s+/g, ' ').trim(); };
  function say(html, lang) {
    if (!on || !synth) return;
    synth.cancel();
    const v = voiceFor(lang);
    if (!v) return; // no voice for this language: stay silent rather than read it with a foreign accent
    const u = new SpeechSynthesisUtterance(plain(html));
    u.voice = v; u.lang = v.lang;
    u.rate = lang === 'tr' ? 1.1 : 1.08; u.pitch = 1;
    speaking = true;
    u.onend = u.onerror = () => { speaking = false; };
    duck(true);
    synth.speak(u);
  }
  const busy = () => on && !!synth && (speaking || synth.speaking || synth.pending);

  /* ---------- WebAudio cues ---------- */
  function audio() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
    ctx = new AC(); master = ctx.createGain(); master.gain.value = 0.9; master.connect(ctx.destination);
    return ctx;
  }
  function tone(freq, t0, dur, { type = 'sine', gain = 0.06, to = null } = {}) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t0);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(gain, t0 + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(master); o.start(t0); o.stop(t0 + dur + 0.05);
  }
  function noise(t0, dur, gain, from, to) {
    const len = Math.floor(ctx.sampleRate * dur), buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = buf; f.type = 'bandpass'; f.Q.value = 1.2;
    f.frequency.setValueAtTime(from, t0); f.frequency.exponentialRampToValueAtTime(to, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(gain, t0 + dur * 0.35); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(f).connect(g).connect(master); s.start(t0); s.stop(t0 + dur);
  }
  function cue(kind) {
    if (!on || !audio()) return;
    if (ctx.state === 'suspended') ctx.resume();
    const t = ctx.currentTime + 0.01;
    if (kind === 'ok') { tone(784, t, 0.35, { gain: 0.05 }); tone(1175, t + 0.09, 0.5, { gain: 0.045 }); }
    else if (kind === 'bad') { tone(196, t, 0.45, { type: 'triangle', gain: 0.07, to: 130 }); tone(207, t, 0.45, { type: 'triangle', gain: 0.04, to: 138 }); }
    else if (kind === 'warn') { tone(523, t, 0.12, { type: 'square', gain: 0.018 }); tone(523, t + 0.16, 0.12, { type: 'square', gain: 0.018 }); }
    else if (kind === 'whoosh') noise(t, 0.6, 0.05, 300, 2400);
    else if (kind === 'tick') tone(1568, t, 0.08, { gain: 0.012 });
  }

  /* ---------- ambient pad ---------- */
  function ambient(play) {
    if (!audio()) return;
    if (play && on && !pad) {
      if (ctx.state === 'suspended') ctx.resume();
      const g = ctx.createGain(), f = ctx.createBiquadFilter(), lfo = ctx.createOscillator(), lg = ctx.createGain();
      f.type = 'lowpass'; f.frequency.value = 520;
      lfo.frequency.value = 0.07; lg.gain.value = 160; lfo.connect(lg).connect(f.frequency);
      const oscs = [110, 164.81, 220.5, 329.6].map((hz, i) => { const o = ctx.createOscillator(); o.type = i % 2 ? 'triangle' : 'sine'; o.frequency.value = hz; o.detune.value = (i - 1.5) * 4; o.connect(f); o.start(); return o; });
      f.connect(g).connect(master);
      g.gain.setValueAtTime(0.0001, ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.022, ctx.currentTime + 2.5);
      lfo.start();
      pad = { g, oscs, lfo };
    } else if (!play && pad) {
      const p = pad; pad = null;
      p.g.gain.cancelScheduledValues(ctx.currentTime);
      p.g.gain.setValueAtTime(p.g.gain.value, ctx.currentTime); p.g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 1.2);
      setTimeout(() => { p.oscs.forEach((o) => o.stop()); p.lfo.stop(); }, 1400);
    }
  }
  // quieter pad while the voice speaks
  function duck(down) { if (pad && ctx) pad.g.gain.setTargetAtTime(down ? 0.012 : 0.022, ctx.currentTime, 0.3); }
  setInterval(() => { if (pad && !busy()) duck(false); }, 500);

  function pause() { if (synth && synth.speaking) synth.pause(); if (ctx && ctx.state === 'running') ctx.suspend(); }
  function resume() { if (synth && synth.paused) synth.resume(); if (ctx && ctx.state === 'suspended') ctx.resume(); }
  function stop() { if (synth) synth.cancel(); speaking = false; ambient(false); }
  function setOn(v) {
    on = v; try { localStorage.setItem('muninn-sound', v ? 'on' : 'off'); } catch {}
    if (!v) { if (synth) synth.cancel(); speaking = false; ambient(false); }
  }
  addEventListener('pagehide', stop);
  return { say, busy, cue, ambient, pause, resume, stop, setOn, get on() { return on; } };
})();
