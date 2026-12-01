import { test, expect, type Page } from "@playwright/test";
import { mkdirSync, copyFileSync } from "node:fs";
import { resolve } from "node:path";

const output = resolve(process.cwd(), "artifacts/p3");
mkdirSync(output, { recursive: true });

async function state(page: Page) { return page.evaluate(() => window.__blockRescueDebug!.getSnapshot()!); }
async function open(page: Page) {
  await page.goto("/");
  await expect.poll(async () => page.evaluate(() => !!window.__blockRescueDebug?.getSnapshot())).toBe(true);
}
async function move(page: Page, id: "L3" | "I2" | "I4", row: number, col: number, preview = false) {
  const s = await state(page);
  const slot = s.traySlots.find(v => v.id === id)!;
  const cell = s.layout.board.width / 8;
  await page.mouse.move(slot.pieceOrigin.x + slot.cellSize / 2, slot.pieceOrigin.y + slot.cellSize / 2);
  await page.mouse.down();
  await page.mouse.move(s.layout.board.x + (col + 0.5) * cell, s.layout.board.y + (row + 0.5) * cell, { steps: 10 });
  if (preview) await page.screenshot({ path: resolve(output, "drag-preview.png") });
  await page.mouse.up();
}
async function restart(page: Page) {
  const s = await state(page);
  const b = s.status === "playing" ? s.layout.restartButton : s.layout.resultButton;
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
}

test("tutorial interruption, audio toggle, effects, resize and repeated replay", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page);
  expect((await state(page)).muted).toBe(true);
  await expect.poll(async () => (await state(page)).tutorialActive, { timeout: 6000 }).toBe(true);
  await page.mouse.click(10, 10);
  expect((await state(page)).tutorialActive).toBe(false);
  const s = await state(page);
  await page.mouse.click(s.layout.tray.x + s.layout.tray.width - 38, Math.min(s.layout.height - 32, s.layout.instruction.y + 22) + 14);
  expect((await state(page)).muted).toBe(false);
  await move(page, "L3", 3, 2);
  expect((await state(page)).locksOpened).toBe(1);
  await page.setViewportSize({ width: 844, height: 390 });
  await expect.poll(async () => (await state(page)).layout.width).toBe(844);
  await restart(page);
  for (let i = 0; i < 2; i++) {
    await move(page, "L3", 3, 2); await move(page, "I2", 5, 5); await move(page, "I4", 6, 0);
    expect((await state(page)).status).toBe("won");
    await restart(page);
    expect((await state(page)).locksOpened).toBe(0);
  }
});

test("capture gameplay and responsive views", async ({ browser }) => {
  test.setTimeout(60_000);
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, recordVideo: { dir: output, size: { width: 390, height: 844 } } });
  const page = await context.newPage();
  await open(page);
  const start = Date.now();
  await page.screenshot({ path: resolve(output, "initial-portrait.png") });
  await expect.poll(async () => (await state(page)).tutorialActive, { timeout: 6000 }).toBe(true);
  await page.screenshot({ path: resolve(output, "tutorial-active.png") });
  await page.waitForTimeout(1800);
  await move(page, "L3", 3, 2, true);
  await page.screenshot({ path: resolve(output, "line-clear.png") });
  await page.waitForTimeout(300);
  await page.screenshot({ path: resolve(output, "lock-open.png") });
  await page.waitForTimeout(3000);
  await move(page, "I2", 5, 5);
  await page.waitForTimeout(3000);
  await move(page, "I4", 6, 0);
  const duration = Date.now() - start;
  console.log(`Automated guided completion: ${duration} ms`);
  expect((await state(page)).status).toBe("won");
  await page.screenshot({ path: resolve(output, "cat-rescued.png") });
  await page.screenshot({ path: resolve(output, "win-endcard.png") });
  await page.waitForTimeout(1000);
  await restart(page);
  await page.waitForTimeout(500);
  const video = page.video();
  await context.close();
  if (video) copyFileSync(await video.path(), resolve(output, "gameplay.webm"));
});

test("capture loss and requested viewport layouts", async ({ page }) => {
  await open(page);
  await move(page, "I4", 0, 0); await move(page, "I2", 0, 4); await move(page, "L3", 1, 5);
  expect((await state(page)).status).toBe("lost");
  await page.screenshot({ path: resolve(output, "loss-endcard.png") });
  await restart(page);
  await page.setViewportSize({ width: 320, height: 568 });
  await expect.poll(async () => (await state(page)).layout.width).toBe(320);
  await page.screenshot({ path: resolve(output, "small-mobile.png") });
  await page.setViewportSize({ width: 844, height: 390 });
  await expect.poll(async () => (await state(page)).layout.width).toBe(844);
  await page.screenshot({ path: resolve(output, "landscape.png") });
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect.poll(async () => (await state(page)).layout.width).toBe(1440);
  await page.screenshot({ path: resolve(output, "desktop.png") });
});
