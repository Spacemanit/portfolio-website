// Plays the song on the disc in the music player. Each song is decoded or rendered into a buffer
// once and kept, so putting a disc back in starts it straight away. Pausing remembers how far in
// it was, and playing again carries on from there.

import { audioOut } from './audio';
import { renderTune } from './test-tunes';
import type { Track } from '../../data/music';

const buffers = new Map<Track, Promise<AudioBuffer>>();

/** Start getting a song ready, so it can play the moment its disc is in. */
export function prepare(track: Track) {
  let buffer = buffers.get(track);
  if (!buffer) {
    buffer = track.src
      ? fetch(track.src)
          .then((r) => r.arrayBuffer())
          // Decoding needs the audio context, which only exists once the visitor has pressed something.
          .then((data) => audioOut()?.context.decodeAudioData(data) ?? Promise.reject(new Error('Audio is still locked')))
      : renderTune(track.tune);
    buffers.set(track, buffer);
    // A failed load can be tried again next time.
    buffer.catch(() => buffers.delete(track));
  }
  return buffer;
}

export class Deck {
  track: Track | null = null;
  private source: AudioBufferSourceNode | null = null;
  private startedAt = 0;
  private offset = 0;
  /** Bumped by every load, so a song that finishes loading after another disc went in is ignored. */
  private loads = 0;
  /**
   * Play was pressed and not paused since. A song still loading counts, so pressing pause before
   * it starts stops it starting, and the screen and the live region say what's about to happen.
   */
  private wanted = false;
  /** Called when the song plays through to the end. */
  onEnd: () => void = () => {};

  /** Playing, or loading to play. */
  get playing() {
    return this.wanted;
  }

  /** Put a song in, from the start, without playing it. */
  load(track: Track | null) {
    this.stop();
    this.wanted = false;
    this.loads++;
    this.track = track;
    this.offset = 0;
    if (track) prepare(track).catch(() => {});
  }

  /** Play the loaded song from where it was paused, starting at context time `when`. */
  async play(when = 0) {
    const track = this.track;
    const out = audioOut();
    if (!track || !out) return;
    this.wanted = true;
    if (this.source) return;
    const load = this.loads;
    const buffer = await prepare(track).catch(() => null);
    // Another disc went in, pause was pressed, or play was pressed twice, while this one was loading.
    if (load !== this.loads || !this.wanted || this.source) return;
    if (!buffer) {
      this.wanted = false;
      return;
    }
    if (this.offset >= buffer.duration) this.offset = 0;
    const source = out.context.createBufferSource();
    source.buffer = buffer;
    source.connect(out.master);
    const at = Math.max(when, out.context.currentTime);
    source.start(at, this.offset);
    this.startedAt = at - this.offset;
    this.source = source;
    source.onended = () => {
      if (this.source !== source) return;
      this.source = null;
      this.wanted = false;
      this.offset = 0;
      this.onEnd();
    };
  }

  /** Stop and remember where it got to. */
  pause() {
    this.wanted = false;
    const out = audioOut();
    if (!this.source || !out) return;
    this.offset = Math.max(0, out.context.currentTime - this.startedAt);
    this.stop();
  }

  private stop() {
    const source = this.source;
    this.source = null;
    if (!source) return;
    source.onended = null;
    try {
      source.stop();
    } catch {
      // It had already finished.
    }
    source.disconnect();
  }
}
