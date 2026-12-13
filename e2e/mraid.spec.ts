import { expect, test, type Page } from "@playwright/test";

import { installHost } from "./mraidMock";

async function snapshot(page: Page) { return page.evaluate(() => window.__blockRescueDebug!.getSnapshot()!); }
async function drag(page: Page, id: string, row: number, col: number) {
  const s = await snapshot(page), slot = s.traySlots.find(item => item.id === id)!;
  const size = s.layout.board.width / 8;
  await page.mouse.move(slot.pieceOrigin.x + slot.cellSize / 2, slot.pieceOrigin.y + slot.cellSize / 2);
  await page.mouse.down(); await page.mouse.move(s.layout.board.x + (col + 0.5) * size, s.layout.board.y + (row + 0.5) * size, { steps: 4 }); await page.mouse.up();
}

test("MRAID loading and visibility pause input, drag, tutorial and audio", async ({ page }) => {
  await installHost(page); await page.goto("/");
  await expect.poll(async () => page.evaluate(() => !!window.__blockRescueDebug?.getSnapshot())).toBe(true);
  const initial = await snapshot(page); expect(initial.platformActive).toBe(false);
  await page.waitForTimeout(1700); expect((await snapshot(page)).tutorialActive).toBe(false);
  await page.evaluate(() => { window.__mraidMock.ready(); window.__mraidMock.ready(); });
  expect((await snapshot(page)).platformActive).toBe(false);
  expect(await page.evaluate(() => window.__mraidMock.count())).toBe(4);
  await page.evaluate(() => window.__mraidMock.visible(true));
  await expect.poll(async () => (await snapshot(page)).platformActive).toBe(true);
  await page.mouse.click(8, 8); await expect.poll(async () => (await snapshot(page)).audioState).toBe("ready");
  const s = await snapshot(page), slot = s.traySlots[0]!;
  await page.mouse.move(slot.pieceOrigin.x + 5, slot.pieceOrigin.y + 5); await page.mouse.down();
  await page.mouse.move(s.layout.board.x + s.layout.board.width / 16, s.layout.board.y + s.layout.board.width / 16);
  expect((await snapshot(page)).preview).not.toBeNull();
  await page.evaluate(() => window.__mraidMock.visible(false));
  const hidden = await snapshot(page); expect(hidden.platformActive).toBe(false); expect(hidden.preview).toBeNull();
  expect(hidden.boardRows).toEqual(initial.boardRows); expect(hidden.audioState).not.toBe("ready");
  await page.mouse.up(); await page.evaluate(() => window.__mraidMock.visible(true));
  await expect.poll(async () => (await snapshot(page)).platformActive).toBe(true);
  expect((await snapshot(page)).boardRows).toEqual(initial.boardRows);
  await drag(page, "P1", 0, 0); expect((await snapshot(page)).occupiedCells).toBe(46);
  expect(await page.evaluate(() => window.__mraidMock.opened.length)).toBe(0);
  await page.evaluate(() => window.__mraidMock.state("hidden")); expect((await snapshot(page)).platformActive).toBe(false);
  await page.evaluate(() => window.__mraidMock.state("default")); expect((await snapshot(page)).platformActive).toBe(true);
});

test("MRAID visibility pauses and resumes a single rescue without opening an unconfigured store", async ({ page }) => {
  test.setTimeout(45000); await installHost(page); await page.goto("/");
  await expect.poll(async () => page.evaluate(() => !!window.__blockRescueDebug?.getSnapshot())).toBe(true);
  await page.evaluate(() => { window.__mraidMock.ready(); window.__mraidMock.visible(true); });
  await page.mouse.click(8, 8); await expect.poll(async () => (await snapshot(page)).audioState).toBe("ready");
  const initial = await snapshot(page); await page.mouse.click(initial.layout.tray.x + initial.layout.tray.width - 22, 28);
  expect((await snapshot(page)).muted).toBe(true);
  for (const [id,row,col] of [["P1",0,0],["P4",7,0],["P2",5,0],["P5",0,6],["P3",0,3],["P6",3,5],["P7",3,0]] as const) await drag(page,id,row,col);
  expect((await snapshot(page)).status).toBe("won");
  await page.evaluate(() => window.__mraidMock.visible(false));
  const paused = await snapshot(page); await page.waitForTimeout(600);
  expect((await snapshot(page)).celebrationAge).toBe(paused.celebrationAge);
  expect((await snapshot(page)).boardRows.every(row => row === "########")).toBe(true);
  await page.evaluate(() => window.__mraidMock.visible(true));
  await expect.poll(async () => (await snapshot(page)).celebrationAge, { timeout: 6000 }).toBeGreaterThanOrEqual(2.85);
  const done = await snapshot(page); expect(done.celebrationCount).toBe(1); expect(done.muted).toBe(true);
  expect(done.celebrationSounds).toEqual(["complete","cascade","cage","meow","victory"]);
  await page.mouse.click(done.layout.resultButton.x + done.layout.resultButton.width / 2, done.layout.resultButton.y + done.layout.resultButton.height / 2);
  expect((await snapshot(page)).ctaFeedbackVisible).toBe(true); expect(await page.evaluate(() => window.__mraidMock.opened.length)).toBe(0);
  await page.mouse.click(done.layout.resultReplay.x + done.layout.resultReplay.width / 2, done.layout.resultReplay.y + done.layout.resultReplay.height / 2);
  expect((await snapshot(page)).status).toBe("playing"); expect((await snapshot(page)).muted).toBe(true);
});

test("a pending audio resume cannot restore playback after MRAID hides", async ({ page }) => {
  await installHost(page);
  await page.addInitScript(() => {
    const w = window as unknown as { fakeAudioState: AudioContextState; finishResume?: () => void; suspendCalls: number };
    w.fakeAudioState = "suspended"; w.suspendCalls = 0;
    Object.defineProperty(AudioContext.prototype, "state", { configurable: true, get: () => w.fakeAudioState });
    AudioContext.prototype.resume = () => new Promise<void>(resolve => { w.finishResume = () => { w.fakeAudioState = "running"; resolve(); }; });
    AudioContext.prototype.suspend = () => { w.fakeAudioState = "suspended"; w.suspendCalls++; return Promise.resolve(); };
  });
  await page.goto("/"); await expect.poll(async () => page.evaluate(() => !!window.__blockRescueDebug?.getSnapshot())).toBe(true);
  await page.evaluate(() => { window.__mraidMock.ready(); window.__mraidMock.visible(true); });
  await page.mouse.click(8, 8);
  await expect.poll(async () => (await snapshot(page)).audioDiagnostics?.pending).toBe(true);
  await page.evaluate(() => window.__mraidMock.visible(false));
  await page.evaluate(() => (window as unknown as { finishResume: () => void }).finishResume());
  await expect.poll(async () => (await snapshot(page)).audioDiagnostics?.contextState).toBe("suspended");
  expect((await snapshot(page)).audioState).not.toBe("ready");
  expect(await page.evaluate(() => (window as unknown as { suspendCalls: number }).suspendCalls)).toBeGreaterThanOrEqual(2);
});

test("trusted PLAY NOW opens the configured MRAID store once; Replay does not navigate", async ({ browser }) => {
  test.setTimeout(45000);
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, userAgent: "Mozilla/5.0 (Linux; Android 12) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36" });
  const page = await context.newPage();
  // Serve test-only trusted build configuration; no store destination is added to production.
  await page.route("**/src/platform/config.ts", route => route.fulfill({ contentType: "application/javascript", body: 'export const AD_CONFIG = { mode: "mraid", stores: { android: "https://play.google.com/store/apps/details?id=example.game" }, safeArea: { top: 0, bottom: 0 } };' }));
  await installHost(page); await page.goto("/");
  await expect.poll(async () => page.evaluate(() => !!window.__blockRescueDebug?.getSnapshot())).toBe(true);
  await page.evaluate(() => { window.__mraidMock.ready(); window.__mraidMock.visible(true); });
  for (const [id,row,col] of [["P1",0,0],["P4",7,0],["P2",5,0],["P5",0,6],["P3",0,3],["P6",3,5],["P7",3,0]] as const) await drag(page,id,row,col);
  expect(await page.evaluate(() => window.__mraidMock.opened)).toEqual([]);
  await expect.poll(async () => (await snapshot(page)).celebrationAge, { timeout: 8000 }).toBeGreaterThanOrEqual(2.85);
  const s = await snapshot(page), primary = s.layout.resultButton;
  await page.mouse.click(primary.x + primary.width / 2, primary.y + primary.height / 2);
  expect(await page.evaluate(() => window.__mraidMock.opened)).toEqual(["https://play.google.com/store/apps/details?id=example.game"]);
  const replay = s.layout.resultReplay;
  await page.mouse.click(replay.x + replay.width / 2, replay.y + replay.height / 2);
  expect((await snapshot(page)).status).toBe("playing");
  expect(await page.evaluate(() => window.__mraidMock.opened)).toHaveLength(1);
  await context.close();
});

test("configured host safe areas keep branding and drag coordinates inside the playable", async ({ page }) => {
  await page.route("**/src/platform/config.ts", route => route.fulfill({ contentType: "application/javascript", body: 'export const AD_CONFIG = { mode: "mraid", stores: {}, safeArea: { top: 20, bottom: 24 } };' }));
  await installHost(page); await page.goto("/");
  await expect.poll(async () => page.evaluate(() => !!window.__blockRescueDebug?.getSnapshot())).toBe(true);
  await page.evaluate(() => { window.__mraidMock.ready(); window.__mraidMock.visible(true); });
  const s = await snapshot(page), canvas = await page.locator("canvas").boundingBox();
  expect(canvas).not.toBeNull(); expect(canvas!.y).toBe(20); expect(canvas!.height).toBe(800);
  expect(s.layout.logo.y).toBeGreaterThanOrEqual(0);
  expect(s.layout.logo.y + s.layout.logo.height).toBeLessThanOrEqual(s.layout.cat.y);
  expect(s.layout.tray.y + s.layout.tray.height).toBeLessThanOrEqual(canvas!.height);
  const slot=s.traySlots.find(item=>item.id==="P1")!, cell=s.layout.board.width/8;
  await page.mouse.move(canvas!.x+slot.pieceOrigin.x+slot.cellSize/2,canvas!.y+slot.pieceOrigin.y+slot.cellSize/2);
  await page.mouse.down(); await page.mouse.move(canvas!.x+s.layout.board.x+cell/2,canvas!.y+s.layout.board.y+cell/2,{steps:4}); await page.mouse.up();
  expect((await snapshot(page)).occupiedCells).toBe(46);
});
