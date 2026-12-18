import { RoomProp } from '../types/focus.interface';

export const FOCUS_ROOM = { width: 4.2, depth: 3.8, height: 2.7, window: { wall: 'back' as const, width: 2.2, height: 1.45, sill: 0.95 } };
export const DESK_AT: [number, number, number] = [0, 0, -1.45];
export const DESK_METERS = 1.4;
export const PROPS: RoomProp[] = [
  { url: 'models/work-chair.glb', meters: 0.95, at: [0.15, 0, -0.75], turn: 170 },
  { url: 'models/laptop.glb', meters: 0.36, at: [-0.1, 0, -1.5], turn: 0, onDesk: true },
  { url: 'models/desk-lamp.glb', meters: 0.5, at: [0.5, 0, -1.62], turn: -35, onDesk: true },
  { url: 'models/alarm-clock.glb', meters: 0.12, at: [-0.52, 0, -1.6], turn: 20, onDesk: true },
  { url: 'models/notebook.glb', meters: 0.3, at: [0.28, 0, -1.4], turn: 12, onDesk: true },
  { url: 'models/bookshelf.glb', meters: 1.8, at: [-1.86, 0, -0.4], turn: 90 },
  { url: 'models/decor-plant.glb', meters: 0.9, at: [1.7, 0, -1.55], turn: 30 },
  { url: 'models/rocking-chair.glb', meters: 1.05, at: [1.35, 0, 0.55], turn: -130 },
  { url: 'models/decor-painting.glb', meters: 0.8, at: [1.99, 1.45, -0.2], turn: -90 },
];
export const SILL_PLANTS = ['models/succulent.glb', 'models/decor-plant.glb'];
export const SILL_SLOTS = 7;
export const LAMP_COLOR = '#ffc57a';
export const RAIN_SKY = { day: ['#9fb4c8', '#d6dde3'], dusk: ['#3b3f63', '#c98a6a'], night: ['#0b1022', '#1d2742'] };
