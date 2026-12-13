import { expect, test, type Page, type BrowserContext } from "@playwright/test";
import { existsSync, mkdtempSync, copyFileSync, readFileSync, readdirSync, unlinkSync, rmdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { extname, join, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { createServer, type Server } from "node:http";
import { GameSession } from "../src/game/GameSession";
import { computeResponsiveLayout, type ResponsiveLayout } from "../src/layout/ResponsiveLayout";
import { PieceTrayView, PIECE_COLORS } from "../src/ui/PieceTrayView";
import type { PieceId } from "../src/game/types";
import { installHost } from "../e2e/mraidMock";
import { build } from "vite";

const artifact = resolve("dist-playable/index.html");
const win = [["P1",0,0],["P4",7,0],["P2",5,0],["P5",0,6],["P3",0,3],["P6",3,5],["P7",3,0]] as const;
const loss = [["P1",0,0],["P4",0,6],["P3",0,3],["P2",5,0],["P6",3,5],["P7",3,0]] as const;
let temp: string, file: string, server: Server, httpUrl: string;
const serverRequests: string[] = [];

test.beforeAll(async () => {
  temp = mkdtempSync(join(tmpdir(), "block-rescue-standalone-")); file = join(temp, "index.html"); copyFileSync(artifact, file);
  server = createServer((req, res) => {
    serverRequests.push(req.url ?? "");
    if (req.url !== "/index.html") { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" }); res.end(readFileSync(file));
  });
  await new Promise<void>(resolveListen => server.listen(0, "127.0.0.1", resolveListen));
  const address = server.address(); if (!address || typeof address === "string") throw new Error("server failed");
  httpUrl = `http://127.0.0.1:${address.port}/index.html`;
});
test.afterAll(async () => {
  await new Promise<void>((resolveClose, reject) => server.close(error => error ? reject(error) : resolveClose()));
  unlinkSync(file); rmdirSync(temp);
});

async function samples(page: Page, points: readonly (readonly [number, number])[]): Promise<number[][]> {
  // Capture only in memory for pixel assertions; no screenshots or videos are written.
  const png = await page.screenshot();
  return page.evaluate(async ({ png64, points }) => {
    const image = new Image(); image.src = `data:image/png;base64,${png64}`; await image.decode();
    const canvas = document.createElement("canvas"); canvas.width = image.width; canvas.height = image.height;
    const ctx = canvas.getContext("2d")!; ctx.drawImage(image, 0, 0);
    return points.map(([x,y]) => [...ctx.getImageData(Math.floor(x), Math.floor(y), 1, 1).data].slice(0,3));
  }, { png64: png.toString("base64"), points });
}
function cellPoint(layout: ResponsiveLayout, row: number, col: number): readonly [number, number] {
  return [layout.board.x + (col + 0.5) * layout.board.width / 8, layout.board.y + (row + 0.5) * layout.board.width / 8];
}
function color(rgb: number[]): number { return rgb[0]! * 65536 + rgb[1]! * 256 + rgb[2]!; }
async function expectLogo(page: Page, layout: ResponsiveLayout): Promise<void> {
  const points = Array.from({ length: 200 }, (_, index) => [layout.logo.x + 3 + (index % 20) * (layout.logo.width - 6) / 20, layout.logo.y + 3 + Math.floor(index / 20) * (layout.logo.height - 6) / 10] as const);
  const pixels = await samples(page, points);
  expect(pixels.filter(([r,g,b]) => r! > 180 && g! > 125 && r! > b! * 1.2).length).toBeGreaterThan(5);
}
async function waitForCell(page: Page, layout: ResponsiveLayout, row: number, col: number, expected: number): Promise<void> {
  await expect.poll(async () => color((await samples(page, [cellPoint(layout,row,col)]))[0]!), { timeout: 8000 }).toBe(expected);
}
async function start(page: Page, url: string): Promise<void> {
  await page.goto(url, { waitUntil: "domcontentloaded" });
  await expect(page.locator("canvas")).toBeVisible();
  const { width, height } = page.viewportSize()!; const layout = computeResponsiveLayout(width, height);
  await waitForCell(page, layout, 0, 2, 0x438ad8);
  await waitForCell(page, layout, 0, 0, 0x40516d);
}
async function place(page: Page, layout: ResponsiveLayout, game: GameSession, id: PieceId, row: number, col: number): Promise<void> {
  const tray = new PieceTrayView(); tray.render(layout, game.remainingPieceIds); const slot = tray.getSlot(id);
  expect(slot).not.toBeNull();
  await page.mouse.move(slot!.pieceOrigin.x + slot!.cellSize / 2, slot!.pieceOrigin.y + slot!.cellSize / 2);
  await page.mouse.down(); await page.mouse.move(...cellPoint(layout,row,col), { steps: 4 }); await page.mouse.up();
  const result = game.placePiece(id, { row, col }); expect(result.accepted).toBe(true);
  if (game.status === "playing") await waitForCell(page, layout, row, col, PIECE_COLORS[id]);
}
async function runPath(page: Page, layout: ResponsiveLayout, moves: typeof win | typeof loss): Promise<GameSession> {
  const game = new GameSession(); for (const [id,row,col] of moves) await place(page,layout,game,id,row,col); return game;
}
async function expectVictory(page: Page, layout: ResponsiveLayout): Promise<void> {
  // The prominent mint CTA exists only on the completed victory card.
  const button = layout.resultButton;
  await expect.poll(async () => color((await samples(page, [[button.x + 8,button.y + button.height / 2]]))[0]!), { timeout: 10000 }).toBe(0x73d6a3);
}
async function installAudioProbe(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const w = window as unknown as { probe: { context?: AudioContext; analyser?: AnalyserNode; sample?: AudioBuffer; decoded: number; oscillators: number; voices: number; meows: number } };
    w.probe = { decoded: 0, oscillators: 0, voices: 0, meows: 0 };
    const connect = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function(this: AudioNode, destination: AudioNode, ...args: unknown[]) {
      if (destination instanceof AudioDestinationNode) {
        const analyser = this.context.createAnalyser(); analyser.fftSize = 2048;
        Reflect.apply(connect, this, [analyser]); Reflect.apply(connect, analyser, [destination]);
        w.probe.analyser = analyser; w.probe.context = this.context as AudioContext; return destination;
      }
      return Reflect.apply(connect, this, [destination, ...args]);
    } as typeof AudioNode.prototype.connect;
    const decode = AudioContext.prototype.decodeAudioData;
    AudioContext.prototype.decodeAudioData = function(this: AudioContext, data: ArrayBuffer, ...args: unknown[]) {
      const p = Reflect.apply(decode, this, [data, ...args]) as Promise<AudioBuffer>;
      return p.then(buffer => { w.probe.decoded++; w.probe.sample = buffer; return buffer; });
    } as typeof AudioContext.prototype.decodeAudioData;
    const oscillator = AudioContext.prototype.createOscillator;
    AudioContext.prototype.createOscillator = function() { w.probe.oscillators++; return oscillator.call(this); };
    const bufferSource = AudioContext.prototype.createBufferSource;
    AudioContext.prototype.createBufferSource = function() {
      w.probe.voices++; const source = bufferSource.call(this); const start = source.start;
      source.start = function(...args) { if (source.buffer && source.buffer === w.probe.sample) w.probe.meows++; return start.apply(this, args); };
      return source;
    };
  });
}
async function audioState(page: Page) { return page.evaluate(() => { const p = (window as unknown as { probe: { context?: AudioContext; decoded: number; oscillators: number; voices: number; meows: number } }).probe; return { state: p.context?.state, decoded: p.decoded, oscillators: p.oscillators, voices: p.voices, meows: p.meows }; }); }

test("static validation: one self-contained file, original assets and bundled notices", async ({ page }) => {
  const files = readdirSync(resolve("dist-playable")); expect(files).toEqual(["index.html"]);
  const html = readFileSync(artifact, "utf8"), bytes = Buffer.byteLength(html);
  expect(bytes).toBeLessThan(5_000_000); expect(html).toContain("Bundled dependency notices:"); expect(html).toContain("pixi.js 8.23.0");
  for (const path of ["src/assets/art/cat.webp","src/assets/art/cage-back.webp","src/assets/art/cage-door.webp","src/assets/art/tutorial-hand.webp","src/assets/audio/kitten-mew.ogg"]) {
    const encoded = readFileSync(resolve(path)).toString("base64");
    expect(html.split(encoded)).toHaveLength(2);
  }
  const svgUri = html.match(/data:image\/svg\+xml,[^`\s]+/)?.[0];
  expect(svgUri).toBeTruthy();
  const svg = decodeURIComponent(svgUri!.slice("data:image/svg+xml,".length));
  expect(svg).toContain("SAVE THE CAT!"); expect(svg).toMatch(/id=['"]bottom['"]/);
  expect(svg).toContain("xlink:href");
  expect(svg).not.toMatch(/<(?:script|foreignObject)\b|(?:href|src)\s*=\s*["'](?:https?:|\/\/)/i);
  for (const forbidden of ["__VITE_PRELOAD__", "sourceMappingURL=", "/@vite/client", "__blockRescueDebug", "https://play.google.com/store/apps/details?id=example.game"]) expect(html).not.toContain(forbidden);
  const structure = await page.evaluate(text => {
    const doc = new DOMParser().parseFromString(text, "text/html");
    return { viewport: doc.querySelector('meta[name="viewport"]')?.getAttribute("content"), scripts: [...doc.querySelectorAll("script")].map(el => ({ src: el.getAttribute("src"), text: el.textContent ?? "" })), styles: [...doc.querySelectorAll("style")].map(el => el.textContent ?? ""), external: doc.querySelectorAll('link[rel="stylesheet"],link[rel="preload"],link[rel="modulepreload"],img[src],audio[src],video[src],iframe[src]').length };
  }, html);
  expect(structure.viewport).toContain("width=device-width"); expect(structure.scripts).toHaveLength(1); expect(structure.scripts[0]!.src).toBeNull();
  expect(structure.scripts[0]!.text).not.toMatch(/\bimport\s*\(/);
  expect(structure.scripts[0]!.text).not.toMatch(/(?:^|[;\n])\s*import\s*[\w*{"']/);
  expect(structure.styles).toHaveLength(1); expect(structure.styles[0]).not.toMatch(/@import\b|url\(\s*["']?(?!data:|#)/i);
  expect(structure.external).toBe(0);
  console.log(`Standalone HTML: ${bytes} bytes`);
});

test("isolated file: full win, replay, genuine loss and retry", async ({ page }) => {
  test.setTimeout(90_000); const errors: string[] = []; page.on("pageerror", error => errors.push(error.message));
  await installAudioProbe(page); await start(page, pathToFileURL(file).href); const layout = computeResponsiveLayout(390,844);
  const catPoints = Array.from({ length: 361 }, (_, index) => [layout.cat.x + 3 + (index % 19) * 7, layout.cat.y + 4 + Math.floor(index / 19) * 7] as const);
  const catPixels = await samples(page, catPoints);
  expect(catPixels.filter(([r,g,b]) => r! > 130 && r! > g! * 1.15 && g! > b! * 1.1).length).toBeGreaterThan(5);
  expect(catPixels.filter(([r,g,b]) => r! > 95 && Math.abs(r! - g!) < 28 && Math.abs(g! - b!) < 35).length).toBeGreaterThan(5);
  await expectLogo(page, layout);
  const tutorialEdge = [layout.board.x + 3, layout.board.y + layout.board.width / 16] as const;
  await expect.poll(async () => (await samples(page,[tutorialEdge]))[0]![0], { timeout: 6000 }).toBeGreaterThan(160);
  await page.mouse.click(8,8); await expect.poll(async () => (await audioState(page)).state).toBe("running");
  await expect.poll(async () => (await samples(page,[tutorialEdge]))[0]![0]).toBeLessThan(160);
  await page.mouse.click(layout.tray.x + layout.tray.width - 22,28); const mutedCount = (await audioState(page)).oscillators;
  const game = await runPath(page, layout, win); expect(game.status).toBe("won");
  const cellPoints = Array.from({ length: 64 }, (_, index) => cellPoint(layout, Math.floor(index / 8), index % 8));
  const completed = await samples(page, [...cellPoints, [layout.locks.x + 86, layout.locks.y + 7]]);
  expect(completed.slice(0,64).map(color)).not.toContain(0x40516d);
  expect(color(completed[64]!)).toBe(0x73d6a3);
  await expectVictory(page,layout);
  const replay = layout.resultReplay; await page.mouse.click(replay.x + replay.width/2, replay.y + replay.height/2);
  await waitForCell(page,layout,0,0,0x40516d);
  const failed = await runPath(page,layout,loss); expect(failed.status).toBe("lost");
  const button = layout.failureButton; const retry = [button.x + button.width / 2, button.y + button.height / 2] as const;
  await expect.poll(async () => color((await samples(page,[[button.x + 10,button.y + button.height / 2]]))[0]!), { timeout:5000 }).toBe(0xffbc70);
  await page.mouse.click(...retry); await waitForCell(page,layout,0,0,0x40516d);
  await place(page,layout,new GameSession(),"P1",0,0); expect((await audioState(page)).oscillators).toBe(mutedCount);
  expect(errors).toEqual([]);
});

test("isolated HTTP: offline win, embedded audio and no additional requests", async ({ page, context }) => {
  test.setTimeout(90_000); serverRequests.length = 0;
  const unexpected: string[] = [], errors: string[] = [];
  context.on("request", request => { if (/^https?:/i.test(request.url()) && request.url() !== httpUrl) unexpected.push(request.url()); });
  page.on("pageerror", error => errors.push(error.message));
  await installAudioProbe(page); await page.goto(httpUrl, { waitUntil: "commit" }); await context.setOffline(true);
  await expect(page.locator("canvas")).toBeVisible(); const layout = computeResponsiveLayout(390,844);
  await waitForCell(page,layout,0,2,0x438ad8); await page.mouse.click(8,8);
  await expect.poll(async () => (await audioState(page)).state).toBe("running");
  await expect.poll(async () => (await audioState(page)).decoded).toBeGreaterThan(0);
  const game = new GameSession(); await place(page,layout,game,"P1",0,0);
  const speaker = { x: layout.tray.x + layout.tray.width - 22, y: 28 };
  await page.mouse.click(speaker.x, speaker.y); await page.mouse.click(speaker.x, speaker.y);
  const peak = await page.evaluate(async () => {
    const analyser = (window as unknown as { probe: { analyser: AnalyserNode } }).probe.analyser;
    const data = new Float32Array(analyser.fftSize); let peak = 0;
    for (let i=0;i<10;i++) { analyser.getFloatTimeDomainData(data); for (const n of data) peak=Math.max(peak,Math.abs(n)); await new Promise(r=>setTimeout(r,10)); } return peak;
  });
  expect(peak).toBeGreaterThan(0.0001);
  await page.evaluate(() => { Object.defineProperty(document,"hidden",{ configurable:true, get: () => true }); document.dispatchEvent(new Event("visibilitychange")); });
  await expect.poll(async () => (await audioState(page)).state).toBe("suspended");
  await page.evaluate(() => { Object.defineProperty(document,"hidden",{ configurable:true, get: () => false }); document.dispatchEvent(new Event("visibilitychange")); });
  await expect.poll(async () => (await audioState(page)).state).toBe("running");
  for (const [id,row,col] of win.slice(1)) await place(page,layout,game,id,row,col);
  expect(game.status).toBe("won"); await expectVictory(page,layout);
  expect((await audioState(page)).voices).toBeGreaterThan(0); expect((await audioState(page)).meows).toBe(1);
  expect(serverRequests).toEqual(["/index.html"]); expect(unexpected).toEqual([]); expect(errors).toEqual([]);
  await context.setOffline(false);
});

test("responsive standalone maintains visible controls and drag mapping", async ({ page }) => {
  test.setTimeout(60000);
  for (const [width,height] of [[320,568],[390,844],[844,390],[1440,900]] as const) {
    await page.setViewportSize({width,height}); await start(page,pathToFileURL(file).href);
    const layout = computeResponsiveLayout(width,height);
    expect(layout.board.x).toBeGreaterThanOrEqual(0); expect(layout.board.x + layout.board.width).toBeLessThanOrEqual(width);
    expect(layout.tray.x + layout.tray.width).toBeLessThanOrEqual(width);
    await place(page,layout,new GameSession(),"P1",0,0);
  }
});

test("exported MRAID host gates drag, pauses rescue and keeps missing CTA unconfigured", async ({ page }) => {
  test.setTimeout(90000); await installHost(page); await installAudioProbe(page);
  await start(page,pathToFileURL(file).href); const layout = computeResponsiveLayout(390,844);
  const game = new GameSession();
  const slots = new PieceTrayView(); slots.render(layout,game.remainingPieceIds); const slot = slots.getSlot("P1")!;
  async function tryDrag() {
    await page.mouse.move(slot.pieceOrigin.x + slot.cellSize / 2,slot.pieceOrigin.y + slot.cellSize / 2);
    await page.mouse.down(); await page.mouse.move(...cellPoint(layout,0,0),{steps:4}); await page.mouse.up();
  }
  await tryDrag(); await waitForCell(page,layout,0,0,0x40516d);
  await page.evaluate(() => { window.__mraidMock.ready(); window.__mraidMock.ready(); });
  await tryDrag(); await waitForCell(page,layout,0,0,0x40516d); expect(await page.evaluate(() => window.__mraidMock.count())).toBe(4);
  await page.evaluate(() => window.__mraidMock.visible(true)); await page.mouse.click(8,8);
  await expect.poll(async () => (await audioState(page)).state).toBe("running");
  await page.mouse.move(slot.pieceOrigin.x + slot.cellSize / 2,slot.pieceOrigin.y + slot.cellSize / 2);
  await page.mouse.down(); await page.mouse.move(...cellPoint(layout,0,0),{steps:4});
  await page.evaluate(() => window.__mraidMock.visible(false)); await page.mouse.up();
  await waitForCell(page,layout,0,0,0x40516d); await expect.poll(async () => (await audioState(page)).state).toBe("suspended");
  await page.evaluate(() => window.__mraidMock.visible(true));
  await expect.poll(async () => (await audioState(page)).state).toBe("running");
  await page.mouse.click(layout.tray.x + layout.tray.width - 22,28); // mute
  const before = (await audioState(page)).oscillators;
  for (const [id,row,col] of win) await place(page,layout,game,id,row,col);
  expect(game.status).toBe("won"); expect((await audioState(page)).oscillators).toBe(before);
  await page.evaluate(() => window.__mraidMock.visible(false));
  const point = cellPoint(layout,0,0); const frozen = (await samples(page,[point]))[0];
  await page.waitForTimeout(650); expect((await samples(page,[point]))[0]).toEqual(frozen);
  await page.evaluate(() => window.__mraidMock.visible(true)); await expectVictory(page,layout);
  expect((await audioState(page)).oscillators).toBe(before);
  const primary = layout.resultButton; await page.mouse.click(primary.x + primary.width/2, primary.y + primary.height/2);
  expect(await page.evaluate(() => window.__mraidMock.opened)).toEqual([]);
  const replay = layout.resultReplay; await page.mouse.click(replay.x + replay.width/2, replay.y + replay.height/2);
  await waitForCell(page,layout,0,0,0x40516d);
  await place(page,layout,new GameSession(),"P1",0,0); expect((await audioState(page)).oscillators).toBe(before);
});

test("test-only configured build routes one intentional CTA through MRAID", async ({ browser }) => {
  test.setTimeout(90000);
  const variantDir = join(temp,"configured");
  await build({ configFile: resolve("vite.playable.config.ts"), logLevel: "silent", build: { outDir: variantDir, emptyOutDir: true }, plugins: [{
    name: "test-only-store-configuration", enforce: "pre", transform(code,id) {
      if (!id.replaceAll("\\", "/").endsWith("/src/platform/config.ts")) return;
      const original = "stores: {},"; if (!code.includes(original)) throw new Error("Expected default store configuration");
      return code.replace(original, 'stores: { android: "https://play.google.com/store/apps/details?id=example.game" },');
    },
  }] });
  const context: BrowserContext = await browser.newContext({ viewport:{width:390,height:844}, userAgent:"Mozilla/5.0 (Linux; Android 12) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36" });
  try {
    const page = await context.newPage(); await installHost(page); await start(page,pathToFileURL(join(variantDir,"index.html")).href);
    await page.evaluate(() => { window.__mraidMock.ready(); window.__mraidMock.visible(true); });
    const layout = computeResponsiveLayout(390,844); const game = await runPath(page,layout,win);
    expect(game.status).toBe("won"); expect(await page.evaluate(() => window.__mraidMock.opened)).toEqual([]);
    await expectVictory(page,layout); const button = layout.resultButton;
    await page.mouse.click(button.x + button.width/2,button.y + button.height/2);
    expect(await page.evaluate(() => window.__mraidMock.opened)).toEqual(["https://play.google.com/store/apps/details?id=example.game"]);
    const replay = layout.resultReplay; await page.mouse.click(replay.x + replay.width/2,replay.y + replay.height/2);
    await waitForCell(page,layout,0,0,0x40516d); expect(await page.evaluate(() => window.__mraidMock.opened)).toHaveLength(1);
  } finally { await context.close(); unlinkSync(join(variantDir,"index.html")); rmdirSync(variantDir); }
});

test("standard production build renders the same logo", async ({ page }) => {
  const root = resolve("dist");
  test.skip(!existsSync(join(root,"index.html")), "Run npm run build to verify the optional standard output");
  const normalServer = createServer((request, response) => {
    const pathname = decodeURIComponent(new URL(request.url ?? "/", "http://localhost").pathname);
    const target = resolve(root, `.${pathname === "/" ? "/index.html" : pathname}`);
    if ((!target.startsWith(root + sep) && target !== root) || !existsSync(target)) { response.writeHead(404); response.end(); return; }
    const types: Record<string,string> = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".webp":"image/webp", ".svg":"image/svg+xml" };
    response.writeHead(200,{"Content-Type":types[extname(target)] ?? "application/octet-stream"}); response.end(readFileSync(target));
  });
  await new Promise<void>(done => normalServer.listen(0,"127.0.0.1",done));
  try {
    const address=normalServer.address(); if (!address || typeof address === "string") throw new Error("server failed");
    const errors: string[]=[]; page.on("pageerror",error=>errors.push(error.message));
    await start(page,`http://127.0.0.1:${address.port}/index.html`);
    await expectLogo(page,computeResponsiveLayout(390,844)); expect(errors).toEqual([]);
  } finally { await new Promise<void>((done,reject)=>normalServer.close(error=>error ? reject(error) : done())); }
});
