import { SCALE } from '../data/sound.data';

/** Frequency of a MIDI note. */
export function midiToHz(note: number): number {
  return 440 * Math.pow(2, (note - 69) / 12);
}

/** MIDI note of a row in the minor pentatonic scale above a root. */
export function scaleNote(base: number, root: number, row: number): number {
  return base + root + SCALE[Math.max(0, Math.min(SCALE.length - 1, row))];
}
