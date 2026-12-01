import { describe, expect, it } from "vitest";
import { GridEngine } from "../src/game/GridEngine";
import { getPiece } from "../src/game/pieces";
import type { BoardState } from "../src/game/types";

function emptyBoard(): boolean[][] {
  return Array.from({ length: 8 }, () => Array<boolean>(8).fill(false));
}

describe("GridEngine", () => {
  it("rejects placements outside every board edge", () => {
    const grid = new GridEngine(emptyBoard());

    expect(grid.canPlace(getPiece("I4").cells, { row: 0, col: -1 })).toBe(false);
    expect(grid.canPlace(getPiece("L3").cells, { row: 7, col: 7 })).toBe(false);
    expect(grid.canPlace(getPiece("I2").cells, { row: 8, col: 0 })).toBe(false);
    expect(grid.canPlace(getPiece("I4").cells, { row: 0, col: 6 })).toBe(false);
  });

  it("rejects occupied-cell collisions without mutating the board", () => {
    const grid = new GridEngine();
    const before = grid.getBoard();
    const result = grid.placeAndClear(getPiece("I2"), { row: 1, col: 1 });

    expect(result).toEqual({ valid: false });
    expect(grid.getBoard()).toEqual(before);
  });

  it("places a valid piece into its target cells", () => {
    const grid = new GridEngine(emptyBoard());
    const result = grid.placeAndClear(getPiece("L3"), { row: 2, col: 3 });

    expect(result).toMatchObject({ valid: true, clearedRows: [], clearedColumns: [] });
    expect(grid.getBoard()[2]?.[3]).toBe(true);
    expect(grid.getBoard()[3]?.[3]).toBe(true);
    expect(grid.getBoard()[3]?.[4]).toBe(true);
  });

  it("clears a completed row", () => {
    const board = emptyBoard();
    board[0] = [false, false, true, true, true, true, true, true];
    const grid = new GridEngine(board);
    const result = grid.placeAndClear(getPiece("I2"), { row: 0, col: 0 });

    expect(result).toMatchObject({ valid: true, clearedRows: [0], clearedColumns: [] });
    expect(grid.getBoard()[0]).toEqual(Array<boolean>(8).fill(false));
  });

  it("detects and clears a row and both completed columns atomically", () => {
    const board = emptyBoard();
    board[0] = [false, false, true, true, true, true, true, true];
    for (let row = 1; row < 8; row += 1) {
      board[row]![0] = true;
      board[row]![1] = true;
    }
    const initialBoard: BoardState = board;
    const grid = new GridEngine(initialBoard);
    const result = grid.placeAndClear(getPiece("I2"), { row: 0, col: 0 });

    expect(result).toMatchObject({
      valid: true,
      clearedRows: [0],
      clearedColumns: [0, 1],
    });
    const clearedBoard = grid.getBoard();
    expect(clearedBoard.every((row) => row[0] === false && row[1] === false)).toBe(true);
    expect(clearedBoard[0]).toEqual(Array<boolean>(8).fill(false));
  });

  it("rejects a board that is not exactly 8×8", () => {
    expect(() => new GridEngine([[false]])).toThrow("Board must be 8×8");
  });
});
