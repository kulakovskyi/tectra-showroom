/** How one material of a product is recoloured: hue turn, saturation and brightness scale, and a tint, applied only to texels whose saturation falls in a range (so metal and black parts stay as they are) with `below` only to texels darker than a brightness, and with `saturationBelow` only to texels less saturated than a limit (so a wooden shell keeps its colour next to leather of a similar hue). `gain` sets how bright a tint comes out of the texel's light: raise it to tint black leather a lighter colour. */
export interface RecolorLook {
  hue?: number;
  saturation?: number;
  value?: number;
  tint?: string;
  tintAmount?: number;
  range?: [number, number];
  below?: [number, number];
  saturationBelow?: [number, number];
  gain?: number;
}

/** The recolouring of a whole product, by material name; `*` applies to every material. */
export type ProductLook = Record<string, RecolorLook>;

/** A point on a product, in fractions of its bounding box (0..1 on each axis), with a short story. */
export interface HotspotSpec {
  at: [number, number, number];
  title: string;
  text: string;
}

/** Where a point of the scene lands on the canvas, in CSS pixels. */
export interface ScreenPoint {
  x: number;
  y: number;
  visible: boolean;
}

/** Where the product stands: a photo studio with a podium, or a real room (the HDRI projected on the floor) at real size. */
export type StageMode = 'studio' | 'room';

/** Look of the stage around the product. */
export interface StageOptions {
  environment: string;
  room: string;
  floor: string;
  wall: string;
  backdrop: [string, string];
  podium: string;
  autoRotate: boolean;
  interactive: boolean;
}

/** Callbacks the stage sends to the page. */
export interface StageEvents {
  loading(progress: number): void;
  shown(): void;
}

/** Where the product sits in the frame: a horizontal and vertical shift in fractions of the canvas, and how far the camera stands (1 = snug). */
export interface StageFraming {
  x: number;
  y: number;
  distance: number;
}

/** One product in a composed room shot: its model, colours, place on the floor (metres), turn (degrees) and real size (largest side, metres). */
export interface LookItem {
  url: string;
  look: ProductLook;
  at: [number, number];
  turn: number;
  meters: number;
}

/** A rendered room shot and where each item's dot goes, in fractions of the picture. */
export interface LookShot {
  image: string;
  points: { x: number; y: number }[];
}
