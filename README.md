# Block Rescue: Save the Cat!

A portrait-first HTML5 playable prototype: fit seven fixed pieces into an 8×8 board to rescue a kitten. Pieces are replenished from a deterministic queue; an incomplete board with no legal move ends the game.

Built with TypeScript, PixiJS v8, Vite, Vitest and Playwright. The gameplay engine is independent of rendering.

```sh
npm ci
npm run dev -- --host 127.0.0.1 --port 5173
npm test
npm run test:e2e
npm run build
```

The P4.1 Vite production build is a 707,835-byte raw multi-file portfolio demo; single-file export and physical-device verification are pending. Artwork and sound provenance are documented in [ASSETS.md](ASSETS.md).

In an ordinary browser, PLAY NOW emits the `block-rescue:cta` event and reports that no store destination is configured. Replay resets the puzzle and preserves the sound preference.

In a host that supplies a valid MRAID interface, the bridge waits for readiness and viewability, and pauses input, animation, and audio while hidden. Set `mode` to `mraid` in `src/platform/config.ts` to fail closed when a host is required; `auto` detects a provided host, while `demo` explicitly selects browser behavior. Set verified Android and iOS HTTPS store URLs in that trusted configuration before using the real CTA. They are currently absent, so no store will open. Host-specific top and bottom safe-area insets can also be configured there; the default zero insets require validation and configuration for the target ad unit.

The mock host in `tests/AdBridge.test.ts` and `e2e/mraid.spec.ts` exercises initialization, visibility, audio and CTA behavior without a real SDK. This is not advertising-network certification or an upload-ready creative: single-file packaging, configured stores, safe-area validation, real SDK testing, iOS mute-switch behavior and physical-device testing remain necessary.
