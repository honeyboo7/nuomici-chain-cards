// Tiny Web-Audio synth: no assets, no network. Pitch climbs with chain
// length so a big burn literally sounds bigger.

let ctx = null;

function audio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

function tone(freq, at, dur, type = "sine", gain = 0.08) {
  const ac = audio();
  if (!ac) return;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  g.gain.setValueAtTime(gain, ac.currentTime + at);
  g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + at + dur);
  osc.connect(g).connect(ac.destination);
  osc.start(ac.currentTime + at);
  osc.stop(ac.currentTime + at + dur + 0.02);
}

export function sfx(name, n = 1) {
  try {
    if (name === "pick") tone(660, 0, 0.08, "triangle");
    else if (name === "place") { tone(440, 0, 0.1, "triangle"); tone(660, 0.07, 0.12, "triangle"); }
    else if (name === "ignite") {
      const steps = Math.min(n, 16);
      for (let i = 0; i < steps; i++) tone(392 * Math.pow(1.059, i), i * 0.045, 0.16, "triangle", 0.07);
      tone(1568, steps * 0.045, 0.3, "sine", 0.09);
    } else if (name === "hurt") tone(160, 0, 0.25, "sawtooth", 0.05);
    else if (name === "win") [523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.13, 0.35, "triangle", 0.09));
    else if (name === "lose") [392, 330, 262, 196].forEach((f, i) => tone(f, i * 0.16, 0.35, "sine", 0.08));
    else if (name === "denied") tone(220, 0, 0.12, "square", 0.04);
  } catch {
    // Sound is garnish; never let it break a turn.
  }
}
