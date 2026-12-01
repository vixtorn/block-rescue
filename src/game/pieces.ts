import type { PieceDefinition, PieceId } from "./types";

export const PIECES: readonly PieceDefinition[] = [
  {
    id: "L3",
    cells: [
      { row: 0, col: 0 },
      { row: 1, col: 0 },
      { row: 1, col: 1 },
    ],
  },
  {
    id: "I2",
    cells: [
      { row: 0, col: 0 },
      { row: 0, col: 1 },
    ],
  },
  {
    id: "I4",
    cells: [
      { row: 0, col: 0 },
      { row: 0, col: 1 },
      { row: 0, col: 2 },
      { row: 0, col: 3 },
    ],
  },
];

export const PIECE_IDS: readonly PieceId[] = ["L3", "I2", "I4"];

const PIECE_BY_ID = new Map(PIECES.map((piece) => [piece.id, piece]));

export function getPiece(pieceId: PieceId): PieceDefinition {
  const piece = PIECE_BY_ID.get(pieceId);
  if (!piece) {
    throw new Error(`Unknown piece: ${pieceId}`);
  }
  return piece;
}
