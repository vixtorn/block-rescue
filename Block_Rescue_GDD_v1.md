# Block Rescue: Save the Cat! — Game Design Document

**Rules revision:** P3.2, full-board rescue. The earlier three-line and lock objective is preserved in the P2 Git checkpoint and is superseded by this document.

## Creative brief

An original, portrait-first, casual block puzzle playable for a Playable Factory portfolio. Place all pieces to fill an 8×8 board and rescue an orange cat. The guided playtime target is 15–30 seconds; measure actual play before making a performance claim. No copied game assets, additional levels, backend, accounts, score, store links, or random generation.

## Rules

- The board is an 8×8 binary grid. There are no rotations and invalid drops do not change the board or consume a piece.
- Three pieces are available at once. A successful placement replaces its tray slot with the next piece from the deterministic queue, until the queue is exhausted.
- Completed rows and columns remain occupied. A newly completed row may produce feedback but no gameplay clear.
- Win only when all 64 cells are occupied. Lose when no currently available piece has a legal placement and the board is incomplete.
- Progress is `(occupied - initialOccupied) / (64 - initialOccupied)`.
- On a win, preserve the full authoritative board while a visual wave and cascade run before the result. On a loss, preserve the board and offer Retry. Retry and Replay restore the starting board, queue and progress while preserving the player's sound preference.
- The tutorial illustrates one possible first placement once per playable instance and stops on interaction; it does not force or execute a move.

## Level 01

`#` is occupied; `.` is empty. Coordinates are zero-indexed. Initially 43 cells are occupied and 21 are empty. Distinct piece-shaped pockets make the opening easier to read; legal mistakes can still cause a genuine loss.

```text
.##..#..
..#.##..
########
...##.##
#####..#
...#####
########
..######
```

Seven fixed pieces (row, column offsets), in queue order:

| ID | Offsets |
|---|---|
| P1 | (0,0), (1,0), (1,1) |
| P2 | (0,0), (0,1), (0,2) |
| P3 | (0,0), (0,1), (1,0) |
| P4 | (0,0), (0,1) |
| P5 | (0,0), (0,1), (1,0), (1,1) |
| P6 | (0,0), (1,0), (1,1) |
| P7 | (0,0), (0,1), (0,2) |

Winning anchors: P1 (0,0), P4 (7,0), P2 (5,0), P5 (0,6), P3 (0,3), P6 (3,5), P7 (3,0). Losing anchors: P1 (0,0), P4 (0,6), P3 (0,3), P2 (5,0), P6 (3,5), P7 (3,0). Both are validated against the real session. The original nine-piece, 37-occupied-cell puzzle is preserved in the development-only `tests/fixtures/original-level.json`.

## Presentation and platform

Use a compact progress indicator, cat and cage, visible tray, green/red previews, and a short objective. A failed state keeps the board visible with a Retry action. The success overlay follows the board celebration. Audio is optional and attempts to start only after user interaction; it must represent actual readiness, respect user mute, and stop when hidden.

P4.2.1 uses the original path-based Street Arcade SAVE THE CAT! logo in the HUD. The failure panel reads NO MORE MOVES and Give it another try!, with RETRY in its lower-right corner. Retry keeps the existing reset and mute behavior.

After the final placement, a highlight wave leads into a presentation-only row cascade, then the cage opens and the kitten hops free. The end card enters at approximately 2.85 seconds and features the kitten, “CAT RESCUED!”, “You saved the cat!”, PLAY NOW, and Replay. In this local demo PLAY NOW emits a `block-rescue:cta` intent and displays that the store destination is not configured; Replay resets the puzzle while retaining mute preference and does not restart the tutorial.

TypeScript strict, PixiJS v8, Vite, Vitest, and Playwright. `GridEngine` and `GameSession` remain independent of PixiJS. Portrait and landscape use one responsive layout. The host-provided MRAID bridge starts gameplay only when ready and viewable, pauses while hidden, and uses `mraid.open` only after gameplay and a player activation. P4.2 exports a single self-contained `dist-playable/index.html` for review. Store URLs and host-specific safe areas require trusted configuration; no real destinations are supplied. This artifact is not yet certified or upload-ready: real-SDK, iOS mute-switch and physical-device validation remain outstanding. The existing WebP assets do not support iOS 13; preserve the artwork with lossless PNG alternatives for that target. Older iOS support for the Ogg meow also needs validation or a compatible encoding.

## Quality gates

Verify deterministic solvability, queue and area, valid and invalid placements, no row clearing, terminal outcomes and reset, audio readiness and mute behavior, input cancellation and resizing, and the win sequence using automated tests. Test 320×568, 320×844, 360×640, 390×844, 412×915, 768×1024, 844×390 and 1440×900. Distinguish emulation from physical-device testing and report actual measured build size and timing.
