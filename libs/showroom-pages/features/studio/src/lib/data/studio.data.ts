import { notes, steps } from '../functions/pattern.function';
import { Preset } from '../types/studio.interface';

const MIX = { kick: 0.9, snare: 0.7, hat: 0.45, clap: 0.6, bass: 0.75, lead: 0.55 };

export const PRESETS: Preset[] = [
  {
    id: 'lofi',
    name: 'Lo-fi evening',
    pattern: {
      tempo: 84,
      swing: 0.55,
      root: 2,
      drums: {
        kick: steps('x......x..x.....'),
        snare: steps('....x.......x...'),
        hat: steps('x.x.x.x.x.x.x.xx'),
        clap: steps('................'),
      },
      bass: notes('0......0..3.....'),
      lead: notes('..4...6...5.4...'),
      mix: { ...MIX, hat: 0.35 },
      delay: 0.45,
      reverb: 0.55,
      cutoff: 0.62,
    },
  },
  {
    id: 'house',
    name: 'Deep house',
    pattern: {
      tempo: 122,
      swing: 0.15,
      root: 5,
      drums: {
        kick: steps('x...x...x...x...'),
        snare: steps('................'),
        hat: steps('..x...x...x...x.'),
        clap: steps('....x.......x...'),
      },
      bass: notes('..0...0...0..3.2'),
      lead: notes('4.....5.....7...'),
      mix: MIX,
      delay: 0.35,
      reverb: 0.35,
      cutoff: 0.8,
    },
  },
  {
    id: 'synthwave',
    name: 'Night drive',
    pattern: {
      tempo: 104,
      swing: 0,
      root: 9,
      drums: {
        kick: steps('x.......x.......'),
        snare: steps('....x.......x...'),
        hat: steps('xxxxxxxxxxxxxxxx'),
        clap: steps('............x...'),
      },
      bass: notes('0.0.0.0.3.3.2.2.'),
      lead: notes('7...5...4...5.6.'),
      mix: { ...MIX, hat: 0.3, lead: 0.6 },
      delay: 0.55,
      reverb: 0.5,
      cutoff: 0.72,
    },
  },
  {
    id: 'empty',
    name: 'Empty',
    pattern: {
      tempo: 110,
      swing: 0,
      root: 0,
      drums: { kick: steps(''), snare: steps(''), hat: steps(''), clap: steps('') },
      bass: notes(''),
      lead: notes(''),
      mix: MIX,
      delay: 0.3,
      reverb: 0.3,
      cutoff: 0.8,
    },
  },
];

export const DRUM_ROWS = [
  { voice: 'kick' as const, label: 'Kick' },
  { voice: 'snare' as const, label: 'Snare' },
  { voice: 'hat' as const, label: 'Hat' },
  { voice: 'clap' as const, label: 'Clap' },
];
export const SYNTHS = [
  { value: 'bass', label: 'Bass' },
  { value: 'lead', label: 'Lead' },
];
export const KEYS = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'].map((label, value) => ({
  label: `${label} minor`,
  value,
}));
export const MIX_ROWS = [
  { voice: 'kick' as const, label: 'Kick' },
  { voice: 'snare' as const, label: 'Snare' },
  { voice: 'hat' as const, label: 'Hat' },
  { voice: 'clap' as const, label: 'Clap' },
  { voice: 'bass' as const, label: 'Bass' },
  { voice: 'lead' as const, label: 'Lead' },
];
export const BEAT_KEY = 'showroom.beat';
export const BEAT_HASH = 'beat=';
export const NOTE_NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
