/** A saved plan: room size, hour and the pieces in it. */
export interface SavedPlan {
  width: number;
  depth: number;
  hour: number;
  pieces: { product: string; x: number; z: number; turn: number }[];
}
