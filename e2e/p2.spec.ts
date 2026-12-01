import { expect, test, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";

const EXPECTED_BOARD = [
  "........",
  ".##...#.",
  "#..##..#",
  "...#..#.",
  "##..####",
  "#####..#",
  "....####",
  ".#...#..",
];

const SCREENSHOT_DIR = resolve(process.cwd(), "artifacts/p2");
mkdirSync(SCREENSHOT_DIR, { recursive: true });

async function openGame(page: Page): Promise<void> {
  await page.goto("/");
  await expect.poll(async () => page.evaluate(() => Boolean(window.__blockRescueDebug?.getSnapshot()))).toBe(true);
}

async function snapshot(page: Page) {
  return page.evaluate(() => window.__blockRescueDebug!.getSnapshot()!);
}

async function dragMouse(page: Page, pieceId: "L3" | "I2" | "I4", row: number, col: number): Promise<void> {
  const state = await snapshot(page);
  const slot = state.traySlots.find((candidate) => candidate.id === pieceId);
  if (!slot) {
    throw new Error(`${pieceId} is not available in the tray`);
  }
  const from = { x: slot.pieceOrigin.x + slot.cellSize / 2, y: slot.pieceOrigin.y + slot.cellSize / 2 };
  const cellSize = state.layout.board.width / 8;
  const to = {
    x: state.layout.board.x + (col + 0.5) * cellSize,
    y: state.layout.board.y + (row + 0.5) * cellSize,
  };
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 6 });
  await expect.poll(async () => (await snapshot(page)).preview?.valid).toBe(true);
  await page.mouse.up();
}

async function dragTouch(page: Page, pieceId: "L3" | "I2" | "I4", row: number, col: number): Promise<void> {
  const state = await snapshot(page);
  const slot = state.traySlots.find((candidate) => candidate.id === pieceId);
  if (!slot) {
    throw new Error(`${pieceId} is not available in the tray`);
  }
  const from = { x: slot.pieceOrigin.x + slot.cellSize / 2, y: slot.pieceOrigin.y + slot.cellSize / 2 };
  const cellSize = state.layout.board.width / 8;
  const touchOffset = Math.min(58, state.layout.height * 0.09);
  const to = {
    x: state.layout.board.x + (col + 0.5) * cellSize,
    y: state.layout.board.y + (row + 0.5) * cellSize + touchOffset,
  };
  await page.evaluate(({ start, end }) => {
    const canvas = document.querySelector("canvas")!;
    const dispatch = (type: string, point: { x: number; y: number }) => {
      canvas.dispatchEvent(new PointerEvent(type, {
        pointerId: 9,
        pointerType: "touch",
        isPrimary: true,
        clientX: point.x,
        clientY: point.y,
        button: 0,
        buttons: type === "pointerup" ? 0 : 1,
        bubbles: true,
        cancelable: true,
      }));
    };
    dispatch("pointerdown", start);
    dispatch("pointermove", end);
    dispatch("pointerup", end);
  }, { start: from, end: to });
}

async function playSolution(page: Page): Promise<void> {
  await dragMouse(page, "L3", 3, 2);
  await dragMouse(page, "I2", 5, 5);
  await dragMouse(page, "I4", 6, 0);
}

async function restart(page: Page): Promise<void> {
  const state = await snapshot(page);
  const button = state.status === "playing" ? state.layout.restartButton : state.layout.resultButton;
  await page.mouse.click(button.x + button.width / 2, button.y + button.height / 2);
}

test("starts with the deterministic board and all three pieces, with no browser errors", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await openGame(page);

  const state = await snapshot(page);
  expect(state.boardRows).toEqual(EXPECTED_BOARD);
  expect(state.traySlots.map((slot) => slot.id)).toEqual(["L3", "I2", "I4"]);
  expect(await page.locator("canvas").getAttribute("aria-label")).toContain("Block Rescue");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.screenshot({ path: resolve(SCREENSHOT_DIR, "initial-portrait.png") });
  expect(errors).toEqual([]);
});

test("shows a readable startup fallback when WebGL initialization fails", async ({ page }) => {
  await page.addInitScript(() => {
    const originalGetContext = HTMLCanvasElement.prototype.getContext;
    Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
      configurable: true,
      value: function (contextId: string, ...args: unknown[]) {
        if (contextId.startsWith("webgl") || contextId === "2d") {
          return null;
        }
        return Reflect.apply(originalGetContext, this, [contextId, ...args]);
      },
    });
  });
  await page.goto("/");

  await expect(page.locator(".startup-error p")).toContainText("could not start the WebGL game");
  await expect(page.locator("canvas")).toHaveCount(0);
});

test("shows a valid placement preview and commits only on release", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openGame(page);
  const state = await snapshot(page);
  const slot = state.traySlots.find((candidate) => candidate.id === "L3")!;
  const from = { x: slot.pieceOrigin.x + slot.cellSize / 2, y: slot.pieceOrigin.y + slot.cellSize / 2 };
  const board = state.layout.board;
  const cell = board.width / 8;
  const target = { x: board.x + 2.5 * cell, y: board.y + 3.5 * cell };

  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(target.x, target.y, { steps: 5 });
  await expect.poll(async () => (await snapshot(page)).preview?.valid).toBe(true);
  expect((await snapshot(page)).boardRows).toEqual(EXPECTED_BOARD);
  await page.screenshot({ path: resolve(SCREENSHOT_DIR, "active-valid-preview.png") });
  await page.mouse.up();
  await expect.poll(async () => (await snapshot(page)).locksOpened).toBe(1);
  expect((await snapshot(page)).boardRows[4]).toBe("........");
});

test("occupied-cell candidate shows invalid preview and never mutates the board", async ({ page }) => {
  await openGame(page);
  const initial = await snapshot(page);
  const slot = initial.traySlots.find((candidate) => candidate.id === "L3")!;
  const from = { x: slot.pieceOrigin.x + slot.cellSize / 2, y: slot.pieceOrigin.y + slot.cellSize / 2 };
  const cell = initial.layout.board.width / 8;
  const target = {
    x: initial.layout.board.x + 0.5 * cell,
    y: initial.layout.board.y + 1.5 * cell,
  };
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(target.x, target.y, { steps: 5 });
  await expect.poll(async () => (await snapshot(page)).preview?.valid).toBe(false);
  await page.screenshot({ path: resolve(SCREENSHOT_DIR, "active-invalid-preview.png") });
  await page.mouse.up();
  expect((await snapshot(page)).boardRows).toEqual(EXPECTED_BOARD);
  expect((await snapshot(page)).remainingPieces).toContain("L3");
});

test("the three-move drag solution wins and restart restores the start state", async ({ page }) => {
  await openGame(page);
  await playSolution(page);
  await expect.poll(async () => (await snapshot(page)).status).toBe("won");
  await page.screenshot({ path: resolve(SCREENSHOT_DIR, "win-state.png") });
  await restart(page);

  const state = await snapshot(page);
  expect(state.status).toBe("playing");
  expect(state.boardRows).toEqual(EXPECTED_BOARD);
  expect(state.remainingPieces).toEqual(["L3", "I2", "I4"]);
  expect(state.locksOpened).toBe(0);
  expect(state.preview).toBeNull();
});

test("a valid but incorrect sequence loses and retry works", async ({ page }) => {
  await openGame(page);
  await dragMouse(page, "I4", 0, 0);
  await dragMouse(page, "I2", 0, 4);
  await dragMouse(page, "L3", 1, 5);
  await expect.poll(async () => (await snapshot(page)).status).toBe("lost");
  await page.screenshot({ path: resolve(SCREENSHOT_DIR, "loss-state.png") });
  await restart(page);
  expect((await snapshot(page)).status).toBe("playing");
  expect((await snapshot(page)).boardRows).toEqual(EXPECTED_BOARD);
});

test("invalid release preserves the board and piece, and resize keeps all controls in bounds", async ({ page }) => {
  await openGame(page);
  const initial = await snapshot(page);
  const slot = initial.traySlots.find((candidate) => candidate.id === "I4")!;
  await page.mouse.move(slot.pieceOrigin.x + slot.cellSize / 2, slot.pieceOrigin.y + slot.cellSize / 2);
  await page.mouse.down();
  await page.mouse.move(-12, initial.layout.height / 2, { steps: 5 });
  await expect.poll(async () => (await snapshot(page)).preview?.valid).toBe(false);
  await page.mouse.up();
  expect((await snapshot(page)).boardRows).toEqual(EXPECTED_BOARD);
  expect((await snapshot(page)).remainingPieces).toEqual(["L3", "I2", "I4"]);

  const viewports: readonly (readonly [number, number])[] = [
    [320, 568], [360, 640], [390, 844], [412, 915], [768, 1024], [844, 390], [1440, 900],
  ];
  for (const [width, height] of viewports) {
    await page.setViewportSize({ width, height });
    await expect.poll(async () => (await snapshot(page)).layout.width).toBe(width);
    const state = await snapshot(page);
    expect(state.traySlots).toHaveLength(3);
    expect(state.traySlots.every((traySlot) =>
      traySlot.hitArea.x >= 0 &&
      traySlot.hitArea.y >= 0 &&
      traySlot.hitArea.x + traySlot.hitArea.width <= width &&
      traySlot.hitArea.y + traySlot.hitArea.height <= height,
    )).toBe(true);
    expect(state.layout.board.x + state.layout.board.width).toBeLessThanOrEqual(width);
    expect(state.layout.board.y + state.layout.board.height).toBeLessThanOrEqual(height);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    if (width === 320) {
      await page.screenshot({ path: resolve(SCREENSHOT_DIR, "small-mobile.png") });
    }
    if (width === 844) {
      await page.screenshot({ path: resolve(SCREENSHOT_DIR, "landscape.png") });
    }
  }
});

test("viewport changes cancel an active drag and remapping still solves the board", async ({ page }) => {
  await openGame(page);
  const state = await snapshot(page);
  const slot = state.traySlots.find((candidate) => candidate.id === "L3")!;
  const from = { x: slot.pieceOrigin.x + slot.cellSize / 2, y: slot.pieceOrigin.y + slot.cellSize / 2 };
  const board = state.layout.board;
  const cell = board.width / 8;
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(board.x + 2.5 * cell, board.y + 3.5 * cell, { steps: 5 });
  await expect.poll(async () => (await snapshot(page)).preview?.valid).toBe(true);

  await page.setViewportSize({ width: 844, height: 390 });
  await expect.poll(async () => (await snapshot(page)).preview).toBeNull();
  await page.mouse.up();
  expect((await snapshot(page)).boardRows).toEqual(EXPECTED_BOARD);
  expect((await snapshot(page)).remainingPieces).toContain("L3");

  await playSolution(page);
  expect((await snapshot(page)).status).toBe("won");
});

test("repeated restarts do not multiply pointer actions", async ({ page }) => {
  await openGame(page);
  await restart(page);
  await restart(page);
  await playSolution(page);
  const state = await snapshot(page);
  expect(state.status).toBe("won");
  expect(state.totalLinesCleared).toBe(3);
});

test.describe("mobile touch emulation", () => {
  test.use({ viewport: { width: 360, height: 640 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });

  test("emulated touch drag commits using the finger clearance offset", async ({ page }) => {
    await openGame(page);
    const canvasPixels = await page.locator("canvas").evaluate((element) => {
      const canvas = element as HTMLCanvasElement;
      return { width: canvas.width, height: canvas.height };
    });
    expect(canvasPixels).toEqual({ width: 720, height: 1280 });
    await dragTouch(page, "L3", 3, 2);
    const state = await snapshot(page);
    expect(state.locksOpened).toBe(1);
    expect(state.preview).toBeNull();
    await page.screenshot({ path: resolve(SCREENSHOT_DIR, "touch-mobile.png") });
  });

  test("pointer cancellation restores the tray piece and clears preview", async ({ page }) => {
    await openGame(page);
    const state = await snapshot(page);
    const slot = state.traySlots.find((candidate) => candidate.id === "I2")!;
    const from = { x: slot.pieceOrigin.x + slot.cellSize / 2, y: slot.pieceOrigin.y + slot.cellSize / 2 };
    const to = { x: state.layout.board.x + 5.5 * (state.layout.board.width / 8), y: state.layout.board.y + 5.5 * (state.layout.board.width / 8) + 50 };
    await page.evaluate(({ start, end }) => {
      const canvas = document.querySelector("canvas")!;
      const send = (type: string, point: { x: number; y: number }) => canvas.dispatchEvent(new PointerEvent(type, {
        pointerId: 17, pointerType: "touch", isPrimary: true,
        clientX: point.x, clientY: point.y, button: 0, buttons: 1, bubbles: true, cancelable: true,
      }));
      send("pointerdown", start);
      send("pointermove", end);
      send("pointercancel", end);
    }, { start: from, end: to });

    const after = await snapshot(page);
    expect(after.preview).toBeNull();
    expect(after.remainingPieces).toContain("I2");
    expect(after.boardRows).toEqual(EXPECTED_BOARD);
  });
});
