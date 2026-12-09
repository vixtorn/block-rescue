export const BOARD_SIZE = 8;

export type PieceId = "P1" | "P2" | "P3" | "P4" | "P5" | "P6" | "P7" | "P8" | "P9";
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
