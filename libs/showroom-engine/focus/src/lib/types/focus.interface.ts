/** A piece of furniture or decor in the focus room: model, real size (largest side, metres), place and turn. */
export interface RoomProp {
  url: string;
  meters: number;
  at: [number, number, number];
  turn: number;
  onDesk?: boolean;
}
