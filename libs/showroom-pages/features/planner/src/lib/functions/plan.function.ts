import { SavedPlan } from '../types/planner-page.interface';

/** Packs a plan into a short string for the address. */
export function encodePlan(plan: SavedPlan): string {
  const compact = [
    plan.width,
    plan.depth,
    plan.hour,
    plan.pieces.map((piece) => [piece.product, +piece.x.toFixed(2), +piece.z.toFixed(2), Math.round(piece.turn)]),
  ];
  return btoa(encodeURIComponent(JSON.stringify(compact)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

/** Reads a plan packed by `encodePlan`, or null when it is not one. */
export function decodePlan(text: string): SavedPlan | null {
  try {
    const json = decodeURIComponent(atob(text.replace(/-/g, '+').replace(/_/g, '/')));
    const [width, depth, hour, pieces] = JSON.parse(json) as [number, number, number, [string, number, number, number][]];
    if (![width, depth, hour].every((value) => typeof value === 'number') || !Array.isArray(pieces)) return null;
    return { width, depth, hour, pieces: pieces.map(([product, x, z, turn]) => ({ product: String(product), x: +x, z: +z, turn: +turn })) };
  } catch {
    return null;
  }
}
