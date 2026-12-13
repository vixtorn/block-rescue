import type { AdConfiguration } from "./AdBridge";

// Replace only with trusted, verified store destinations and host-specific overlay insets.
export const AD_CONFIG: AdConfiguration = {
  mode: "auto",
  stores: {},
  safeArea: { top: 0, bottom: 0 },
};
