import type { PieceDefinition, PieceId } from "./types";

function piece(id: PieceId, cells: readonly (readonly [number, number])[]): PieceDefinition {
  return { id, cells: cells.map(([row, col]) => ({ row, col })) };
}

export const PIECES: readonly PieceDefinition[] = [
  piece("P1", [[0,0],[1,0],[1,1]]),
  piece("P2", [[0,0],[0,1],[0,2]]),
  piece("P3", [[0,0],[0,1],[1,0]]),
  piece("P4", [[0,0],[0,1]]),
  piece("P5", [[0,0],[0,1],[1,0],[1,1]]),
  piece("P6", [[0,0],[1,0],[1,1]]),
  piece("P7", [[0,0],[0,1],[0,2]]),
  piece("P8", [[0,0],[0,1]]),
  piece("P9", [[0,0],[0,1],[1,0],[1,1]]),
];
export const PIECE_IDS: readonly PieceId[] = PIECES.map(({ id }) => id);
const BY_ID = new Map(PIECES.map(p => [p.id, p]));
export function getPiece(id: PieceId): PieceDefinition {
  const result = BY_ID.get(id);
  if (!result) throw new Error(`Unknown piece: ${id}`);
  return result;
}
