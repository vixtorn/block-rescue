import { describe, expect, it, vi } from "vitest";
import { createAdBridge } from "../src/platform/createAdBridge";
import { MraidBridge, storeUrl } from "../src/platform/MraidBridge";
import type { MraidHost, MraidListener } from "../src/platform/AdBridge";

class MockDocument extends EventTarget {
  hidden = false;
  visibility(hidden: boolean) { this.hidden = hidden; this.dispatchEvent(new Event("visibilitychange")); }
  asDocument(): Document { return this as unknown as Document; }
}
class MockMraid implements MraidHost {
  state = "loading";
  viewable = false;
  failOpen = false;
  readonly opened: string[] = [];
  readonly listeners = new Map<string, Set<MraidListener>>();
  getState() { return this.state; }
  isViewable() { return this.viewable; }
  addEventListener(event: string, listener: MraidListener) { if (!this.listeners.has(event)) this.listeners.set(event, new Set()); this.listeners.get(event)!.add(listener); }
  removeEventListener(event: string, listener: MraidListener) { this.listeners.get(event)?.delete(listener); }
  open(url: string) { if (this.failOpen) throw new Error("host failure"); this.opened.push(url); }
  emit(event: string, ...args: unknown[]) { for (const listener of this.listeners.get(event) ?? []) listener(...args); }
  count() { return [...this.listeners.values()].reduce((sum, set) => sum + set.size, 0); }
}
const stores = { android: "https://play.google.com/store/apps/details?id=example.game", ios: "https://apps.apple.com/us/app/example/id123456" };
const config = { mode: "auto", stores: {}, safeArea: { top: 0, bottom: 0 } } as const;

describe("advertisement bridges", () => {
  it("uses the browser demo only for an absent host and fails closed for explicit or malformed hosts", () => {
    const doc = new MockDocument(), intent = vi.fn();
    const demo = createAdBridge(config, undefined, doc.asDocument(), "", 0, intent);
    demo.initialize(); expect(demo.ready).toBe(true); expect(demo.active).toBe(true);
    expect(demo.openCta()).toBe("unconfigured"); expect(intent).toHaveBeenCalledOnce();
    doc.visibility(true); expect(demo.active).toBe(false); expect(demo.openCta()).toBe("failed"); demo.dispose();
    for (const bridge of [createAdBridge({ ...config, mode: "mraid" }, undefined, doc.asDocument(), "", 0, intent), createAdBridge(config, {}, doc.asDocument(), "", 0, intent)]) {
      bridge.initialize(); expect(bridge.ready).toBe(false); expect(bridge.active).toBe(false); expect(bridge.openCta()).toBe("failed"); bridge.dispose();
    }
  });
  it("waits for ready and viewability, combines visibility signals, and removes listeners", () => {
    const doc = new MockDocument(), host = new MockMraid();
    const bridge = new MraidBridge(host, doc.asDocument(), stores, "Android", 0);
    const changes: boolean[] = []; bridge.subscribe(active => changes.push(active));
    bridge.initialize(); expect(bridge.ready).toBe(false); expect(bridge.active).toBe(false);
    host.emit("ready"); expect(bridge.ready).toBe(false);
    host.state = "default"; host.emit("ready"); host.emit("ready"); expect(bridge.ready).toBe(true); expect(bridge.active).toBe(false);
    expect(host.count()).toBe(4);
    host.emit("viewableChange", true); expect(bridge.active).toBe(true);
    host.emit("exposureChange", 0); expect(bridge.active).toBe(false);
    host.emit("exposureChange", 100); expect(bridge.active).toBe(true);
    host.emit("stateChange", "hidden"); expect(bridge.active).toBe(false);
    host.emit("stateChange", "default"); expect(bridge.active).toBe(true);
    doc.visibility(true); expect(bridge.active).toBe(false); doc.visibility(false); expect(bridge.active).toBe(true);
    expect(changes).toContain(false); expect(changes).toContain(true);
    bridge.dispose(); expect(host.count()).toBe(0); host.emit("ready"); expect(bridge.active).toBe(false);
  });
  it("opens only a configured platform store after gameplay, and recovers from host errors", () => {
    const doc = new MockDocument(), host = new MockMraid(); host.state = "default"; host.viewable = true;
    const bridge = new MraidBridge(host, doc.asDocument(), stores, "Android", 0); bridge.initialize();
    expect(bridge.openCta()).toBe("failed"); bridge.noteGameplayInteraction();
    host.failOpen = true; expect(bridge.openCta()).toBe("failed"); host.failOpen = false;
    expect(bridge.openCta()).toBe("opened"); expect(host.opened).toEqual([stores.android]);
    host.emit("viewableChange", false); expect(bridge.openCta()).toBe("failed"); expect(host.opened).toHaveLength(1); bridge.dispose();
    expect(storeUrl(stores, "Mozilla/5.0 (Macintosh)", 5)).toBe(stores.ios);
    expect(storeUrl(stores, "iPhone", 0)).toBe(stores.ios);
    expect(storeUrl(stores, "Desktop", 0)).toBeNull();
    expect(storeUrl({ android: "https://play.google.com.evil.test/store/apps/details?id=example.game" }, "Android", 0)).toBeNull();
    expect(storeUrl({ android: "javascript:alert(1)" }, "Android", 0)).toBeNull();
    expect(storeUrl({ ios: "https://apps.apple.com/us/app/id123?next=https://evil.test" }, "iPhone", 0)).toBeNull();
    const ipadHost = new MockMraid(); ipadHost.state = "default"; ipadHost.viewable = true;
    const ipad = new MraidBridge(ipadHost, doc.asDocument(), stores, "Mozilla/5.0 (Macintosh)", 5);
    ipad.initialize(); ipad.noteGameplayInteraction(); expect(ipad.openCta()).toBe("opened"); expect(ipadHost.opened).toEqual([stores.ios]); ipad.dispose();
    const missing = new MraidBridge(host, doc.asDocument(), {}, "Android", 0); host.viewable = true;
    missing.initialize(); missing.noteGameplayInteraction(); expect(missing.openCta()).toBe("unconfigured"); expect(host.opened).toHaveLength(1); missing.dispose();
  });
  it("fails safely on host errors and ignores readiness after disposal", () => {
    const doc = new MockDocument(), host = new MockMraid();
    const bridge = new MraidBridge(host, doc.asDocument(), {}, "Android", 0); bridge.initialize();
    bridge.dispose(); host.state = "default"; host.viewable = true; host.emit("ready"); expect(bridge.active).toBe(false); expect(host.count()).toBe(0);
    const broken = new MockMraid(); broken.getState = () => { throw new Error("bad host"); };
    const other = new MraidBridge(broken, doc.asDocument(), {}, "Android", 0); other.initialize(); expect(other.active).toBe(false); other.dispose();
  });
});
