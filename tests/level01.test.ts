import { describe, expect, it } from "vitest";
import { boardToRows, createLevel01Board, LEVEL_01_ROWS } from "../src/game/level01";
import { PIECES } from "../src/game/pieces";
import { BOARD_SIZE } from "../src/game/types";

describe("Level 01", () => {
  it("matches the deterministic 8×8 board from the GDD", () => {
    const board = createLevel01Board();

    expect(board).toHaveLength(BOARD_SIZE);
    expect(board.every((row) => row.length === BOARD_SIZE)).toBe(true);
    expect(boardToRows(board)).toEqual(LEVEL_01_ROWS);
  });

  it("defines the three fixed, unrotated pieces", () => {
    expect(PIECES).toEqual([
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
    ]);
  });
});
