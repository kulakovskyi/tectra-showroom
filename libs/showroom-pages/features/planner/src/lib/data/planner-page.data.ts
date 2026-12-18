import { SavedPlan } from '../types/planner-page.interface';

export const PLAN_KEY = 'showroom.plan';
export const PLAN_HASH = 'plan=';
export const STARTER_PLAN: SavedPlan = {
  width: 5.2,
  depth: 4.2,
  hour: 15,
  pieces: [
    { product: 'sofa', x: 0, z: -1.45, turn: 0 },
    { product: 'coffee-table', x: 0, z: -0.25, turn: 0 },
    { product: 'lounge-chair', x: 1.55, z: 0.3, turn: -60 },
    { product: 'side-table', x: -1.6, z: -1.55, turn: 0 },
    { product: 'ottoman', x: -1.3, z: 0.55, turn: 20 },
    { product: 'succulent', x: 0.25, z: -0.25, turn: 0 },
  ],
};
export const ROOM_LIMITS = { min: 2.5, max: 9, step: 0.1 };
export const TURN_STEP = 15;
export const VIEWS = [
  { value: 'orbit', label: 'Plan', icon: 'th-large' },
  { value: 'walk', label: 'Walk', icon: 'user' },
];
export const WALK_KEYS: Record<string, 'forward' | 'back' | 'left' | 'right'> = {
  KeyW: 'forward',
  ArrowUp: 'forward',
  KeyS: 'back',
  ArrowDown: 'back',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
};
