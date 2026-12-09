import { GridEngine } from "./GridEngine";
import { createLevel01Board } from "./level01";
import { getPiece, PIECE_IDS } from "./pieces";
import type { BoardState, GameStatus, PieceId, Position } from "./types";

export type MoveResult =
  | { readonly accepted: false; readonly reason: "game_over" | "piece_unavailable" | "invalid_placement" }
  | { readonly accepted: true; readonly pieceId: PieceId; readonly placedCells: readonly Position[]; readonly completedRows: readonly number[];
      readonly occupiedCells: number; readonly progress: number; readonly status: GameStatus };

export class GameSession {
  private readonly grid: GridEngine;
  private readonly initialCount: number;
  private available: PieceId[] = PIECE_IDS.slice(0, 3);
  private nextIndex = 3;
  private currentStatus: GameStatus = "playing";

  constructor(initialBoard: BoardState = createLevel01Board()) {
    this.grid = new GridEngine(initialBoard);
    this.initialCount = this.countOccupied();
  }
  get status(): GameStatus { return this.currentStatus; }
  get initialOccupiedCells(): number { return this.initialCount; }
  get occupiedCells(): number { return this.countOccupied(); }
  get progress(): number { return (this.occupiedCells - this.initialCount) / (64 - this.initialCount); }
  get remainingPieceIds(): PieceId[] { return [...this.available]; }
  get queuedPieceIds(): PieceId[] { return PIECE_IDS.slice(this.nextIndex); }
  getBoard(): boolean[][] { return this.grid.getBoard(); }
  reset(): void {
    this.grid.reset(); this.available = PIECE_IDS.slice(0, 3); this.nextIndex = 3; this.currentStatus = "playing";
  }
  canPlacePiece(id: PieceId, anchor: Position): boolean {
    return this.status === "playing" && this.available.includes(id) && this.grid.canPlace(getPiece(id).cells, anchor);
  }
  placePiece(id: PieceId, anchor: Position): MoveResult {
    if (this.status !== "playing") return { accepted: false, reason: "game_over" };
    const index = this.available.indexOf(id);
    if (index < 0) return { accepted: false, reason: "piece_unavailable" };
    const before = this.getBoard();
    if (!this.grid.place(getPiece(id), anchor)) return { accepted: false, reason: "invalid_placement" };
    const next = PIECE_IDS[this.nextIndex];
    if (next) { this.available[index] = next; this.nextIndex++; } else this.available.splice(index, 1);
    const after = this.getBoard();
    const completedRows = after.flatMap((row, i) => row.every(Boolean) && !before[i]!.every(Boolean) ? [i] : []);
    if (this.occupiedCells === 64) this.currentStatus = "won";
    else if (!this.available.some(piece => this.grid.hasAnyPlacement(getPiece(piece).cells))) this.currentStatus = "lost";
    const placedCells = getPiece(id).cells.map(cell => ({ row: anchor.row + cell.row, col: anchor.col + cell.col }));
    return { accepted: true, pieceId: id, placedCells, completedRows, occupiedCells: this.occupiedCells, progress: this.progress, status: this.status };
  }
  private countOccupied(): number { return this.grid.getBoard().reduce((n, row) => n + row.filter(Boolean).length, 0); }
}
