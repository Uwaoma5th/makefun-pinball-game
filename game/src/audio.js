// Tiny synthesised sound effects (WebAudio oscillators, no audio files).
// Everything is guarded: no AudioContext exists until the first user gesture,
// and a failure to make one silences the game instead of breaking it.

export function createAudio() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context) return context;
    try {
      const Ctor = window.AudioContext ?? window.webkitAudioContext;
      if (!Ctor) return null;
      context = new Ctor();
    } catch {
      context = null;
    }
    return context;
  }

  function tone(freq, seconds, type, gainValue, slideTo) {
    if (muted) return;
    const ctx = ensure();
    if (!ctx) return;
    try {
      if (ctx.state === 'suspended') void ctx.resume();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + seconds);
      gain.gain.setValueAtTime(gainValue, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + seconds);
      osc.connect(gain).connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + seconds + 0.02);
    } catch {
      // A sound that cannot play is skipped, never fatal.
    }
  }

  return {
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    get muted() {
      return muted;
    },
    flipper() {
      tone(190, 0.06, 'square', 0.05);
    },
    bumper() {
      tone(880, 0.12, 'sine', 0.09, 1320);
    },
    sling() {
      tone(240, 0.07, 'triangle', 0.08, 180);
    },
    rollover() {
      tone(660, 0.1, 'sine', 0.07, 990);
    },
    target() {
      tone(520, 0.08, 'square', 0.05, 700);
    },
    ramp() {
      tone(523, 0.09, 'sine', 0.08);
      setTimeout(() => tone(784, 0.12, 'sine', 0.08), 70);
    },
    launch() {
      tone(220, 0.25, 'sawtooth', 0.04, 660);
    },
    drain() {
      tone(320, 0.4, 'sawtooth', 0.06, 90);
    },
    saved() {
      tone(660, 0.1, 'sine', 0.07);
      setTimeout(() => tone(880, 0.14, 'sine', 0.07), 90);
    },
    gameOver() {
      tone(392, 0.18, 'triangle', 0.07, 330);
      setTimeout(() => tone(262, 0.3, 'triangle', 0.07, 196), 160);
    },
  };
}
