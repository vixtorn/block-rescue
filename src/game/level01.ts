import { BOARD_SIZE, type BoardState } from "./types";

export const LEVEL_01_ROWS = [
  ".##..#..",
  "..#.##..",
  "########",
  "...##.##",
  "#####..#",
  "...#####",
  "########",
  "..######",
] as const;

export function createLevel01Board(): boolean[][] {
  if (LEVEL_01_ROWS.length !== BOARD_SIZE) {
    throw new Error(`Level 01 must have ${BOARD_SIZE} rows`);
  }

  return LEVEL_01_ROWS.map((row, rowIndex) => {
    if (row.length !== BOARD_SIZE || /[^.#]/.test(row)) {
      throw new Error(`Invalid Level 01 row at index ${rowIndex}`);
    }
    return Array.from(row, (cell) => cell === "#");
  });
}

export function boardToRows(board: BoardState): string[] {
  return board.map((row) => row.map((cell) => (cell ? "#" : ".")).join(""));
}
