import { Container, Graphics } from "pixi.js";
import { getPiece } from "../game/pieces";
import { GameSession } from "../game/GameSession";
import type { PieceId, Position } from "../game/types";
import type { Point, ResponsiveLayout } from "../layout/ResponsiveLayout";
import { BoardView } from "../ui/BoardView";
import { PIECE_COLORS, PieceTrayView } from "../ui/PieceTrayView";

interface DragControllerOptions {
  readonly canvas: HTMLCanvasElement;
  readonly session: GameSession;
  readonly boardView: BoardView;
  readonly trayView: PieceTrayView;
  readonly ghostLayer: Container;
  readonly getLayout: () => ResponsiveLayout;
  readonly isUiPoint: (point: Point) => boolean;
  readonly activateUiPoint: (point: Point) => void;
  readonly onStateChanged: () => void;
}

export interface DragPreviewState {
  readonly pieceId: PieceId;
  readonly anchor: Position;
  readonly valid: boolean;
  readonly pointerType: string;
}

interface ActiveDrag {
  readonly pointerId: number;
  readonly pieceId: PieceId;
  readonly grabCell: Position;
  readonly grabFraction: Point;
  readonly pointerType: string;
  anchor: Position;
  valid: boolean;
  lastPoint: Point;
}

export class DragController {
  private readonly ghost = new Graphics();
  private activeDrag: ActiveDrag | null = null;
  private activePointerId: number | null = null;
  private pendingUi = false;

  constructor(private readonly options: DragControllerOptions) {
    this.options.ghostLayer.addChild(this.ghost);
    this.options.canvas.addEventListener("pointerdown", this.onPointerDown, { passive: false });
    this.options.canvas.addEventListener("pointermove", this.onPointerMove, { passive: false });
    this.options.canvas.addEventListener("pointerup", this.onPointerUp, { passive: false });
    this.options.canvas.addEventListener("pointercancel", this.onPointerCancel, { passive: false });
    this.options.canvas.addEventListener("lostpointercapture", this.onLostPointerCapture);
  }

  getPreviewState(): DragPreviewState | null {
    if (!this.activeDrag) {
      return null;
    }
    const { pieceId, anchor, valid, pointerType } = this.activeDrag;
    return { pieceId, anchor, valid, pointerType };
  }

  cancel(): void {
    if (this.activeDrag) {
      this.options.trayView.show(this.activeDrag.pieceId);
    }
    this.activeDrag = null;
    this.activePointerId = null;
    this.pendingUi = false;
    this.ghost.clear();
    this.options.onStateChanged();
  }

  destroy(): void {
    this.cancel();
    this.options.canvas.removeEventListener("pointerdown", this.onPointerDown);
    this.options.canvas.removeEventListener("pointermove", this.onPointerMove);
    this.options.canvas.removeEventListener("pointerup", this.onPointerUp);
    this.options.canvas.removeEventListener("pointercancel", this.onPointerCancel);
    this.options.canvas.removeEventListener("lostpointercapture", this.onLostPointerCapture);
    this.ghost.destroy();
  }

  private readonly onPointerDown = (event: PointerEvent): void => {
    if (event.cancelable) {
      event.preventDefault();
    }
    if (this.activePointerId !== null || (event.pointerType === "mouse" && event.button !== 0)) {
      return;
    }

    const point = this.toScreenPoint(event);
    if (this.options.isUiPoint(point)) {
      this.activePointerId = event.pointerId;
      this.pendingUi = true;
      this.capturePointer(event.pointerId);
      return;
    }
    if (this.options.session.status !== "playing") {
      return;
    }

    const pieceId = this.options.trayView.hitTest(point);
    if (!pieceId) {
      return;
    }

    const grabCell = this.options.trayView.grabCell(pieceId, point);
    const slot = this.options.trayView.getSlot(pieceId);
    if (!slot) {
      return;
    }

    const rawFractionX = (point.x - slot.pieceOrigin.x) / slot.cellSize - grabCell.col;
    const rawFractionY = (point.y - slot.pieceOrigin.y) / slot.cellSize - grabCell.row;
    this.activePointerId = event.pointerId;
    this.activeDrag = {
      pointerId: event.pointerId,
      pieceId,
      grabCell,
      grabFraction: { x: clamp(rawFractionX, 0, 1), y: clamp(rawFractionY, 0, 1) },
      anchor: { row: -1, col: -1 },
      valid: false,
      pointerType: event.pointerType,
      lastPoint: point,
    };
    this.options.trayView.hide(pieceId);
    this.capturePointer(event.pointerId);
    this.updateDrag(point);
  };

  private readonly onPointerMove = (event: PointerEvent): void => {
    if (event.cancelable) {
      event.preventDefault();
    }
    if (event.pointerId !== this.activePointerId || !this.activeDrag) {
      return;
    }
    this.updateDrag(this.toScreenPoint(event));
  };

  private readonly onPointerUp = (event: PointerEvent): void => {
    if (event.cancelable) {
      event.preventDefault();
    }
    if (event.pointerId !== this.activePointerId) {
      return;
    }
    const point = this.toScreenPoint(event);
    if (this.pendingUi) {
      if (this.options.isUiPoint(point)) {
        this.options.activateUiPoint(point);
      }
      this.activePointerId = null;
      this.pendingUi = false;
      return;
    }
    if (!this.activeDrag) {
      this.activePointerId = null;
      return;
    }

    this.updateDrag(point);
    const drag = this.activeDrag;
    if (drag.valid) {
      const result = this.options.session.placePiece(drag.pieceId, drag.anchor);
      if (result.accepted) {
        this.options.trayView.show(drag.pieceId);
        this.finishDrag();
        this.options.onStateChanged();
        return;
      }
    }
    this.cancel();
  };

  private readonly onPointerCancel = (event: PointerEvent): void => {
    if (event.pointerId === this.activePointerId) {
      this.cancel();
    }
  };

  private readonly onLostPointerCapture = (event: PointerEvent): void => {
    if (event.pointerId === this.activePointerId) {
      this.cancel();
    }
  };

  private updateDrag(point: Point): void {
    const drag = this.activeDrag;
    if (!drag) {
      return;
    }

    const targetPoint = {
      x: point.x,
      y: point.y - (drag.pointerType === "touch" ? Math.min(58, this.options.getLayout().height * 0.09) : 0),
    };
    const anchor = this.options.boardView.anchorAtPoint(targetPoint, drag.grabCell);
    const shape = getPiece(drag.pieceId).cells;
    drag.lastPoint = point;
    drag.anchor = anchor;
    drag.valid = this.options.session.canPlacePiece(drag.pieceId, anchor);

    const preview = shape.map(({ row, col }) => ({ row: anchor.row + row, col: anchor.col + col }));
    this.options.boardView.render(this.options.getLayout(), this.options.session.getBoard(), {
      cells: preview,
      valid: drag.valid,
    });
    this.drawGhost(drag, targetPoint);
  }

  private drawGhost(drag: ActiveDrag, point: Point): void {
    const size = this.options.boardView.getCellSize();
    const grabX = (drag.grabCell.col + drag.grabFraction.x) * size;
    const grabY = (drag.grabCell.row + drag.grabFraction.y) * size;
    this.ghost.clear();
    this.ghost.alpha = 0.86;
    this.ghost.position.set(point.x - grabX, point.y - grabY);
    for (const cell of getPiece(drag.pieceId).cells) {
      this.ghost
        .roundRect(cell.col * size + 1, cell.row * size + 1, size - 2, size - 2, Math.max(2, size * 0.12))
        .fill(PIECE_COLORS[drag.pieceId])
        .stroke({ color: 0xfff3db, width: Math.max(1.5, size * 0.06) });
    }
  }

  private finishDrag(): void {
    this.activeDrag = null;
    this.activePointerId = null;
    this.ghost.clear();
  }

  private toScreenPoint(event: PointerEvent): Point {
    const rect = this.options.canvas.getBoundingClientRect();
    const layout = this.options.getLayout();
    return {
      x: ((event.clientX - rect.left) / Math.max(1, rect.width)) * layout.width,
      y: ((event.clientY - rect.top) / Math.max(1, rect.height)) * layout.height,
    };
  }

  private capturePointer(pointerId: number): void {
    try {
      this.options.canvas.setPointerCapture(pointerId);
    } catch {
      // Synthetic pointer events and older webviews may not allow explicit capture.
    }
  }

}

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value));
}
