import { Container, Graphics, Text } from "pixi.js";
import { getPiece, PIECE_IDS } from "../game/pieces";
import type { PieceId, Position } from "../game/types";
import type { Point, Rect, ResponsiveLayout } from "../layout/ResponsiveLayout";

export interface PieceSlot {
  readonly id: PieceId;
  readonly hitArea: Rect;
  readonly pieceOrigin: Point;
  readonly cellSize: number;
}

export const PIECE_COLORS: Record<PieceId, number> = {
  L3: 0xf29a45,
  I2: 0x5ec783,
  I4: 0xa179e8,
};

export class PieceTrayView {
  readonly container = new Container();
  private readonly graphics = new Graphics();
  private readonly labels = new Map<PieceId, Text>();
  private layout: ResponsiveLayout | null = null;
  private available = new Set<PieceId>(PIECE_IDS);
  private hidden = new Set<PieceId>();
  private slots = new Map<PieceId, PieceSlot>();

  constructor() {
    this.container.addChild(this.graphics);
    for (const pieceId of PIECE_IDS) {
      const label = new Text({
        text: pieceId,
        style: { fontFamily: "Arial, sans-serif", fontSize: 13, fontWeight: "700", fill: 0xe8efff },
      });
      label.anchor.set(0.5, 0.5);
      this.labels.set(pieceId, label);
      this.container.addChild(label);
    }
  }

  render(layout: ResponsiveLayout, remainingPieces: readonly PieceId[]): void {
    this.layout = layout;
    this.available = new Set(remainingPieces);
    this.slots.clear();
    this.graphics.clear();
    const { tray } = layout;
    this.container.position.set(0, 0);
    this.graphics.roundRect(tray.x, tray.y, tray.width, tray.height, 16).fill({ color: 0x172b49, alpha: 0.92 });

    const gap = layout.trayMode === "row" ? 6 : 8;
    const slotWidth = layout.trayMode === "row" ? (tray.width - gap * 2) / 3 : tray.width;
    const slotHeight = layout.trayMode === "row" ? tray.height : (tray.height - gap * 2) / 3;

    PIECE_IDS.forEach((pieceId, index) => {
      const slot: Rect = layout.trayMode === "row"
        ? { x: tray.x + index * (slotWidth + gap), y: tray.y, width: slotWidth, height: slotHeight }
        : { x: tray.x, y: tray.y + index * (slotHeight + gap), width: slotWidth, height: slotHeight };
      const piece = getPiece(pieceId);
      const columns = Math.max(...piece.cells.map((cell) => cell.col)) + 1;
      const rows = Math.max(...piece.cells.map((cell) => cell.row)) + 1;
      const cellSize = Math.min(
        layout.trayMode === "row" ? 19 : 24,
        (slot.width - 16) / columns,
        (slot.height - 28) / rows,
      );
      const pieceOrigin = {
        x: slot.x + (slot.width - columns * cellSize) / 2,
        y: slot.y + (slot.height - 22 - rows * cellSize) / 2,
      };
      this.slots.set(pieceId, { id: pieceId, hitArea: slot, pieceOrigin, cellSize });

      const label = this.labels.get(pieceId)!;
      label.position.set(slot.x + slot.width / 2, slot.y + slot.height - 12);
      label.visible = this.available.has(pieceId) && !this.hidden.has(pieceId);
      label.alpha = this.hidden.has(pieceId) ? 0 : 1;

      const isVisible = this.available.has(pieceId) && !this.hidden.has(pieceId);
      if (!isVisible) {
        return;
      }

      this.graphics
        .roundRect(slot.x + 2, slot.y + 2, slot.width - 4, slot.height - 4, 12)
        .fill({ color: 0x263d60, alpha: 0.8 });
      for (const cell of piece.cells) {
        const x = pieceOrigin.x + cell.col * cellSize;
        const y = pieceOrigin.y + cell.row * cellSize;
        this.graphics
          .roundRect(x + 1, y + 1, cellSize - 2, cellSize - 2, Math.max(2, cellSize * 0.14))
          .fill(PIECE_COLORS[pieceId])
          .stroke({ color: 0xfff4dc, width: Math.max(1, cellSize * 0.06), alpha: 0.55 });
      }
    });
  }

  hitTest(point: Point): PieceId | null {
    for (const pieceId of PIECE_IDS) {
      const slot = this.slots.get(pieceId);
      if (
        !this.available.has(pieceId) ||
        this.hidden.has(pieceId) ||
        !slot ||
        !contains(slot.hitArea, point)
      ) {
        continue;
      }
      return pieceId;
    }
    return null;
  }

  grabCell(pieceId: PieceId, point: Point): Position {
    const slot = this.slots.get(pieceId);
    if (!slot) {
      return { row: 0, col: 0 };
    }
    const piece = getPiece(pieceId);
    let nearest = piece.cells[0]!;
    let nearestDistance = Number.POSITIVE_INFINITY;
    for (const cell of piece.cells) {
      const centerX = slot.pieceOrigin.x + (cell.col + 0.5) * slot.cellSize;
      const centerY = slot.pieceOrigin.y + (cell.row + 0.5) * slot.cellSize;
      const distance = (centerX - point.x) ** 2 + (centerY - point.y) ** 2;
      if (distance < nearestDistance) {
        nearest = cell;
        nearestDistance = distance;
      }
    }
    return { row: nearest.row, col: nearest.col };
  }

  hide(pieceId: PieceId): void {
    this.hidden.add(pieceId);
    if (this.layout) {
      this.render(this.layout, [...this.available]);
    }
  }

  show(pieceId: PieceId): void {
    this.hidden.delete(pieceId);
    if (this.layout) {
      this.render(this.layout, [...this.available]);
    }
  }

  clearTransientState(): void {
    this.hidden.clear();
  }

  getSlot(pieceId: PieceId): PieceSlot | null {
    return this.slots.get(pieceId) ?? null;
  }

  getSlots(): readonly PieceSlot[] {
    return [...this.slots.values()].filter((slot) => this.available.has(slot.id));
  }
}

function contains(rect: Rect, point: Point): boolean {
  return point.x >= rect.x && point.x <= rect.x + rect.width && point.y >= rect.y && point.y <= rect.y + rect.height;
}
