import { Container, Graphics } from "pixi.js";
import type { Point, ResponsiveLayout } from "../layout/ResponsiveLayout";
import type { BoardState, Position } from "../game/types";
import { drawBlock } from "./drawBlock";
import { RESCUE, easedProgress } from "../fx/RescueTimeline";

export interface PlacementPreview {
  readonly cells: readonly Position[];
  readonly valid: boolean;
}

export class BoardView {
  readonly container = new Container();
  private readonly graphics = new Graphics();
  private layout: ResponsiveLayout | null = null;
  private colors: (number | null)[][] = Array.from({ length: 8 }, () => Array<number | null>(8).fill(null));

  constructor() {
    this.container.addChild(this.graphics);
  }

  colorCells(cells: readonly Position[], color: number): void {
    for (const { row, col } of cells) this.colors[row]![col] = color;
  }

  resetColors(): void { this.colors = Array.from({ length: 8 }, () => Array<number | null>(8).fill(null)); }
  getColors(): (number | null)[][] { return this.colors.map(row => [...row]); }

  render(layout: ResponsiveLayout, board: BoardState, preview: PlacementPreview | null, celebrationAge = -1): void {
    this.layout = layout;
    const { x, y, width } = layout.board;
    const cellSize = width / 8;
    const gap = Math.max(2, cellSize * 0.055);

    this.container.position.set(x, y);
    this.graphics.clear();
    this.graphics.roundRect(0, 0, width, width, Math.max(8, cellSize * 0.18)).fill(0x172b49);

    for (let row = 0; row < 8; row += 1) {
      for (let col = 0; col < 8; col += 1) {
        const cellX = col * cellSize + gap;
        const cellY = row * cellSize + gap;
        const cellWidth = cellSize - gap * 2;
        const occupied = board[row]?.[col] === true;
        this.graphics.roundRect(cellX, cellY, cellWidth, cellWidth, Math.max(2, cellSize * 0.08)).fill(0x40516d);
        if (occupied) {
          const clear = celebrationAge < 0 ? 0 : easedProgress(celebrationAge, RESCUE.cascade + row * 0.085, RESCUE.cascade + row * 0.085 + 0.29);
          if (clear < 1) {
            const size = cellWidth * (1 - clear);
            drawBlock(this.graphics, cellX + (cellWidth - size) / 2, cellY + (cellWidth - size) / 2 + clear * cellSize * 0.12, size, this.colors[row]?.[col] ?? 0x438ad8);
          }
        }
      }
    }

    if (preview) {
      for (const { row, col } of preview.cells) {
        if (row < 0 || row >= 8 || col < 0 || col >= 8) {
          continue;
        }
        const cellX = col * cellSize + gap;
        const cellY = row * cellSize + gap;
        const cellWidth = cellSize - gap * 2;
        const color = preview.valid ? 0x73d6a3 : 0xff837a;
        this.graphics
          .roundRect(cellX, cellY, cellWidth, cellWidth, Math.max(2, cellSize * 0.1))
          .fill({ color, alpha: 0.82 })
          .stroke({ color: preview.valid ? 0xc5ffe0 : 0xffd5cf, width: Math.max(2, cellSize * 0.055) });
        if (!preview.valid) {
          const inset = cellWidth * 0.34;
          this.graphics
            .moveTo(cellX + inset, cellY + inset)
            .lineTo(cellX + cellWidth - inset, cellY + cellWidth - inset)
            .moveTo(cellX + cellWidth - inset, cellY + inset)
            .lineTo(cellX + inset, cellY + cellWidth - inset)
            .stroke({ color: 0x542f41, width: Math.max(2, cellSize * 0.07) });
        }
      }
    }
  }

  cellAtPoint(point: Point): Position | null {
    if (!this.layout) {
      return null;
    }
    const { x, y, width } = this.layout.board;
    const col = Math.floor((point.x - x) / (width / 8));
    const row = Math.floor((point.y - y) / (width / 8));
    if (row < 0 || row >= 8 || col < 0 || col >= 8) {
      return null;
    }
    return { row, col };
  }

  anchorAtPoint(point: Point, grabCell: Position): Position {
    if (!this.layout) {
      return { row: -1, col: -1 };
    }
    const { x, y, width } = this.layout.board;
    const cellSize = width / 8;
    return {
      row: Math.floor((point.y - y) / cellSize) - grabCell.row,
      col: Math.floor((point.x - x) / cellSize) - grabCell.col,
    };
  }

  getCellSize(): number {
    return this.layout ? this.layout.board.width / 8 : 0;
  }
}
