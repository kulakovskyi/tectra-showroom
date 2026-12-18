import type { Pattern } from '@showroom-engine/sound';

/** A named starting groove. */
export interface Preset {
  id: string;
  name: string;
  pattern: Pattern;
}
