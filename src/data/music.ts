// The songs on the music player's discs, one per disc, in the order the discs lie on the sheet.
// Eklavya picks the real songs later. Until then each disc plays a test tune made in code, and the
// names are placeholders so nothing reads as a real credit.

import type { TestTune } from '../scripts/sound/test-tunes';

export interface Track {
  title: string;
  artist: string;
  /** An audio file, once there is one. Without it the disc plays its test tune. */
  src?: string;
  tune: TestTune;
}

export const TRACKS: Track[] = [
  {
    title: 'Test tune 1',
    artist: '[Artist]',
    tune: { tempo: 92, root: 57, scale: 'major', chords: [0, 5, 3, 4], wave: 'triangle' },
  },
  {
    title: 'Test tune 2',
    artist: '[Artist]',
    tune: { tempo: 78, root: 52, scale: 'minor', chords: [0, 3, 5, 4], wave: 'sine' },
  },
  {
    title: 'Test tune 3',
    artist: '[Artist]',
    tune: { tempo: 110, root: 60, scale: 'major', chords: [0, 4, 5, 3], wave: 'square' },
  },
  {
    title: 'Test tune 4',
    artist: '[Artist]',
    tune: { tempo: 84, root: 55, scale: 'dorian', chords: [0, 3, 0, 6], wave: 'sawtooth' },
  },
];
