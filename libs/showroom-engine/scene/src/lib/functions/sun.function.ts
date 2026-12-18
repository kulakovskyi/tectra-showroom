import * as THREE from 'three';

/** Direction to the sun for an hour of the day (0–24): up at noon, below the horizon at night, rising in the east. */
export function sunDirection(hour: number, target = new THREE.Vector3()): THREE.Vector3 {
  const angle = ((hour - 6) / 12) * Math.PI;
  return target.set(Math.cos(angle) * 0.8, Math.sin(angle), 0.45).normalize();
}

/** How much daylight there is at an hour of the day, 0 at night to 1 at noon. */
export function daylight(hour: number): number {
  return THREE.MathUtils.smoothstep(Math.sin(((hour - 6) / 12) * Math.PI), -0.08, 0.35);
}

/** Warm light colour near sunrise and sunset, white at noon, blue at night. */
export function sunColor(hour: number, target = new THREE.Color()): THREE.Color {
  const day = daylight(hour);
  const height = Math.max(0, Math.sin(((hour - 6) / 12) * Math.PI));
  if (day < 0.05) return target.set('#7d8fd6');
  return target.set('#ff9a52').lerp(new THREE.Color('#fff6ea'), THREE.MathUtils.smoothstep(height, 0, 0.55));
}
