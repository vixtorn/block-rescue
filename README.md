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

The Vite build currently emits a multi-file web application. This is a work-in-progress portfolio demo; MRAID and single-file ad export are not implemented. Physical-device verification is pending. Artwork and sound provenance are documented in [ASSETS.md](ASSETS.md).
