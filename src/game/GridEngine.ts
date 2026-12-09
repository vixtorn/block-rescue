import { createLevel01Board } from "./level01";
import type { BoardState, PieceDefinition, Position } from "./types";
import { BOARD_SIZE } from "./types";

export type PlacementResult =
  | { readonly valid: false }
  | {
      readonly valid: true;
      readonly placedCells: readonly Position[];
      readonly clearedRows: readonly number[];
      readonly clearedColumns: readonly number[];
    };

export class GridEngine {
  private readonly initialBoard: boolean[][];
  private cells: boolean[][];

  constructor(initialBoard: BoardState = createLevel01Board()) {
    this.initialBoard = copyAndValidateBoard(initialBoard);
    this.cells = copyBoard(this.initialBoard);
  }

  getBoard(): boolean[][] {
    return copyBoard(this.cells);
  }

  reset(): void {
    this.cells = copyBoard(this.initialBoard);
  }

  canPlace(shape: PieceDefinition["cells"], anchor: Position): boolean {
    if (shape.length === 0) {
      return false;
    }

    return shape.every(({ row, col }) => {
      const targetRow = anchor.row + row;
      const targetCol = anchor.col + col;
      return (
        Number.isInteger(targetRow) &&
        Number.isInteger(targetCol) &&
        targetRow >= 0 &&
        targetRow < BOARD_SIZE &&
        targetCol >= 0 &&
        targetCol < BOARD_SIZE &&
        this.cells[targetRow]?.[targetCol] === false
      );
    });
  }

  hasAnyPlacement(shape: PieceDefinition["cells"]): boolean {
    for (let row = 0; row < BOARD_SIZE; row += 1) {
      for (let col = 0; col < BOARD_SIZE; col += 1) {
        if (this.canPlace(shape, { row, col })) {
          return true;
        }
      }
    }
    return false;
  }

  place(piece: PieceDefinition, anchor: Position): boolean {
    if (!this.canPlace(piece.cells, anchor)) return false;
    for (const cell of piece.cells) this.cells[anchor.row + cell.row]![anchor.col + cell.col] = true;
    return true;
  }

  placeAndClear(piece: PieceDefinition, anchor: Position): PlacementResult {
    if (!this.canPlace(piece.cells, anchor)) {
      return { valid: false };
    }

    const placedCells = piece.cells.map(({ row, col }) => ({
      row: anchor.row + row,
      col: anchor.col + col,
    }));
    for (const { row, col } of placedCells) {
      this.cells[row]![col] = true;
    }

    // Collect every completed line before clearing any of them.
    const clearedRows = this.cells.flatMap((line, row) =>
      line.every(Boolean) ? [row] : [],
    );
    const clearedColumns = Array.from({ length: BOARD_SIZE }, (_, col) => col).filter(
      (col) => this.cells.every((line) => line[col] === true),
    );

    // A set makes intersections a single state update even when both axes clear.
    const cellsToClear = new Set<number>();
    for (const row of clearedRows) {
      for (let col = 0; col < BOARD_SIZE; col += 1) {
        cellsToClear.add(row * BOARD_SIZE + col);
      }
    }
    for (const col of clearedColumns) {
      for (let row = 0; row < BOARD_SIZE; row += 1) {
        cellsToClear.add(row * BOARD_SIZE + col);
      }
    }
    for (const cell of cellsToClear) {
      const row = Math.floor(cell / BOARD_SIZE);
      const col = cell % BOARD_SIZE;
      this.cells[row]![col] = false;
    }

    return { valid: true, placedCells, clearedRows, clearedColumns };
  }
}

function copyAndValidateBoard(board: BoardState): boolean[][] {
  if (board.length !== BOARD_SIZE || board.some((row) => row.length !== BOARD_SIZE)) {
    throw new Error(`Board must be ${BOARD_SIZE}×${BOARD_SIZE}`);
  }
  return copyBoard(board);
}

function copyBoard(board: BoardState): boolean[][] {
  return board.map((row) => [...row]);
}
