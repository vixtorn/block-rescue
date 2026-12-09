import { describe, expect, it } from "vitest";
import { boardToRows, createLevel01Board, LEVEL_01_ROWS } from "../src/game/level01";
import { PIECES } from "../src/game/pieces";

describe("Level 01", () => {
  it("is deterministic, 8×8, and has 37 occupied cells", () => {
    const board = createLevel01Board();
    expect(board).toHaveLength(8);
    expect(board.every(row => row.length === 8)).toBe(true);
    expect(boardToRows(board)).toEqual(LEVEL_01_ROWS);
    expect(board.flat().filter(Boolean)).toHaveLength(37);
  });
  it("has nine pieces whose area exactly fills the 27-cell opening", () => {
    expect(PIECES).toHaveLength(9);
    expect(PIECES.reduce((total, piece) => total + piece.cells.length, 0)).toBe(27);
  });
});
