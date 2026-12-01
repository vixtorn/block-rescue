import { GridEngine } from "./GridEngine";
import { createLevel01Board } from "./level01";
import { getPiece, PIECE_IDS } from "./pieces";
import type { BoardState, GameStatus, PieceId, Position } from "./types";

export type MoveResult =
  | {
      readonly accepted: false;
      readonly reason: "game_over" | "piece_unavailable" | "invalid_placement";
    }
  | {
      readonly accepted: true;
      readonly pieceId: PieceId;
      readonly clearedRows: readonly number[];
      readonly clearedColumns: readonly number[];
      readonly locksOpened: number;
      readonly status: GameStatus;
    };

export class GameSession {
  private readonly grid: GridEngine;
  private usedPieces = new Set<PieceId>();
  private lineClearCount = 0;
  private currentStatus: GameStatus = "playing";

  constructor(initialBoard: BoardState = createLevel01Board()) {
    this.grid = new GridEngine(initialBoard);
  }

  get status(): GameStatus {
    return this.currentStatus;
  }

  get locksOpened(): number {
    return Math.min(3, this.lineClearCount);
  }

  get totalLinesCleared(): number {
    return this.lineClearCount;
  }

  get remainingPieceIds(): PieceId[] {
    return PIECE_IDS.filter((pieceId) => !this.usedPieces.has(pieceId));
  }

  getBoard(): boolean[][] {
    return this.grid.getBoard();
  }

  reset(): void {
    this.grid.reset();
    this.usedPieces.clear();
    this.lineClearCount = 0;
    this.currentStatus = "playing";
  }

  placePiece(pieceId: PieceId, anchor: Position): MoveResult {
    if (this.currentStatus !== "playing") {
      return { accepted: false, reason: "game_over" };
    }
    if (this.usedPieces.has(pieceId)) {
      return { accepted: false, reason: "piece_unavailable" };
    }

    const placement = this.grid.placeAndClear(getPiece(pieceId), anchor);
    if (!placement.valid) {
      return { accepted: false, reason: "invalid_placement" };
    }

    this.usedPieces.add(pieceId);
    this.lineClearCount += placement.clearedRows.length + placement.clearedColumns.length;
    if (this.locksOpened === 3) {
      this.currentStatus = "won";
    } else if (!this.hasLegalRemainingPlacement()) {
      this.currentStatus = "lost";
    }

    return {
      accepted: true,
      pieceId,
      clearedRows: placement.clearedRows,
      clearedColumns: placement.clearedColumns,
      locksOpened: this.locksOpened,
      status: this.currentStatus,
    };
  }

  canPlacePiece(pieceId: PieceId, anchor: Position): boolean {
    return (
      this.currentStatus === "playing" &&
      !this.usedPieces.has(pieceId) &&
      this.grid.canPlace(getPiece(pieceId).cells, anchor)
    );
  }

  private hasLegalRemainingPlacement(): boolean {
    return this.remainingPieceIds.some((remainingPieceId) =>
      this.grid.hasAnyPlacement(getPiece(remainingPieceId).cells),
    );
  }
}
