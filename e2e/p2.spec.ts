import { expect, test, type Page } from "@playwright/test";
import { mkdirSync, copyFileSync } from "node:fs";
import { resolve } from "node:path";

export type Id = "P1" | "P2" | "P3" | "P4" | "P5" | "P6" | "P7" | "P8" | "P9";
export const win: readonly (readonly [Id, number, number])[] = [
  ["P1",0,0],["P4",7,0],["P2",5,0],["P5",0,6],["P3",0,3],["P6",3,5],["P7",3,0],
];
export const loss: readonly (readonly [Id, number, number])[] = [
  ["P1",0,0],["P4",0,6],["P3",0,3],["P2",5,0],["P6",3,5],["P7",3,0],
];
export async function state(page: Page) { return page.evaluate(() => window.__blockRescueDebug!.getSnapshot()!); }
export async function open(page: Page) { await page.goto("/"); await expect.poll(async () => page.evaluate(() => !!window.__blockRescueDebug?.getSnapshot())).toBe(true); }
export async function drag(page: Page, id: Id, row: number, col: number) {
  const s = await state(page); const slot = s.traySlots.find(item => item.id === id)!;
  const size = s.layout.board.width / 8;
  await page.mouse.move(slot.pieceOrigin.x + slot.cellSize / 2, slot.pieceOrigin.y + slot.cellSize / 2);
  await page.mouse.down();
  await page.mouse.move(s.layout.board.x + (col + 0.5) * size, s.layout.board.y + (row + 0.5) * size, { steps: 4 });
  await expect.poll(async () => (await state(page)).preview?.valid).toBe(true);
  await page.mouse.up();
}

test("initial board, invalid drop, preview, pointer cancellation, and resizing", async ({ page }) => {
  const errors: string[] = []; page.on("pageerror", error => errors.push(error.message));
  page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
  await open(page); const initial = await state(page);
  expect(initial.occupiedCells).toBe(43); expect(initial.progress).toBe(0);
  expect(initial.remainingPieces).toEqual(["P1","P2","P3"]);
  const slot = initial.traySlots[0]!;
  await page.mouse.move(slot.pieceOrigin.x + 5, slot.pieceOrigin.y + 5); await page.mouse.down();
  await page.mouse.move(initial.layout.board.x + initial.layout.board.width * 0.31, initial.layout.board.y + 4);
  await expect.poll(async () => (await state(page)).preview?.valid).toBe(false);
  await page.mouse.up(); expect((await state(page)).boardRows).toEqual(initial.boardRows);
  expect((await state(page)).boardColors).toEqual(initial.boardColors);
  await page.waitForTimeout(300);
  await page.mouse.move(slot.pieceOrigin.x + 5, slot.pieceOrigin.y + 5); await page.mouse.down();
  await page.locator("canvas").dispatchEvent("pointercancel", { pointerId: 1, pointerType: "mouse", bubbles: true });
  await page.mouse.up(); expect((await state(page)).preview).toBeNull();
  for (const [width,height] of [[320,568],[320,844],[360,640],[390,844],[412,915],[768,1024],[844,390],[1440,900]] as const) {
    await page.setViewportSize({ width, height }); await expect.poll(async () => (await state(page)).layout.width).toBe(width);
    const s = await state(page); expect(s.layout.board.width).toBe(s.layout.board.height);
    expect(s.layout.board.x + s.layout.board.width).toBeLessThanOrEqual(width);
    expect(s.layout.tray.x + s.layout.tray.width).toBeLessThanOrEqual(width);
    expect(s.traySlots).toHaveLength(3);
    expect(s.kitten.logoTexture).toEqual({ width: 440, height: 220 });
    expect(s.layout.logo.y + s.layout.logo.height).toBeLessThanOrEqual(s.layout.cat.y);
    expect(s.layout.logo.x + s.layout.logo.width).toBeLessThanOrEqual(s.layout.speaker.x);
    expect(s.kitten.mode).toBe("idle");
    expect(s.kitten.bounds.x).toBeGreaterThanOrEqual(s.layout.cat.x);
    expect(s.kitten.bounds.y).toBeGreaterThanOrEqual(s.layout.cat.y);
    expect(s.kitten.bounds.x + s.kitten.bounds.width).toBeLessThanOrEqual(s.layout.cat.x + s.layout.cat.width);
    expect(s.kitten.bounds.y + s.kitten.bounds.height).toBeLessThanOrEqual(s.layout.cat.y + s.layout.cat.height);
  }
  expect(errors).toEqual([]);
});

test("first-move tutorial stops on interaction", async ({ page }) => {
  await open(page);
  await expect.poll(async () => (await state(page)).tutorialActive, { timeout:6000 }).toBe(true);
  const before = await state(page);
  await page.mouse.click(8,8);
  expect((await state(page)).tutorialActive).toBe(false);
  expect((await state(page)).boardRows).toEqual(before.boardRows);
});

test("resize cancels dragging and placement coordinates remain valid", async ({ page }) => {
  await open(page); const s = await state(page); const slot = s.traySlots[0]!;
  await page.mouse.move(slot.pieceOrigin.x + 5, slot.pieceOrigin.y + 5); await page.mouse.down();
  await page.setViewportSize({ width: 844, height: 390 }); await expect.poll(async () => (await state(page)).preview).toBeNull();
  await page.mouse.up(); await drag(page, "P1", 0, 0); expect((await state(page)).occupiedCells).toBe(46);
  const after = await state(page);
  expect(after.boardColors[0]?.[0]).toBe(0xf29a45);
  expect(after.boardColors[1]?.[0]).toBe(0xf29a45);
  expect(after.boardColors[0]?.[2]).toBeNull();
});

test("WebGL failure gives a readable fallback", async ({ page }) => {
  await page.addInitScript(() => { const original = HTMLCanvasElement.prototype.getContext; Object.defineProperty(HTMLCanvasElement.prototype, "getContext", { value: function(id: string, ...args: unknown[]) { return id.startsWith("webgl") || id === "2d" ? null : Reflect.apply(original, this, [id, ...args]); } }); });
  await page.goto("/"); await expect(page.locator(".startup-error p")).toContainText("could not start");
});

test("audio resumes after a gesture and produces a non-silent signal", async ({ page }) => {
  await page.addInitScript(() => {
    const original = AudioNode.prototype.connect;
    Object.defineProperty(AudioNode.prototype, "connect", { value: function(destination: AudioNode, ...args: unknown[]) {
      if (destination instanceof AudioDestinationNode) {
        const analyser = this.context.createAnalyser(); analyser.fftSize = 2048;
        Reflect.apply(original, this, [analyser]); Reflect.apply(original, analyser, [destination]);
        (window as unknown as { audioAnalyser: AnalyserNode }).audioAnalyser = analyser;
        return destination;
      }
      return Reflect.apply(original, this, [destination, ...args]);
    } });
  });
  await open(page); await page.mouse.click(8,8);
  await expect.poll(async () => (await state(page)).audioState).toBe("ready");
  await drag(page,"P1",0,0);
  const amplitude = await page.evaluate(async () => {
    const analyser = (window as unknown as { audioAnalyser: AnalyserNode }).audioAnalyser;
    const data = new Float32Array(analyser.fftSize); let peak = 0;
    for (let i=0; i<10; i++) { analyser.getFloatTimeDomainData(data); peak = Math.max(peak,...data.map(Math.abs)); await new Promise(resolve => setTimeout(resolve,10)); }
    return peak;
  });
  expect(amplitude).toBeGreaterThan(0.0001);
});

test("audio initialization failure leaves gameplay available and reports unavailable", async ({ page }) => {
  await page.addInitScript(() => {
    AudioContext.prototype.resume = () => Promise.reject(new Error("blocked"));
    Object.defineProperty(AudioContext.prototype, "state", { configurable: true, get: () => "suspended" });
  });
  await open(page); await page.mouse.click(8,8);
  await expect.poll(async () => (await state(page)).audioState).toBe("unavailable");
  await drag(page,"P1",0,0); expect((await state(page)).occupiedCells).toBe(46);
});

test("mute suppresses new sources and survives failure and retry", async ({ page }) => {
  await page.addInitScript(() => {
    const original = AudioContext.prototype.createOscillator;
    AudioContext.prototype.createOscillator = function() {
      const w = window as unknown as { oscillatorCount: number };
      w.oscillatorCount = (w.oscillatorCount || 0) + 1;
      return original.call(this);
    };
  });
  await open(page); await page.mouse.click(8,8);
  await expect.poll(async () => (await state(page)).audioState).toBe("ready");
  const s = await state(page);
  await page.mouse.click(s.layout.tray.x + s.layout.tray.width - 22, 28);
  expect((await state(page)).muted).toBe(true);
  const count = await page.evaluate(() => (window as unknown as { oscillatorCount?: number }).oscillatorCount || 0);
  for (const [id,row,col] of loss) await drag(page,id,row,col);
  const after = await state(page); expect(after.status).toBe("lost");
  expect(await page.evaluate(() => (window as unknown as { oscillatorCount?: number }).oscillatorCount || 0)).toBe(count);
  await page.mouse.click(after.layout.failureButton.x + after.layout.failureButton.width / 2, after.layout.failureButton.y + after.layout.failureButton.height / 2);
  expect((await state(page)).muted).toBe(true);
  await page.waitForTimeout(1800); expect((await state(page)).tutorialActive).toBe(false);
});

test("repeated retries reuse one audio context", async ({ page }) => {
  test.setTimeout(60_000);
  await page.addInitScript(() => {
    const Original = window.AudioContext;
    class CountingAudioContext extends Original {
      constructor() { super(); const w = window as unknown as { contextCount: number }; w.contextCount = (w.contextCount || 0) + 1; }
    }
    window.AudioContext = CountingAudioContext;
  });
  await open(page);
  for (let cycle=0; cycle<2; cycle++) {
    for (const [id,row,col] of loss) await drag(page,id,row,col);
    const s = await state(page); expect(s.status).toBe("lost");
    await page.mouse.click(s.layout.failureButton.x + s.layout.failureButton.width / 2, s.layout.failureButton.y + s.layout.failureButton.height / 2);
  }
  expect(await page.evaluate(() => (window as unknown as { contextCount: number }).contextCount)).toBe(1);
});

test("touch pointer placement works with finger offset", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 360, height: 640 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  const page = await context.newPage(); await open(page); const s = await state(page); const slot = s.traySlots[0]!; const size = s.layout.board.width / 8;
  await page.evaluate(({x,y,tx,ty}) => { const canvas = document.querySelector("canvas")!; for (const [type,px,py] of [["pointerdown",x,y],["pointermove",tx,ty],["pointerup",tx,ty]] as const) canvas.dispatchEvent(new PointerEvent(type,{pointerId:9,pointerType:"touch",isPrimary:true,clientX:px,clientY:py,button:0,buttons:type === "pointerup" ? 0 : 1,bubbles:true,cancelable:true})); }, { x: slot.pieceOrigin.x + slot.cellSize / 2, y: slot.pieceOrigin.y + slot.cellSize / 2, tx:s.layout.board.x + 0.5 * size, ty:s.layout.board.y + 0.5 * size + Math.min(58,s.layout.height * 0.09) });
  expect((await state(page)).occupiedCells).toBe(46); await context.close();
});

test("two win and replay cycles each run one celebration", async ({ page }) => {
  test.setTimeout(60_000);
  await open(page);
  await page.evaluate(() => { (window as unknown as { ctaEvents: number }).ctaEvents = 0; window.addEventListener("block-rescue:cta", () => (window as unknown as { ctaEvents: number }).ctaEvents++); });
  await page.mouse.click(8, 8);
  await expect.poll(async () => (await state(page)).audioState).toBe("ready");
  const initial = await state(page);
  await page.mouse.click(initial.layout.tray.x + initial.layout.tray.width - 22, 28);
  expect((await state(page)).muted).toBe(true);
  for (let cycle=0; cycle<2; cycle++) {
    for (const [id,row,col] of win) await drag(page,id,row,col);
    expect((await state(page)).celebrationCount).toBe(1);
    expect((await state(page)).kitten.mode).toBe("rescue");
    expect((await state(page)).resultVisible).toBe(false);
    expect((await state(page)).boardRows.every(row => row === "########")).toBe(true);
    await page.setViewportSize({ width: 844, height: 390 });
    expect((await state(page)).celebrationCount).toBe(1);
    await expect.poll(async () => (await state(page)).celebrationAge, { timeout: 6000 }).toBeGreaterThanOrEqual(2.85);
    expect((await state(page)).celebrationSounds).toEqual(["complete", "cascade", "cage", "meow", "victory"]);
    const primary = (await state(page)).layout.resultButton;
    await page.mouse.click(primary.x + primary.width / 2, primary.y + primary.height / 2);
    expect((await state(page)).ctaFeedbackVisible).toBe(true);
    expect((await state(page)).status).toBe("won");
    expect(await page.evaluate(() => (window as unknown as { ctaEvents: number }).ctaEvents)).toBe(cycle + 1);
    const button = (await state(page)).layout.resultReplay;
    await page.mouse.click(button.x + button.width/2, button.y + button.height/2);
    expect((await state(page)).celebrationCount).toBe(0);
    expect((await state(page)).progress).toBe(0);
    expect((await state(page)).kitten.mode).toBe("idle");
    expect((await state(page)).muted).toBe(true);
    expect((await state(page)).tutorialActive).toBe(false);
  }
});

test("win, full-board celebration and replay recording", async ({ browser }) => {
  test.setTimeout(120_000);
  const dir = resolve("artifacts/p3-premium"); mkdirSync(dir, { recursive: true });
  const context = await browser.newContext({ viewport: { width:390,height:844 }, ...(process.env.P34_NO_CAPTURE ? {} : { recordVideo:{ dir, size:{width:390,height:844} } }) });
  const page = await context.newPage(); await open(page); const started = Date.now();
  if (!process.env.P34_NO_CAPTURE) await page.screenshot({ path:resolve(dir,"initial-portrait.png") });
  if (!process.env.P34_NO_CAPTURE) await page.screenshot({ path:resolve(dir,"cat-and-cage.png") });
  await expect.poll(async () => (await state(page)).tutorialActive, { timeout:6000 }).toBe(true);
  if (!process.env.P34_NO_CAPTURE) await page.screenshot({ path:resolve(dir,"new-tutorial-hand.png") });
  for (const [index, [id,row,col]] of win.entries()) {
    await drag(page,id,row,col);
    if (index === 0) if (!process.env.P34_NO_CAPTURE) await page.screenshot({ path:resolve(dir,"colored-pieces.png") });
    if (index === 4) if (!process.env.P34_NO_CAPTURE) await page.screenshot({ path:resolve(dir,"mid-game.png") });
    if (index === 5) if (!process.env.P34_NO_CAPTURE) await page.screenshot({ path:resolve(dir,"near-completion.png") });
    if (index < 6) await page.waitForTimeout(1000);
  }
  console.log(`Automated winning path ${Date.now() - started} ms`);
  expect((await state(page)).status).toBe("won");
  expect((await state(page)).occupiedCells).toBe(64);
  expect((await state(page)).celebrationCount).toBe(1);
  const colors = (await state(page)).boardColors.flat().filter(value => value !== null);
  expect(new Set(colors).size).toBe(3);
  if (!process.env.P34_NO_CAPTURE) await page.screenshot({ path:resolve(dir,"full-board.png") });
  await page.waitForTimeout(1000); if (!process.env.P34_NO_CAPTURE) await page.screenshot({ path:resolve(dir,"cascading-clear.png") });
  expect((await state(page)).boardRows.every(row => row === "########")).toBe(true);
  await page.mouse.click(40,40);
  expect((await state(page)).occupiedCells).toBe(64);
  expect((await state(page)).celebrationCount).toBe(1);
  await expect.poll(async () => (await state(page)).celebrationAge, { intervals:[50] }).toBeGreaterThanOrEqual(1.7);
  if (!process.env.P34_NO_CAPTURE) await page.screenshot({ path:resolve(dir,"cage-opening.png") });
  if (!process.env.P34_NO_CAPTURE) await page.screenshot({ path:resolve(dir,"cat-rescued.png") });
  await expect.poll(async () => (await state(page)).celebrationAge, { intervals:[50] }).toBeGreaterThanOrEqual(2.85);
  if (!process.env.P34_NO_CAPTURE) await page.screenshot({ path:resolve(dir,"win-endcard.png") });
  expect((await state(page)).celebrationAge).toBeGreaterThanOrEqual(2.85);
  const result = await state(page); const button = result.layout.resultReplay;
  await page.mouse.click(button.x + button.width/2, button.y + button.height/2);
  expect((await state(page)).progress).toBe(0);
  expect((await state(page)).boardColors.flat().every(value => value === null)).toBe(true);
  const video = page.video(); await context.close(); if (video) copyFileSync(await video.path(),resolve(dir,"win.webm"));
});

test("failure and retry recording", async ({ browser }) => {
  test.setTimeout(90_000);
  const dir = resolve("artifacts/p3-premium"); mkdirSync(dir,{recursive:true});
  const context = await browser.newContext({ viewport:{width:390,height:844},...(process.env.P34_NO_CAPTURE ? {} : {recordVideo:{dir,size:{width:390,height:844}}}) });
  const page = await context.newPage(); await open(page);
  for (const [id,row,col] of loss) await drag(page,id,row,col);
  const failed = await state(page); expect(failed.status).toBe("lost");
  if (!process.env.P34_NO_CAPTURE) await page.screenshot({path:resolve(dir,"failed-retry.png")});
  expect(failed.resultText).toEqual({ heading: "NO MORE MOVES", message: "Give it another try!", button: "RETRY" });
  expect(failed.ctaCount).toBe(0);
  await page.setViewportSize({ width:844, height:390 });
  await expect.poll(async () => (await state(page)).layout.width).toBe(844);
  const resized = await state(page), card = resized.layout.failureCard, button = resized.layout.failureButton;
  expect(resized.status).toBe("lost"); expect(resized.resultText).toEqual(failed.resultText);
  expect(button.x + button.width).toBe(card.x + card.width - 16);
  expect(button.y + button.height).toBe(card.y + card.height - 16);
  await page.mouse.move(button.x + button.width / 2, button.y + button.height / 2);
  await page.mouse.down(); expect((await state(page)).retryPressed).toBe(true);
  await page.mouse.up();
  expect((await state(page)).status).toBe("playing"); expect((await state(page)).occupiedCells).toBe(43);
  expect((await state(page)).ctaCount).toBe(0);
  if (!process.env.P34_NO_CAPTURE) await page.screenshot({path:resolve(dir,"retry.png")});
  await page.setViewportSize({width:320,height:568}); await expect.poll(async () => (await state(page)).layout.width).toBe(320);
  if (!process.env.P34_NO_CAPTURE) await page.screenshot({path:resolve(dir,"small-mobile.png")});
  await page.setViewportSize({width:844,height:390}); await expect.poll(async () => (await state(page)).layout.width).toBe(844);
  if (!process.env.P34_NO_CAPTURE) await page.screenshot({path:resolve(dir,"landscape.png")});
  await page.setViewportSize({width:1440,height:900}); await expect.poll(async () => (await state(page)).layout.width).toBe(1440);
  if (!process.env.P34_NO_CAPTURE) await page.screenshot({path:resolve(dir,"desktop.png")});
  const video=page.video(); await context.close(); if(video) copyFileSync(await video.path(),resolve(dir,"failure-retry.webm"));
});
