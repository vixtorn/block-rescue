export type CtaResult = "opened" | "unconfigured" | "failed";
export interface AdBridge {
  readonly ready: boolean;
  readonly active: boolean;
  initialize(): void;
  subscribe(listener: (active: boolean) => void): () => void;
  noteGameplayInteraction(): void;
  openCta(): CtaResult;
  dispose(): void;
}
export interface StoreDestinations { readonly android?: string; readonly ios?: string }
export interface AdConfiguration {
  readonly mode: "auto" | "mraid" | "demo";
  readonly stores: StoreDestinations;
  readonly safeArea: { readonly top: number; readonly bottom: number };
}
export type MraidListener = (...args: unknown[]) => void;
export interface MraidHost {
  getState(): string;
  isViewable(): boolean;
  addEventListener(event: string, listener: MraidListener): void;
  removeEventListener(event: string, listener: MraidListener): void;
  open(url: string): void;
}
