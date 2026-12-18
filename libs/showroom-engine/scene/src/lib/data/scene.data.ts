import { SceneHostOptions } from '../types/scene.interface';

export const DEFAULT_HOST: SceneHostOptions = { fov: 40, near: 0.05, far: 400, shadows: true, exposure: 1, transparent: false };
export const MAX_PIXEL_RATIO = 2;
export const MAX_FRAME_SECONDS = 0.05;
export const FLOOR_TILE_METERS = 2;
export const WALL_TILE_METERS = 2.5;
export const SKIRTING_METERS = 0.1;
export const ROOM_FLOOR = 'textures/floor';
export const ROOM_WALL = 'textures/wall';
export const ROOM_LIGHT = 'env/room.hdr';
export const STUDIO_LIGHT = 'env/studio.hdr';
