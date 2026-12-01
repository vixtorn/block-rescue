import { describe, expect, it } from "vitest";
import { GameSession } from "../src/game/GameSession";
import { createLevel01Board } from "../src/game/level01";

function lineIntersectionBoard(): boolean[][] {
  const board = Array.from({ length: 8 }, () => Array<boolean>(8).fill(false));
  board[0] = [false, false, true, true, true, true, true, true];
  for (let row = 1; row < 8; row += 1) {
    board[row]![0] = true;
    board[row]![1] = true;
  }
  return board;
}

function boardWithNoMovesAfterDomino(): boolean[][] {
  const board = Array.from({ length: 8 }, () => Array<boolean>(8).fill(true));
  const emptyCells = [
    [0, 0], [0, 1], [0, 2],
    [1, 0], [2, 1], [3, 3], [4, 4], [5, 5], [6, 6], [7, 7],
  ] as const;
  for (const [row, col] of emptyCells) {
    board[row]![col] = false;
  }
  return board;
}

describe("GameSession", () => {
  it("rejects invalid placements without consuming the piece", () => {
    const session = new GameSession();
    const initialBoard = session.getBoard();

    expect(session.placePiece("I4", { row: 0, col: 6 })).toEqual({
      accepted: false,
      reason: "invalid_placement",
    });
    expect(session.placePiece("I2", { row: 1, col: 1 })).toEqual({
      accepted: false,
      reason: "invalid_placement",
    });
    expect(session.remainingPieceIds).toEqual(["L3", "I2", "I4"]);
    expect(session.getBoard()).toEqual(initialBoard);
    expect(session.status).toBe("playing");
  });

  it("counts a simultaneous row and column clear once per line, not per intersection cell", () => {
    const session = new GameSession(lineIntersectionBoard());
    const result = session.placePiece("I2", { row: 0, col: 0 });

    expect(result).toEqual({
      accepted: true,
      pieceId: "I2",
      clearedRows: [0],
      clearedColumns: [0, 1],
      locksOpened: 3,
      status: "won",
    });
    expect(session.totalLinesCleared).toBe(3);
    expect(session.locksOpened).toBe(3);
  });

  it("wins with the GDD's exact three-move solution", () => {
    const session = new GameSession();
    const first = session.placePiece("L3", { row: 3, col: 2 });
    const second = session.placePiece("I2", { row: 5, col: 5 });
    const third = session.placePiece("I4", { row: 6, col: 0 });

    expect(first).toMatchObject({ accepted: true, clearedRows: [4], locksOpened: 1 });
    expect(second).toMatchObject({ accepted: true, clearedRows: [5], locksOpened: 2 });
    expect(third).toMatchObject({
      accepted: true,
      clearedRows: [6],
      clearedColumns: [],
      locksOpened: 3,
      status: "won",
    });
    expect(session.status).toBe("won");
    expect(session.remainingPieceIds).toEqual([]);
  });

  it("loses after all pieces are used without reaching three locks", () => {
    const session = new GameSession();

    expect(session.placePiece("I4", { row: 0, col: 0 })).toMatchObject({
      accepted: true,
      locksOpened: 0,
      status: "playing",
    });
    expect(session.placePiece("I2", { row: 0, col: 4 })).toMatchObject({
      accepted: true,
      locksOpened: 0,
      status: "playing",
    });
    expect(session.placePiece("L3", { row: 1, col: 5 })).toMatchObject({
      accepted: true,
      locksOpened: 0,
      status: "lost",
    });
    expect(session.status).toBe("lost");
  });

  it("loses when no remaining piece can fit, even though pieces remain", () => {
    const session = new GameSession(boardWithNoMovesAfterDomino());
    const result = session.placePiece("I2", { row: 0, col: 0 });

    expect(result).toMatchObject({ accepted: true, locksOpened: 0, status: "lost" });
    expect(session.remainingPieceIds).toEqual(["L3", "I4"]);
    expect(session.status).toBe("lost");
  });

  it("does not consume a piece twice or accept moves after game over", () => {
    const session = new GameSession();

    expect(session.placePiece("L3", { row: 3, col: 2 }).accepted).toBe(true);
    expect(session.placePiece("L3", { row: 0, col: 0 })).toEqual({
      accepted: false,
      reason: "piece_unavailable",
    });
    expect(session.totalLinesCleared).toBe(1);

    session.placePiece("I2", { row: 5, col: 5 });
    session.placePiece("I4", { row: 6, col: 0 });
    expect(session.placePiece("I4", { row: 0, col: 0 })).toEqual({
      accepted: false,
      reason: "game_over",
    });
    expect(session.totalLinesCleared).toBe(3);
  });

  it("resets board, pieces, locks, and outcome to the deterministic start", () => {
    const session = new GameSession();
    session.placePiece("L3", { row: 3, col: 2 });

    session.reset();

    expect(session.getBoard()).toEqual(createLevel01Board());
    expect(session.remainingPieceIds).toEqual(["L3", "I2", "I4"]);
    expect(session.totalLinesCleared).toBe(0);
    expect(session.locksOpened).toBe(0);
    expect(session.status).toBe("playing");
  });

  it("keeps constructor input and returned board snapshots from mutating session state", () => {
    const initialBoard = createLevel01Board();
    const session = new GameSession(initialBoard);
    initialBoard[0]![0] = true;

    const snapshot = session.getBoard();
    snapshot[0]![1] = true;

    expect(session.getBoard()).toEqual(createLevel01Board());
    session.reset();
    expect(session.getBoard()).toEqual(createLevel01Board());
  });
});
