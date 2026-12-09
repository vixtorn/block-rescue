# Block Rescue: Save the Cat! — Game Design Document

**Rules revision:** P3.2, full-board rescue. The earlier three-line and lock objective is preserved in the P2 Git checkpoint and is superseded by this document.

## Creative brief

An original, portrait-first, casual block puzzle playable for a Playable Factory portfolio. Place all pieces to fill an 8×8 board and rescue an orange cat. The guided playtime target is 25–40 seconds; measure actual play before making a performance claim. No copied game assets, additional levels, backend, accounts, score, store links, or random generation.

## Rules

- The board is an 8×8 binary grid. There are no rotations and invalid drops do not change the board or consume a piece.
- Three pieces are available at once. A successful placement replaces its tray slot with the next piece from the deterministic queue, until the queue is exhausted.
- Completed rows and columns remain occupied. A newly completed row may produce feedback but no gameplay clear.
- Win only when all 64 cells are occupied. Lose when no currently available piece has a legal placement and the board is incomplete.
- Progress is `(occupied - initialOccupied) / (64 - initialOccupied)`.
- On a win, preserve the full authoritative board while a visual wave and cascade run before the result. On a loss, preserve the board and offer Retry. Retry and Replay restore the starting board, queue and progress while preserving the player's sound preference.
- The tutorial illustrates one possible first placement once per playable instance and stops on interaction; it does not force or execute a move.

## Level 01

`#` is occupied; `.` is empty. Coordinates are zero-indexed. Initially 37 cells are occupied and 27 are empty.

```text
########
########
#......#
#.......
#.......
#.......
########
########
```

Nine fixed pieces (row, column offsets), in queue order:

| ID | Offsets |
|---|---|
| P1 | (0,0), (1,0), (1,1) |
| P2 | (0,0), (0,1), (0,2) |
| P3 | (0,0), (0,1), (1,0) |
| P4 | (0,0), (0,1) |
| P5 | (0,0), (0,1), (1,0), (1,1) |
| P6 | (0,0), (1,0), (1,1) |
| P7 | (0,0), (0,1), (0,2) |
| P8 | (0,0), (0,1) |
| P9 | (0,0), (0,1), (1,0), (1,1) |

Example winning anchors: P1 (2,1), P2 (2,2), P3 (2,5), P4 (3,3), P5 (3,6), P6 (4,3), P7 (5,5), P8 (4,4), P9 (4,1). The development-only solver validates winning and losing sequences using the real session and queue.

## Presentation and platform

Use a compact progress indicator, cat and cage, visible tray, green/red previews, and a short objective. A failed state keeps the board visible with a Retry action. The success overlay follows the board celebration. Audio is optional and attempts to start only after user interaction; it must represent actual readiness, respect user mute, and stop when hidden.

TypeScript strict, PixiJS v8, Vite, Vitest, and Playwright. `GridEngine` and `GameSession` remain independent of PixiJS. Portrait and landscape use one responsive layout. Target a later Unity Ads profile with no network requests, MRAID provided by the host, and a single-file export; these platform features are not part of P3.2.

## Quality gates

Verify deterministic solvability, queue and area, valid and invalid placements, no row clearing, terminal outcomes and reset, audio readiness and mute behavior, input cancellation and resizing, and the win sequence using automated tests. Test 320×568, 320×844, 360×640, 390×844, 412×915, 768×1024, 844×390 and 1440×900. Distinguish emulation from physical-device testing and report actual measured build size and timing.
