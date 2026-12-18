import * as THREE from 'three';

/** How a scene host sets up its renderer and camera. */
export interface SceneHostOptions {
  fov: number;
  near: number;
  far: number;
  shadows: boolean;
  exposure: number;
  transparent: boolean;
}

/** The three texture maps of a floor or wall surface. */
export interface Surface {
  color: THREE.Texture;
  normal: THREE.Texture;
  rough: THREE.Texture;
}

/** A room shell: floor, walls with an optional window opening, skirting and a soft fill light. */
export interface RoomShell {
  group: THREE.Group;
  floor: THREE.Mesh;
  walls: THREE.Mesh[];
  window: THREE.Mesh | null;
}

/** Size of a room in metres and the wall that gets a window. */
export interface RoomSpec {
  width: number;
  depth: number;
  height: number;
  window?: { wall: 'back' | 'left' | 'right'; width: number; height: number; sill: number };
}
