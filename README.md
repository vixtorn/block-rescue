<h1 align="center">Block Rescue: Save the Cat!</h1>
<p align="center">Interactive HTML5 Playable Ad</p>
<p align="center"><a href="https://block-rescue-swart.vercel.app/"><strong>Play the live demo →</strong></a></p>
<p align="center">
  <img alt="TypeScript strict mode" src="https://img.shields.io/badge/TypeScript-Strict-3178C6?style=flat" />
  <img alt="PixiJS version 8" src="https://img.shields.io/badge/PixiJS-v8-E91E63?style=flat" />
  <img alt="Vite" src="https://img.shields.io/badge/Vite-Build-646CFF?style=flat" />
  <img alt="MRAID integration" src="https://img.shields.io/badge/MRAID-Integration-3C6E71?style=flat" />
</p>

## Gameplay showcase

<table>
  <tr>
    <td align="center" width="33%"><img src="docs/screenshots/gameplay.webp" alt="Initial puzzle board with the kitten in its cage and three available pieces" width="100%" /><br /><sub>Gameplay</sub></td>
    <td align="center" width="33%"><img src="docs/screenshots/victory.webp" alt="Cat rescued victory screen with Play Now and Replay actions" width="100%" /><br /><sub>Victory</sub></td>
    <td align="center" width="33%"><img src="docs/screenshots/retry.webp" alt="No More Moves panel with the Retry button" width="100%" /><br /><sub>Retry</sub></td>
  </tr>
</table>

## About the project

Block Rescue is a portrait-first playable ad built around a compact block-placement puzzle. Drag seven deterministic pieces onto an 8×8 board and fill every cell to free the kitten. A full board starts the rescue celebration; a board with no legal move shows a failure panel and Retry. Replay returns to the original puzzle after a win.

## Technical highlights

- **TypeScript and PixiJS v8** power the interface, drag interactions, and portrait-first responsive rendering.
- An independent gameplay engine handles deterministic pieces, collision checks, board state, and genuine win and loss conditions.
- A coordinated rescue sequence combines the board cascade, cage opening, kitten animation, and Web Audio effects.
- A lightweight MRAID bridge handles host readiness, viewability, audio suppression, and player-initiated CTA routing.
- Vite produces both a conventional web build and a self-contained, offline-capable HTML playable.

## Architecture

| Area | Responsibility |
| --- | --- |
| `src/game/` | `GridEngine` validates placements; `GameSession` owns the board, piece queue, progress, and outcome. |
| `src/scenes/`, `src/ui/`, `src/input/` | PixiJS scenes and views render the game and connect pointer input to session actions. |
| `src/fx/`, `src/audio/` | The rescue timeline and effects coordinate presentation and sound independently of the winning board. |
| `src/platform/` | Browser-demo and MRAID bridges manage host lifecycle and CTA behavior. |
| `src/layout/` | Shared responsive geometry keeps rendering, controls, and drag mapping aligned. |

## Build and run

Install dependencies and start the local development server:

```sh
npm ci
npm run dev -- --host 127.0.0.1 --port 5173
```

Build either output:

```sh
npm run build           # Standard multi-file Vite build in dist/
npm run build:playable  # Standalone dist-playable/index.html
```

The standalone file can be opened directly in a browser. Run the checks with:

```sh
npm test
npm run test:e2e
npm run test:playable
```

Build the standalone artifact before running `test:playable`; build the standard output as well to include its optional rendering check.

## Quality and delivery

At the verified production runtime checkpoint [`5f80892`](https://github.com/vixtorn/block-rescue/commit/5f80892f31762a48c50307dd5ce891ef1f40e424), **55 automated tests passed**: 28 unit, 20 end-to-end, and 7 standalone checks. These are checkpoint results, not a new test run for this documentation update.

The standalone HTML measured **759,873 bytes** (approximately **742.06 KiB**) and was verified offline. The public [Vercel demo](https://block-rescue-swart.vercel.app/) serves the approved runtime; its HTML was verified against the local standalone artifact.

## Known limitations

The playable has not been certified by a commercial advertising network or tested in a real advertising SDK. Physical-device performance and legacy iOS compatibility remain unverified; the existing WebP artwork and Ogg audio need particular attention on older iOS versions. Real app-store destinations are not configured, and host-specific safe areas require validation. In the browser demo, PLAY NOW reports that no store destination is configured; Replay remains available.

See [asset provenance and audio verification](ASSETS.md) and the [game design document](Block_Rescue_GDD_v1.md) for further details.
