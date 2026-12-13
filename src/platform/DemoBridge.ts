import type { AdBridge, CtaResult } from "./AdBridge";

export class DemoBridge implements AdBridge {
  ready = false;
  private disposed = false;
  private readonly listeners = new Set<(active: boolean) => void>();
  constructor(private readonly doc: Document, private readonly onCta: () => void, private readonly allowed = true) {}
  get active(): boolean { return this.allowed && this.ready && !this.disposed && !this.doc.hidden; }
  initialize(): void {
    if (this.ready || this.disposed || !this.allowed) return;
    this.ready = true; this.doc.addEventListener("visibilitychange", this.changed); this.changed();
  }
  subscribe(listener: (active: boolean) => void): () => void { this.listeners.add(listener); return () => this.listeners.delete(listener); }
  noteGameplayInteraction(): void {}
  openCta(): CtaResult { if (!this.active) return "failed"; this.onCta(); return "unconfigured"; }
  dispose(): void { if (this.disposed) return; this.disposed = true; this.doc.removeEventListener("visibilitychange", this.changed); this.listeners.clear(); }
  private readonly changed = (): void => { for (const listener of this.listeners) listener(this.active); };
}
