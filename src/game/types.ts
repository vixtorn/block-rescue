export const BOARD_SIZE = 8;

export type PieceId = "L3" | "I2" | "I4";
export type GameStatus = "playing" | "won" | "lost";

export interface Position {
  readonly row: number;
  readonly col: number;
}

export interface PieceDefinition {
  readonly id: PieceId;
  readonly cells: readonly Position[];
}

export type BoardState = readonly (readonly boolean[])[];
