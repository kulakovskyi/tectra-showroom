import * as THREE from 'three';

/** Live recolour uniforms of one material. */
export interface RecolorUniforms {
  uRecolor: { value: THREE.Vector3 };
  uRecolorTint: { value: THREE.Vector4 };
  uRecolorRange: { value: THREE.Vector2 };
  uRecolorBelow: { value: THREE.Vector2 };
  uRecolorSaturationBelow: { value: THREE.Vector2 };
  uRecolorGain: { value: number };
}

/** Where a material's recolour uniforms are easing to. */
export interface RecolorGoal {
  recolor: THREE.Vector3;
  tint: THREE.Vector4;
  range: THREE.Vector2;
  below: THREE.Vector2;
  saturationBelow: THREE.Vector2;
  gain: number;
}

/** One recolourable material of a staged product. */
export interface StagedMaterial {
  name: string;
  uniforms: RecolorUniforms;
  goal: RecolorGoal | null;
}

/** A product on the stage: its model, the recolourable materials by name and its size. */
export interface StagedProduct {
  url: string;
  root: THREE.Group;
  materials: StagedMaterial[];
  box: THREE.Box3;
}

export interface RoomSurface {
  color: THREE.Texture;
  normal: THREE.Texture;
  rough: THREE.Texture;
}

export interface RoomSet {
  group: THREE.Group;
  environment: THREE.Texture;
}
