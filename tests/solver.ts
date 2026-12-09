import { GameSession } from "../src/game/GameSession";
import type { PieceId, Position } from "../src/game/types";

export interface Move { readonly id: PieceId; readonly row: number; readonly col: number }

// Development-only search: each branch is replayed through the real session, including its tray queue.
export function solve(wanted: "won" | "lost"): Move[] | null {
  const seen = new Set<string>();
  const hints: readonly Move[] = [
    { id: "P1", row: 2, col: 1 }, { id: "P2", row: 2, col: 2 },
    { id: "P3", row: 2, col: 5 }, { id: "P4", row: 3, col: 3 },
    { id: "P5", row: 3, col: 6 }, { id: "P6", row: 4, col: 3 },
    { id: "P7", row: 5, col: 5 }, { id: "P8", row: 4, col: 4 },
    { id: "P9", row: 4, col: 1 },
  ];
  function search(path: Move[]): Move[] | null {
    const session = new GameSession();
    for (const move of path) if (!session.placePiece(move.id, move).accepted) return null;
    if (session.status === wanted) return path;
    if (session.status !== "playing") return null;
    const key = session.getBoard().map(row => row.map(v => v ? "1" : "0").join("")).join("") + session.remainingPieceIds.join(",") + session.queuedPieceIds.join(",");
    if (seen.has(key)) return null;
    seen.add(key);
    const hint = wanted === "won" ? hints[path.length] : undefined;
    if (hint && session.canPlacePiece(hint.id, hint)) {
      const found = search([...path, hint]);
      if (found) return found;
    }
    for (const id of session.remainingPieceIds) {
      for (let row = 0; row < 8; row++) for (let col = 0; col < 8; col++) {
        const anchor: Position = { row, col };
        if (!session.canPlacePiece(id, anchor)) continue;
        const found = search([...path, { id, row, col }]);
        if (found) return found;
      }
    }
    return null;
  }
  return search([]);
}
