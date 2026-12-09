import { chromium, expect, test } from "@playwright/test";

test("system Chrome: trusted desktop and touch gestures activate unmuted audio", async () => {
  test.setTimeout(45_000);
  // Headless Playwright normally adds --mute-audio; removing that switch does not change autoplay policy.
  const browser = await chromium.launch({ channel: "chrome", headless: true, ignoreDefaultArgs: ["--mute-audio"] });
  try {
    for (const mobile of [false, true]) {
      const context = await browser.newContext({ viewport: { width:390, height:844 }, hasTouch:mobile, isMobile:mobile });
      const page = await context.newPage();
      await page.addInitScript(() => {
        document.addEventListener("pointerdown", event => { (window as unknown as { lastTrusted: boolean }).lastTrusted = event.isTrusted; }, true);
      });
      await page.goto("http://127.0.0.1:4173/");
      await expect.poll(async () => page.evaluate(() => !!window.__blockRescueDebug?.getSnapshot())).toBe(true);
      expect((await page.evaluate(() => window.__blockRescueDebug!.getSnapshot()!)).audioDiagnostics?.contextState).toBe("not-created");
      const s = await page.evaluate(() => window.__blockRescueDebug!.getSnapshot()!);
      const x = s.layout.tray.x + s.layout.tray.width - 22;
      if (mobile) await page.touchscreen.tap(x,28); else await page.mouse.click(x,28);
      await expect.poll(async () => (await page.evaluate(() => window.__blockRescueDebug!.getSnapshot()!)).audioState).toBe("ready");
      const diagnostics = (await page.evaluate(() => window.__blockRescueDebug!.getSnapshot()!)).audioDiagnostics!;
      expect(await page.evaluate(() => (window as unknown as { lastTrusted: boolean }).lastTrusted)).toBe(true);
      expect(diagnostics.lastUserActivation).toBe(true);
      expect(diagnostics.contextState).toBe("running");
      expect(diagnostics.masterGain).toBeGreaterThan(0);
      expect(diagnostics.destinationChannels).toBeGreaterThan(0);
      let peak = 0;
      for (let i=0;i<15;i++) {
        const d = (await page.evaluate(() => window.__blockRescueDebug!.getSnapshot()!)).audioDiagnostics!;
        peak = Math.max(peak,d.peak); await page.waitForTimeout(10);
      }
      expect(peak).toBeGreaterThan(0.0001);
      console.log(`${mobile ? "touch" : "desktop"} Chrome output: ${JSON.stringify({ ...diagnostics, peak })}`);
      if (mobile) await page.touchscreen.tap(x,28); else await page.mouse.click(x,28);
      expect((await page.evaluate(() => window.__blockRescueDebug!.getSnapshot()!)).audioState).toBe("muted");
      if (mobile) await page.touchscreen.tap(x,28); else await page.mouse.click(x,28);
      await expect.poll(async () => (await page.evaluate(() => window.__blockRescueDebug!.getSnapshot()!)).audioState).toBe("ready");
      await context.close();
    }
  } finally { await browser.close(); }
});

test("a stalled activation becomes retryable and a later native gesture recovers", async ({ page }) => {
  await page.addInitScript(() => {
    const original = AudioContext.prototype.resume;
    let first = true;
    let blocked = true;
    AudioContext.prototype.resume = function() {
      if (first) { first = false; return new Promise<void>(() => {}); }
      blocked = false; return original.call(this);
    };
    const actual = Object.getOwnPropertyDescriptor(AudioContext.prototype, "state") ?? Object.getOwnPropertyDescriptor(BaseAudioContext.prototype, "state")!;
    Object.defineProperty(AudioContext.prototype, "state", { configurable:true, get() { return blocked ? "suspended" : actual.get!.call(this); } });
  });
  await page.goto("/"); await expect.poll(async () => page.evaluate(() => !!window.__blockRescueDebug?.getSnapshot())).toBe(true);
  const s = await page.evaluate(() => window.__blockRescueDebug!.getSnapshot()!);
  await page.mouse.click(s.layout.tray.x + s.layout.tray.width - 22,28);
  await expect.poll(async () => (await page.evaluate(() => window.__blockRescueDebug!.getSnapshot()!)).audioState, { timeout:5000 }).toBe("unavailable");
  await page.mouse.click(s.layout.tray.x + s.layout.tray.width - 22,28);
  await expect.poll(async () => (await page.evaluate(() => window.__blockRescueDebug!.getSnapshot()!)).audioState).toBe("ready");
});

test("hidden documents stop voices and suspend the context", async ({ page }) => {
  await page.goto("/"); await expect.poll(async () => page.evaluate(() => !!window.__blockRescueDebug?.getSnapshot())).toBe(true);
  await page.mouse.click(8,8);
  await expect.poll(async () => (await page.evaluate(() => window.__blockRescueDebug!.getSnapshot()!)).audioState).toBe("ready");
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { configurable:true, get:() => true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect.poll(async () => (await page.evaluate(() => window.__blockRescueDebug!.getSnapshot()!)).audioDiagnostics?.contextState).toBe("suspended");
  expect((await page.evaluate(() => window.__blockRescueDebug!.getSnapshot()!)).audioDiagnostics?.activeVoices).toBe(0);
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { configurable:true, get:() => false });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.mouse.click(8,8);
  await expect.poll(async () => (await page.evaluate(() => window.__blockRescueDebug!.getSnapshot()!)).audioState).toBe("ready");
});
