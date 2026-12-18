import * as THREE from 'three';
import { RECOLOR_FRAGMENT, RECOLOR_PARS, RecolorLook } from '@showroom-engine/core';
import { DEFAULT_GAIN } from '../data/stage-tuning.data';
import { RecolorGoal, RecolorUniforms } from '../types/stage-internal.interface';

/** Gives a material live recolour uniforms (hue, saturation, brightness, tint, saturation range) and returns them. */
export function makeRecolorable(material: THREE.MeshStandardMaterial): RecolorUniforms {
  const uniforms: RecolorUniforms = {
    uRecolor: { value: new THREE.Vector3(0, 1, 1) },
    uRecolorTint: { value: new THREE.Vector4(1, 1, 1, 0) },
    uRecolorRange: { value: new THREE.Vector2(-1, -0.5) },
    uRecolorBelow: { value: new THREE.Vector2(2, 3) },
    uRecolorSaturationBelow: { value: new THREE.Vector2(2, 3) },
    uRecolorGain: { value: DEFAULT_GAIN },
  };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${RECOLOR_PARS}`)
      .replace('#include <map_fragment>', RECOLOR_FRAGMENT);
  };
  material.customProgramCacheKey = () => 'showroom-recolor';
  return uniforms;
}

/** The uniform values a look stands for. */
export function lookTarget(look: RecolorLook): RecolorGoal {
  const tint = new THREE.Color(look.tint ?? '#ffffff');
  const active = look.hue !== undefined || look.saturation !== undefined || look.value !== undefined || (look.tintAmount ?? 0) > 0;
  return {
    recolor: new THREE.Vector3(look.hue ?? 0, look.saturation ?? 1, look.value ?? 1),
    tint: new THREE.Vector4(tint.r, tint.g, tint.b, look.tintAmount ?? 0),
    range: active ? new THREE.Vector2(...(look.range ?? [-1, -0.5])) : new THREE.Vector2(-1, -0.5),
    below: new THREE.Vector2(...(look.below ?? [2, 3])),
    saturationBelow: new THREE.Vector2(...(look.saturationBelow ?? [2, 3])),
    gain: look.gain ?? DEFAULT_GAIN,
  };
}
