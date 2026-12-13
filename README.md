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

The P3.5.2 Vite production build emits a multi-file web application totaling 701,874 raw bytes. This is a work-in-progress portfolio demo; MRAID and single-file ad export are not implemented. Physical-device verification is pending. Artwork and sound provenance are documented in [ASSETS.md](ASSETS.md).

The P3.5.2 victory card's PLAY NOW action emits the `block-rescue:cta` browser event and reports that no store destination is configured. Replay resets the puzzle and preserves the sound preference. No advertising integration or external redirect is included.
