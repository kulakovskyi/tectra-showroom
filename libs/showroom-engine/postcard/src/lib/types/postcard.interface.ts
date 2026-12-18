/** Falling particles of a card. */
export type Particles = 'snow' | 'petals' | 'confetti' | 'fireflies';

/** Look of a card scene: sky, table, light and its default particles. */
export interface CardTheme {
  id: string;
  name: string;
  sky: [string, string];
  table: string;
  light: string;
  lightIntensity: number;
  particles: Particles;
  paper: string;
  ink: string;
}

/** A decoration on the table: model, real size (largest side, metres) and place. */
export interface CardProp {
  id: string;
  name: string;
  url: string;
  meters: number;
}

/** Everything a card holds. */
export interface CardSpec {
  theme: string;
  particles: Particles;
  props: string[];
  to: string;
  message: string;
  from: string;
}
