const pentatonic = [261.63, 293.66, 329.63, 392, 440, 523.25];

export function createSynth() {
  let context;
  let muted = false;

  function getContext() {
    context ??= new window.AudioContext();
    if (context.state === "suspended") context.resume();
    return context;
  }

  function tone(frequency, start, duration, type = "sine", volume = 0.08) {
    const ctx = getContext();
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(gain).connect(ctx.destination);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.02);
  }

  return {
    unlock() { getContext(); },
    setMuted(value) { muted = value; },
    bounce(sticker) {
      if (muted) return;
      if (sticker.kind === "hazard" && ["merge", "flaky"].includes(sticker.id)) {
        const ctx = getContext();
        const start = ctx.currentTime;
        tone(92, start, 0.12, "sawtooth", 0.055);
        tone(73, start + 0.035, 0.1, "square", 0.035);
        return;
      }
      const index = Number.isInteger(sticker.note) ? sticker.note : 4;
      tone(pentatonic[index % pentatonic.length], getContext().currentTime, 0.28, "sine");
    },
    celebrate() {
      if (muted) return;
      const ctx = getContext();
      const start = ctx.currentTime;
      [261.63, 329.63, 392, 523.25].forEach((frequency, i) => tone(frequency, start + i * 0.13, 0.65, "sine", 0.055));
    }
  };
}
