// Harbour Lights — every sound is synthesised in the browser: a kick's
// thump, the referee's whistle, the crowd's roar, and the low murmur of
// the stands. One job: the night's soundtrack, with a mute switch.

let ctx = null;
let muted = false;
let crowdGain = null;
let crowdSource = null;

/** Build the audio context on the first user gesture; safe to call often. */
export function ensureAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  startCrowd();
  return ctx;
}

export function setMuted(value) {
  muted = value;
  if (ctx) ctx.destination.gain?.setValueAtTime(value ? 0 : 1, ctx.currentTime);
  return muted;
}
export function isMuted() {
  return muted;
}

/** A few seconds of looped brown-ish noise, quiet under everything. */
function startCrowd() {
  const len = ctx.sampleRate * 3;
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i += 1) {
    const white = Math.random() * 2 - 1;
    last = (last + 0.02 * white) / 1.02;
    data[i] = last * 3.2;
  }
  crowdSource = ctx.createBufferSource();
  crowdSource.buffer = buffer;
  crowdSource.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 420;
  crowdGain = ctx.createGain();
  crowdGain.gain.value = muted ? 0 : 0.05;
  crowdSource.connect(filter).connect(crowdGain).connect(ctx.destination);
  crowdSource.start();
}

/** The crowd swells to `level` (0 to 1) and settles back over `seconds`. */
export function crowdSwell(level, seconds) {
  if (!ctx || !crowdGain) return;
  const now = ctx.currentTime;
  crowdGain.gain.cancelScheduledValues(now);
  crowdGain.gain.setValueAtTime(crowdGain.gain.value, now);
  crowdGain.gain.linearRampToValueAtTime(muted ? 0 : 0.05 + level * 0.22, now + 0.25);
  crowdGain.gain.linearRampToValueAtTime(muted ? 0 : 0.05, now + seconds);
}

/** A kick: a low sine that drops fast, like a boot on a ball. */
export function playKick() {
  if (!ensureAudio() || muted) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(150, now);
  osc.frequency.exponentialRampToValueAtTime(55, now + 0.09);
  gain.gain.setValueAtTime(0.5, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
  osc.connect(gain).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.14);
}

/** A tackle's dull thud, softer than a kick. */
export function playTackle() {
  if (!ensureAudio() || muted) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(110, now);
  osc.frequency.exponentialRampToValueAtTime(60, now + 0.08);
  gain.gain.setValueAtTime(0.3, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
  osc.connect(gain).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.12);
}

/**
 * The referee's whistle: a bright tone with a fast wobble, blown `blasts`
 * times. One blast to start, three at full time.
 */
export function playWhistle(blasts) {
  if (!ensureAudio() || muted) return;
  const now = ctx.currentTime;
  for (let b = 0; b < blasts; b += 1) {
    const start = now + b * 0.32;
    const osc = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.value = 2350;
    lfo.type = 'sine';
    lfo.frequency.value = 38;
    lfoGain.gain.value = 180;
    lfo.connect(lfoGain).connect(osc.frequency);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.12, start + 0.03);
    gain.gain.setValueAtTime(0.12, start + 0.22);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.28);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.3);
    lfo.start(start);
    lfo.stop(start + 0.3);
  }
}

/** A goal: the crowd roars and a little rising cheer sings over it. */
export function playGoalCheer() {
  if (!ensureAudio() || muted) return;
  crowdSwell(1, 3.2);
  const now = ctx.currentTime;
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((freq, i) => {
    const start = now + i * 0.09;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.14, start + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.7);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.75);
  });
}

/** A soft click for buttons and selections. */
export function playClick() {
  if (!ensureAudio() || muted) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.value = 880;
  gain.gain.setValueAtTime(0.12, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
  osc.connect(gain).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.07);
}

/** Drain the queued sound names from a state: one call plays each. */
export function drainSounds(state) {
  const queue = state.sounds.splice(0, state.sounds.length);
  for (const name of queue) {
    if (name === 'kick') playKick();
    else if (name === 'tackle') playTackle();
    else if (name === 'goal') playGoalCheer();
    else if (name === 'whistle-start') playWhistle(1);
    else if (name === 'whistle-fulltime') playWhistle(3);
    else if (name === 'click') playClick();
  }
}
