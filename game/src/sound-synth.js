// Procedural WebAudio: soft footsteps, brass keys, a door sigh, and a
// small major arpeggio when the way out is found. No audio files at all.

export function createSoundSynth() {
  let context = null;
  let muted = false;

  function ensureContext() {
    if (context) {
      if (context.state === "suspended") context.resume();
      return context;
    }
    const Factory = window.AudioContext || window.webkitAudioContext;
    if (!Factory) return null;
    context = new Factory();
    return context;
  }

  function tone(freq, seconds, type, gainPeak, delay, glideTo) {
    if (muted) return;
    const ctx = ensureContext();
    if (!ctx) return;
    const start = ctx.currentTime + (delay || 0);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || "sine";
    osc.frequency.setValueAtTime(freq, start);
    if (glideTo) osc.frequency.exponentialRampToValueAtTime(glideTo, start + seconds);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(gainPeak || 0.08, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    // A gentle master ceiling keeps stacked cues from clipping.
    const master = ctx.createGain();
    master.gain.value = 0.8;
    osc.connect(gain).connect(master).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + seconds + 0.05);
  }

  return {
    unlock() { ensureContext(); },
    toggleMute() { muted = !muted; return muted; },
    isMuted() { return muted; },
    step(bright) { tone(bright ? 210 : 165, 0.07, "triangle", 0.035, 0, bright ? 150 : 120); },
    bump() { tone(82, 0.11, "square", 0.045, 0, 58); },
    deadEnd() { tone(196, 0.22, "sine", 0.06, 0, 147); },
    key() { tone(880, 0.14, "sine", 0.07); tone(1318, 0.2, "sine", 0.06, 0.09); },
    door() { tone(140, 0.4, "sawtooth", 0.04, 0, 92); tone(523, 0.25, "sine", 0.05, 0.16); },
    flask() { tone(392, 0.16, "sine", 0.06, 0, 587); },
    compass() { tone(1046, 0.3, "sine", 0.055); tone(1568, 0.38, "sine", 0.04, 0.12); },
    locked() { tone(233, 0.13, "square", 0.04); tone(233, 0.13, "square", 0.04, 0.16); },
    win() {
      [523, 659, 784, 1046].forEach((freq, i) => tone(freq, 0.42, "triangle", 0.085, i * 0.13));
      tone(1318, 0.7, "sine", 0.06, 0.55);
    },
  };
}
