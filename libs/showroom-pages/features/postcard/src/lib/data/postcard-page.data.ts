import type { CardSpec } from '@showroom-engine/postcard';

export const THEME_CHOICES = [
  { id: 'winter', name: 'Winter evening', swatch: ['#0d1a3a', '#3b5a8c'] },
  { id: 'birthday', name: 'Birthday', swatch: ['#5b2a4a', '#f2a65a'] },
  { id: 'spring', name: 'Spring', swatch: ['#a9d3e8', '#fbe3ea'] },
  { id: 'night', name: 'Summer night', swatch: ['#0a0f1f', '#22324a'] },
];
export const PARTICLE_CHOICES = [
  { value: 'snow', label: 'Snow' },
  { value: 'petals', label: 'Petals' },
  { value: 'confetti', label: 'Confetti' },
  { value: 'fireflies', label: 'Fireflies' },
];
export const PROP_CHOICES = [
  { id: 'cake', name: 'Cake' },
  { id: 'candles', name: 'Candles' },
  { id: 'candlestick', name: 'Candlestick' },
  { id: 'vase', name: 'Vase' },
  { id: 'brass-vase', name: 'Brass vase' },
  { id: 'plant', name: 'Plant' },
  { id: 'lamp', name: 'Oil lamp' },
  { id: 'clock', name: 'Clock' },
];
export const MAX_PROPS = 3;
export const MESSAGE_LIMIT = 160;
export const CARD_HASH = 'card=';
export const DEFAULT_CARD: CardSpec = {
  theme: 'winter',
  particles: 'snow',
  props: ['candles', 'plant'],
  to: 'Dear Mara,',
  message: 'Happy holidays! May the coming year be slow, warm and full of good light.',
  from: 'Alex',
};
