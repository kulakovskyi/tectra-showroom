import type { DrumVoice, Pattern } from '@showroom-engine/sound';

/** Sixteen steps from a string like "x...x...": x is on, anything else off. */
export function steps(text: string): boolean[] {
  return Array.from({ length: 16 }, (_, i) => text[i] === 'x');
}

/** Sixteen notes from a string: digits are rows of the scale, dots are rests. */
export function notes(text: string): (number | null)[] {
  return Array.from({ length: 16 }, (_, i) => (/[0-9]/.test(text[i] ?? '') ? Number(text[i]) : null));
}

/** Packs a pattern into a short string for the address. */
export function encodePattern(pattern: Pattern): string {
  const drums = (['kick', 'snare', 'hat', 'clap'] as DrumVoice[]).map((voice) =>
    pattern.drums[voice].map((on) => (on ? 'x' : '.')).join(''),
  );
  const line = (list: (number | null)[]) => list.map((note) => (note === null ? '.' : String(note))).join('');
  const compact = [
    pattern.tempo,
    +pattern.swing.toFixed(2),
    pattern.root,
    drums,
    line(pattern.bass),
    line(pattern.lead),
    pattern.mix,
    +pattern.delay.toFixed(2),
    +pattern.reverb.toFixed(2),
    +pattern.cutoff.toFixed(2),
  ];
  return btoa(JSON.stringify(compact)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** Reads a pattern packed by `encodePattern`, or null. */
export function decodePattern(text: string): Pattern | null {
  try {
    const [tempo, swing, root, drums, bass, lead, mix, delay, reverb, cutoff] = JSON.parse(
      atob(text.replace(/-/g, '+').replace(/_/g, '/')),
    ) as [number, number, number, string[], string, string, Pattern['mix'], number, number, number];
    return {
      tempo,
      swing,
      root,
      drums: { kick: steps(drums[0]), snare: steps(drums[1]), hat: steps(drums[2]), clap: steps(drums[3]) },
      bass: notes(bass),
      lead: notes(lead),
      mix,
      delay,
      reverb,
      cutoff,
    };
  } catch {
    return null;
  }
}
