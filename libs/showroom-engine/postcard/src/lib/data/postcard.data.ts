import { CardProp, CardTheme } from '../types/postcard.interface';

export const THEMES: CardTheme[] = [
  {
    id: 'winter',
    name: 'Winter evening',
    sky: ['#0d1a3a', '#3b5a8c'],
    table: '#e9eef5',
    light: '#cfe0ff',
    lightIntensity: 1.1,
    particles: 'snow',
    paper: '#fbf8f2',
    ink: '#1d2a44',
  },
  {
    id: 'birthday',
    name: 'Birthday',
    sky: ['#5b2a4a', '#f2a65a'],
    table: '#f4e6d6',
    light: '#ffd9a8',
    lightIntensity: 1.4,
    particles: 'confetti',
    paper: '#fffaf2',
    ink: '#5b2a4a',
  },
  {
    id: 'spring',
    name: 'Spring',
    sky: ['#a9d3e8', '#fbe3ea'],
    table: '#f6efe6',
    light: '#fff4e6',
    lightIntensity: 1.6,
    particles: 'petals',
    paper: '#fffdf8',
    ink: '#3d5a46',
  },
  {
    id: 'night',
    name: 'Summer night',
    sky: ['#0a0f1f', '#22324a'],
    table: '#2a2622',
    light: '#ffb86b',
    lightIntensity: 0.8,
    particles: 'fireflies',
    paper: '#f6efe2',
    ink: '#2a2622',
  },
];

export const CARD_PROPS: CardProp[] = [
  { id: 'cake', name: 'Cake', url: 'models/cake.glb', meters: 0.26 },
  { id: 'candles', name: 'Candles', url: 'models/candles.glb', meters: 0.4 },
  { id: 'candlestick', name: 'Candlestick', url: 'models/candlestick.glb', meters: 0.42 },
  { id: 'vase', name: 'Vase', url: 'models/vase.glb', meters: 0.28 },
  { id: 'brass-vase', name: 'Brass vase', url: 'models/brass-vase.glb', meters: 0.34 },
  { id: 'plant', name: 'Plant', url: 'models/decor-plant.glb', meters: 0.36 },
  { id: 'lamp', name: 'Oil lamp', url: 'models/oil-lamp.glb', meters: 0.4 },
  { id: 'clock', name: 'Clock', url: 'models/mantel-clock.glb', meters: 0.36 },
];

export const PROP_SPOTS: [number, number][] = [
  [-0.5, 0.12],
  [0.52, 0.02],
  [-0.22, -0.32],
];
export const PARTICLE_COUNT = 900;
export const CARD_SIZE = { width: 0.34, height: 0.46 };
export const OPEN_SECONDS = 2.2;
