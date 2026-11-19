// Short tunes made in code, so the music player has something to play before Eklavya's songs are
// in. Each is a few bars of soft chords, a bass line, an arpeggio and a quiet beat, rendered once
// into an audio buffer the first time its disc goes in. None of it is meant to be good music.

import { TEST_TUNE } from '../../config/music-player';

export interface TestTune {
  /** Beats a minute. */
  tempo: number;
  /** The key's root as a MIDI note number. */
  root: number;
  scale: keyof typeof SCALES;
  /** The chord for each bar, as the scale step it's built on, from 0. */
  chords: number[];
  /** The arpeggio's sound. */
  wave: OscillatorType;
}

const SCALES = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
};

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

/** Render a tune into a buffer. It plays through once: the chords twice over. */
export async function renderTune(tune: TestTune) {
  const { sampleRate, passes, tail } = TEST_TUNE;
  const beat = 60 / tune.tempo;
  const bars = tune.chords.length * passes;
  const length = bars * 4 * beat + tail;
  const ctx = new OfflineAudioContext(1, Math.ceil(length * sampleRate), sampleRate);
  const out = ctx.createGain();
  out.connect(ctx.destination);
  // The last bar fades out, so the tune ends instead of stopping.
  const end = bars * 4 * beat;
  out.gain.setValueAtTime(1, end - 4 * beat);
  out.gain.linearRampToValueAtTime(0, end + tail * 0.8);

  const scale = SCALES[tune.scale];
  /** The MIDI note `step` steps up the scale from the root, any number of octaves up. */
  const note = (step: number) => tune.root + scale[step % 7] + 12 * Math.floor(step / 7);

  const tone = (type: OscillatorType, freq: number, at: number, dur: number, gain: number, attack: number, cutoff?: number) => {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = freq;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0, at);
    env.gain.linearRampToValueAtTime(gain, at + attack);
    env.gain.setTargetAtTime(0, at + dur, dur * 0.25);
    let node: AudioNode = osc;
    if (cutoff) {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(cutoff, at);
      filter.frequency.exponentialRampToValueAtTime(cutoff * 0.25, at + dur);
      node = osc.connect(filter);
    }
    node.connect(env).connect(out);
    osc.start(at);
    osc.stop(at + dur * 2 + 0.1);
  };

  // One short burst of noise, shared by every hi-hat.
  const noise = ctx.createBuffer(1, Math.ceil(sampleRate * 0.05), sampleRate);
  const n = noise.getChannelData(0);
  for (let i = 0; i < n.length; i++) n[i] = (Math.random() * 2 - 1) * (1 - i / n.length) ** 2;

  const { pad, bass, arp, kick, hat } = TEST_TUNE;
  for (let bar = 0; bar < bars; bar++) {
    const start = bar * 4 * beat;
    const step = tune.chords[bar % tune.chords.length];
    const chord = [note(step), note(step + 2), note(step + 4)];
    for (const m of chord) tone('triangle', hz(m), start, 4 * beat * 0.9, pad.gain, pad.attack, pad.cutoff);
    for (const b of [0, 2]) tone('sine', hz(chord[0] - 12), start + b * beat, beat * 1.6, bass.gain, 0.01);
    for (let e = 0; e < 8; e++) {
      const m = chord[[0, 1, 2, 1][e % 4]] + 12;
      tone(tune.wave, hz(m), start + e * beat * 0.5, beat * 0.45, arp.gain, 0.005, arp.cutoff);
    }
    for (const b of [0, 2]) {
      const at = start + b * beat;
      const osc = ctx.createOscillator();
      osc.frequency.setValueAtTime(kick.from, at);
      osc.frequency.exponentialRampToValueAtTime(kick.to, at + kick.length);
      const env = ctx.createGain();
      env.gain.setValueAtTime(kick.gain, at);
      env.gain.exponentialRampToValueAtTime(0.0001, at + kick.length);
      osc.connect(env).connect(out);
      osc.start(at);
      osc.stop(at + kick.length + 0.02);
    }
    for (let e = 1; e < 8; e += 2) {
      const src = ctx.createBufferSource();
      src.buffer = noise;
      const high = ctx.createBiquadFilter();
      high.type = 'highpass';
      high.frequency.value = hat.cutoff;
      const g = ctx.createGain();
      g.gain.value = hat.gain;
      src.connect(high).connect(g).connect(out);
      src.start(start + e * beat * 0.5);
    }
  }
  return ctx.startRendering();
}
