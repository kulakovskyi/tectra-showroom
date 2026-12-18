import { StageOptions } from '../types/stage.interface';

export const DEFAULT_STAGE: StageOptions = {
  environment: 'env/studio.hdr',
  room: 'env/room.hdr',
  floor: 'textures/floor',
  wall: 'textures/wall',
  backdrop: ['#f3eee7', '#d9d0c4'],
  podium: '#ece5dc',
  autoRotate: true,
  interactive: true,
};
export const PRODUCT_SIZE = 2.2;
export const SWAP_SECONDS = 1.2;
export const AUTO_ROTATE_SPEED = 0.6;
export const PODIUM_RADIUS = 1.7;
export const PODIUM_HEIGHT = 0.12;
export const UNITS_PER_METER = 2;
