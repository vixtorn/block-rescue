import type { AdBridge, CtaResult, MraidHost, MraidListener, StoreDestinations } from "./AdBridge";

export function isMraidHost(value: unknown): value is MraidHost {
  if (!value || typeof value !== "object") return false;
  const host = value as Record<string, unknown>;
  return ["getState", "isViewable", "addEventListener", "removeEventListener", "open"].every(key => typeof host[key] === "function");
}

export function storeUrl(stores: StoreDestinations, userAgent: string, touchPoints: number): string | null {
  const android = /android/i.test(userAgent);
  const ios = /iphone|ipad|ipod/i.test(userAgent) || (/macintosh/i.test(userAgent) && touchPoints > 1);
  const value = android ? stores.android : ios ? stores.ios : undefined;
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || url.port || url.hash) return null;
    if (android && url.hostname === "play.google.com" && url.pathname === "/store/apps/details" && /^[a-zA-Z][\w]*(\.[a-zA-Z][\w]*)+$/.test(url.searchParams.get("id") ?? "") && [...url.searchParams.keys()].every(key => key === "id") && url.searchParams.getAll("id").length === 1) return url.href;
    if (ios && url.hostname === "apps.apple.com" && /^\/(?:[a-z]{2}\/)?app\/(?:[a-z0-9-]+\/)?id\d+\/?$/i.test(url.pathname) && !url.search) return url.href;
  } catch { /* Invalid configuration is never navigated to. */ }
  return null;
}

export class MraidBridge implements AdBridge {
  ready = false;
  private disposed = false;
  private started = false;
  private failed = false;
  private viewable = false;
  private hidden = true;
  private exposed: boolean | null = null;
  private interacted = false;
  private readonly listeners = new Set<(active: boolean) => void>();
  private readonly registered: Array<[string, MraidListener]> = [];
  constructor(private readonly host: MraidHost, private readonly doc: Document, private readonly stores: StoreDestinations, private readonly userAgent: string, private readonly touchPoints: number) {}
  get active(): boolean { return this.ready && !this.disposed && !this.doc.hidden && !this.hidden && this.viewable && this.exposed !== false; }
  initialize(): void {
    if (this.started || this.disposed) return;
    this.started = true;
    this.doc.addEventListener("visibilitychange", this.changed);
    try {
      if (this.host.getState() === "loading") {
        this.add("ready", this.onReady);
        if (this.host.getState() !== "loading") this.onReady();
      } else this.onReady();
    } catch { this.fail(); }
  }
  subscribe(listener: (active: boolean) => void): () => void { this.listeners.add(listener); return () => this.listeners.delete(listener); }
  noteGameplayInteraction(): void { if (this.active) this.interacted = true; }
  openCta(): CtaResult {
    if (!this.active || !this.interacted) return "failed";
    const url = storeUrl(this.stores, this.userAgent, this.touchPoints);
    if (!url) return "unconfigured";
    try { this.host.open(url); return "opened"; } catch { return "failed"; }
  }
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true; this.ready = false;
    this.doc.removeEventListener("visibilitychange", this.changed);
    for (const [event, listener] of this.registered) { try { this.host.removeEventListener(event, listener); } catch { /* host teardown */ } }
    this.registered.length = 0; this.listeners.clear();
  }
  private add(event: string, listener: MraidListener): void { this.host.addEventListener(event, listener); this.registered.push([event, listener]); }
  private readonly onReady: MraidListener = () => {
    if (this.disposed || this.ready || this.failed) return;
    try {
      const state = this.host.getState();
      if (state === "loading") return;
      if (!["default", "expanded", "hidden", "resized"].includes(state)) { this.fail(); return; }
      this.hidden = state === "hidden";
      this.viewable = this.host.isViewable() === true;
      this.add("viewableChange", this.onViewable);
      this.add("stateChange", this.onState);
      try { this.add("exposureChange", this.onExposure); } catch { /* optional on older hosts */ }
      this.ready = true; this.changed();
    } catch { this.fail(); }
  };
  private readonly onViewable: MraidListener = (value) => { if (typeof value !== "boolean") { this.fail(); return; } this.viewable = value; this.changed(); };
  private readonly onState: MraidListener = (value) => { if (typeof value !== "string" || !["default", "expanded", "hidden", "resized", "loading"].includes(value)) { this.fail(); return; } this.hidden = value === "hidden" || value === "loading"; this.changed(); };
  private readonly onExposure: MraidListener = (value) => { if (typeof value === "number" && Number.isFinite(value)) { this.exposed = value > 0; this.changed(); } };
  private readonly changed = (): void => { if (!this.disposed) for (const listener of this.listeners) listener(this.active); };
  private fail(): void { this.failed = true; this.ready = false; this.viewable = false; this.changed(); }
}
