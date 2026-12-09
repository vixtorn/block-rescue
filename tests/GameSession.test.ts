import { describe, expect, it } from "vitest";
import { GameSession } from "../src/game/GameSession";
import { createLevel01Board } from "../src/game/level01";
import { solve } from "./solver";

describe("full-board session", () => {
  it("rejects invalid placement without changing any state", () => {
    const game = new GameSession();
    const board = game.getBoard();
    const queue = game.queuedPieceIds;
    expect(game.placePiece("P1", { row: 2, col: 0 })).toMatchObject({ accepted: false });
    expect(game.getBoard()).toEqual(board);
    expect(game.queuedPieceIds).toEqual(queue);
    expect(game.status).toBe("playing");
    expect(game.remainingPieceIds).toEqual(["P1", "P2", "P3"]);
    expect(game.progress).toBe(0);
  });
  it("solves the actual queue and wins only on a full board", () => {
    const solution = solve("won");
    expect(solution).toHaveLength(7);
    expect(solution![0]).toEqual({ id: "P1", row: 0, col: 0 });
    const game = new GameSession();
    for (const [i, move] of solution!.entries()) {
      expect(game.placePiece(move.id, move).accepted).toBe(true);
      if (i < 6) expect(game.status).toBe("playing");
    }
    expect(game.occupiedCells).toBe(64);
    expect(game.progress).toBe(1);
    expect(game.status).toBe("won");
    expect(game.placePiece("P1", { row: 0, col: 0 })).toMatchObject({ reason: "game_over" });
  }, 30000);
  it("finds a legal losing sequence and resets board, tray, queue and progress", () => {
    const losing = solve("lost");
    expect(losing).not.toBeNull();
    const game = new GameSession();
    for (const move of losing!) expect(game.placePiece(move.id, move).accepted).toBe(true);
    expect(game.status).toBe("lost");
    game.reset();
    expect(game.status).toBe("playing");
    expect(game.getBoard()).toEqual(createLevel01Board());
    expect(game.remainingPieceIds).toEqual(["P1", "P2", "P3"]);
    expect(game.queuedPieceIds).toHaveLength(4);
    expect(game.progress).toBe(0);
  }, 30000);
  it("retains completed rows and replenishes the used tray slot", () => {
    const game = new GameSession();
    const initial = game.getBoard();
    expect(game.placePiece("P1", { row: 0, col: 0 }).accepted).toBe(true);
    expect(game.remainingPieceIds).toEqual(["P4", "P2", "P3"]);
    expect(game.occupiedCells).toBe(46);
    expect(game.progress).toBeCloseTo(3 / 21);
    expect(game.getBoard()[2]).toEqual(initial[2]);
    expect(game.status).toBe("playing");
  });
  it("does not win when three new rows have been completed", () => {
    const board = Array.from({ length: 8 }, () => Array<boolean>(8).fill(true));
    for (const [r,c] of [[0,0],[0,1],[0,2],[1,0],[2,0],[2,1],[3,0],[3,1],[3,2],[3,3],[4,0]] as const) board[r]![c] = false;
    const game = new GameSession(board);
    expect(game.placePiece("P2", { row: 0, col: 0 })).toMatchObject({ accepted:true, completedRows:[0] });
    expect(game.placePiece("P1", { row: 1, col: 0 })).toMatchObject({ accepted:true, completedRows:[1,2] });
    expect(game.occupiedCells).toBeLessThan(64);
    expect(game.status).toBe("playing");
  });
  it("protects internal state from input and snapshot mutations", () => {
    const initial = createLevel01Board();
    const game = new GameSession(initial);
    initial[0]![2] = false;
    game.getBoard()[0]![1] = false;
    game.remainingPieceIds.pop();
    expect(game.getBoard()).toEqual(createLevel01Board());
    expect(game.remainingPieceIds).toHaveLength(3);
  });
});
