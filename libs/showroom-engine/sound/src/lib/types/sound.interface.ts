/** The four drum voices. */
export type DrumVoice = 'kick' | 'snare' | 'hat' | 'clap';

/** A whole song loop: drums on/off per step, bass and lead notes per step (index in the scale, or null), and the mix. */
export interface Pattern {
  tempo: number;
  swing: number;
  root: number;
  drums: Record<DrumVoice, boolean[]>;
  bass: (number | null)[];
  lead: (number | null)[];
  mix: Record<DrumVoice | 'bass' | 'lead', number>;
  delay: number;
  reverb: number;
  cutoff: number;
}

/** What the visualizer hears on every hit. */
export interface SoundHit {
  voice: DrumVoice | 'bass' | 'lead';
  energy: number;
}
