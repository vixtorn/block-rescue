import { describe, expect, it } from "vitest";
import { boardToRows, createLevel01Board, LEVEL_01_ROWS } from "../src/game/level01";
import original from "./fixtures/original-level.json";
import { PIECES } from "../src/game/pieces";

describe("Level 01", () => {
  it("is deterministic, 8×8, and has 43 occupied cells", () => {
    const board = createLevel01Board();
    expect(board).toHaveLength(8);
    expect(board.every(row => row.length === 8)).toBe(true);
    expect(boardToRows(board)).toEqual(LEVEL_01_ROWS);
    expect(board.flat().filter(Boolean)).toHaveLength(43);
  });
  it("has seven pieces whose area exactly fills the 21-cell opening", () => {
    expect(PIECES).toHaveLength(7);
    expect(new Set(PIECES.map(piece => piece.id)).size).toBe(7);
    expect(PIECES.reduce((total, piece) => total + piece.cells.length, 0)).toBe(21);
    expect(PIECES.map(piece => piece.cells.map(({row, col}) => [row, col]))).toEqual(original.pieces.slice(0, 7));
    for (const piece of PIECES) expect(new Set(piece.cells.map(({row, col}) => `${row},${col}`)).size).toBe(piece.cells.length);
  });
  it("preserves the original board and nine-piece queue for development", () => {
    expect(original.rows).toEqual(["########", "########", "#......#", "#.......", "#.......", "#.......", "########", "########"]);
    expect(original.rows.join("").split(".")).toHaveLength(28);
    expect(original.pieces).toEqual([
      [[0,0],[1,0],[1,1]], [[0,0],[0,1],[0,2]], [[0,0],[0,1],[1,0]],
      [[0,0],[0,1]], [[0,0],[0,1],[1,0],[1,1]], [[0,0],[1,0],[1,1]],
      [[0,0],[0,1],[0,2]], [[0,0],[0,1]], [[0,0],[0,1],[1,0],[1,1]],
    ]);
  });
});
