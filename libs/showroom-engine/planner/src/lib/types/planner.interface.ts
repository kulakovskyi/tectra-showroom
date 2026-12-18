/** A piece placed in the planned room: which product, where (metres from the middle), its turn in degrees and its real size. */
export interface PlacedPiece {
  key: string;
  product: string;
  url: string;
  meters: number;
  x: number;
  z: number;
  turn: number;
}

/** What the page hears from the planner. */
export interface PlannerEvents {
  select: (key: string | null) => void;
  move: (key: string, x: number, z: number) => void;
}

/** How the camera moves: around the room from above, or walking at eye level. */
export type PlannerView = 'orbit' | 'walk';

/** Keys held for walking. */
export interface WalkKeys {
  forward: boolean;
  back: boolean;
  left: boolean;
  right: boolean;
}
