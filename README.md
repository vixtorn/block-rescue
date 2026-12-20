# Block Rescue: Save the Cat!

**[Play the live demo on Vercel](https://block-rescue-swart.vercel.app/)**

Portfolio release — a publicly accessible, standalone HTML5 playable ad. No installation or sign-in is required.

A portrait-first HTML5 playable ad: fit seven fixed pieces into an 8×8 board to rescue a kitten. Pieces are replenished from a deterministic queue; an incomplete board with no legal move ends the game.

Built with TypeScript, PixiJS v8, Vite, Vitest and Playwright. The gameplay engine is independent of rendering.

```sh
npm ci
npm run dev -- --host 127.0.0.1 --port 5173
npm test
npm run test:e2e
npm run build
npm run build:playable
npm run test:playable
```

`npm run build` produces the ordinary multi-file `dist/` build. `npm run build:playable` produces `dist-playable/index.html` (759,873 bytes for this checkpoint). Open that file directly in a browser for standalone review; run `npm ci` and the build command above to regenerate it. `npm run test:playable` validates and exercises the built file in isolated file and offline HTTP environments. Artwork and sound provenance are documented in [ASSETS.md](ASSETS.md).

P4.2.1 adds an original, path-based Street Arcade logo and a restrained NO MORE MOVES panel with a bottom-right RETRY action. Both passed the user's manual visual acceptance.

In an ordinary browser, PLAY NOW emits the `block-rescue:cta` event and reports that no store destination is configured. Replay resets the puzzle and preserves the sound preference.

In a host that supplies a valid MRAID interface, the bridge waits for readiness and viewability, and pauses input, animation, and audio while hidden. Set `mode` to `mraid` in `src/platform/config.ts` to fail closed when a host is required; `auto` detects a provided host, while `demo` explicitly selects browser behavior. Set verified Android and iOS HTTPS store URLs in that trusted configuration before using the real CTA. They are currently absent, so no store will open. Host-specific top and bottom safe-area insets can also be configured there; the default zero insets require validation and configuration for the target ad unit.

The standalone artifact has been published as a portfolio demo, not as an advertising-network-certified or campaign-ready creative. The verified production runtime is based on commit `5f80892f31762a48c50307dd5ce891ef1f40e424`. At that checkpoint, 28 unit tests, 20 end-to-end tests and 7 standalone tests passed. The live HTML matched the approved standalone artifact byte-for-byte. Configured stores, safe-area validation, real SDK testing, iOS mute-switch behavior and physical-device testing remain necessary. The mock host in `tests/AdBridge.test.ts`, `e2e/mraid.spec.ts` and the standalone checks is test-only.

The existing WebP artwork is unsupported on iOS 13; a lossless PNG encoding of the same artwork is the minimal compatibility remedy. The existing Ogg meow also needs validation or a compatible audio encoding on older iOS WebViews. The standalone JavaScript target is Chrome 67 and Safari 14, but transpilation does not establish device support: browser APIs, WebGL and media decoding still require real-device testing.
