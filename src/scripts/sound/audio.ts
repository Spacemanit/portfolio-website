// The site's one audio context. Browsers keep audio locked until the visitor presses something,
// and iOS Safari only unlocks it inside the press itself, so `unlockAudio` must be called from the
// pointerdown or keydown handler, not after an animation. Everything that makes sound afterwards is
// scheduled on this context.

import { SOUND_MASTER_GAIN, SOUND_SLOT_CLICK } from '../../config/music-player';

let context: AudioContext | null = null;
let master: GainNode | null = null;
let muted = false;

/** Make or wake the audio context. Call it inside a press handler. */
export function unlockAudio() {
  if (!context) {
    context = new AudioContext({ latencyHint: 'playback' });
    master = context.createGain();
    master.gain.value = muted ? 0 : SOUND_MASTER_GAIN;
    master.connect(context.destination);
  }
  if (context.state === 'suspended') void context.resume();
  return context;
}

/** The context and the node everything plays into, once audio has been unlocked. */
export function audioOut() {
  return context && master ? { context, master } : null;
}

/** Silence everything, or bring it back. The sound toggle on the canvas calls it. */
export function setMuted(value: boolean) {
  muted = value;
  if (context && master) master.gain.setTargetAtTime(muted ? 0 : SOUND_MASTER_GAIN, context.currentTime, 0.02);
}

/**
 * The click of a disc seating in the slot, or leaving it: a short tick of filtered noise with a
 * small low knock under it. Made in code, so there's no file to load. `when` is in context time.
 */
export function slotClick(when?: number, out = false) {
  const audio = audioOut();
  if (!audio) return;
  const { context: ctx, master: dest } = audio;
  const t = Math.max(when ?? 0, ctx.currentTime);
  const { tick, knock, gain } = SOUND_SLOT_CLICK;
  const length = Math.ceil(ctx.sampleRate * tick.length);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 3;
  const noise = ctx.createBufferSource();
  noise.buffer = buffer;
  const band = ctx.createBiquadFilter();
  band.type = 'bandpass';
  // Taking a disc out sounds a little lower than seating one.
  band.frequency.value = out ? tick.frequency * 0.7 : tick.frequency;
  band.Q.value = tick.q;
  const level = ctx.createGain();
  level.gain.value = gain;
  noise.connect(band).connect(level).connect(dest);
  noise.start(t);

  const osc = ctx.createOscillator();
  osc.frequency.setValueAtTime(knock.from, t);
  osc.frequency.exponentialRampToValueAtTime(knock.to, t + knock.length);
  const env = ctx.createGain();
  env.gain.setValueAtTime(gain * knock.gain, t);
  env.gain.exponentialRampToValueAtTime(0.0001, t + knock.length);
  osc.connect(env).connect(dest);
  osc.start(t);
  osc.stop(t + knock.length + 0.02);
}
