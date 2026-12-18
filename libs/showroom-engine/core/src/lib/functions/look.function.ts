import { ProductLook, RecolorLook } from '../types/stage.interface';

/** The look for one material: its own entry, else the `*` entry, else nothing. */
export function lookFor(look: ProductLook, material: string): RecolorLook {
  return look[material] ?? look['*'] ?? {};
}

/** Several looks layered, later ones winning per material and field. */
export function mergeLooks(...looks: ProductLook[]): ProductLook {
  const merged: ProductLook = {};
  for (const look of looks) for (const [material, value] of Object.entries(look)) merged[material] = { ...merged[material], ...value };
  return merged;
}
