import type { AdBridge, AdConfiguration } from "./AdBridge";
import { DemoBridge } from "./DemoBridge";
import { isMraidHost, MraidBridge } from "./MraidBridge";

export function createAdBridge(config: AdConfiguration, host: unknown, doc: Document, userAgent: string, touchPoints: number, demoCta: () => void): AdBridge {
  if (config.mode === "demo") return new DemoBridge(doc, demoCta);
  if (isMraidHost(host)) return new MraidBridge(host, doc, config.stores, userAgent, touchPoints);
  // An explicitly requested or malformed host fails closed, never falls back to demo.
  return new DemoBridge(doc, demoCta, config.mode === "auto" && host == null);
}
