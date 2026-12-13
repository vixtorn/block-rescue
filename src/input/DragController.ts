import { Container, Graphics } from "pixi.js";
import { getPiece } from "../game/pieces";
import { GameSession } from "../game/GameSession";
import type { MoveResult } from "../game/GameSession";
import type { PieceId, Position } from "../game/types";
import type { Point, ResponsiveLayout } from "../layout/ResponsiveLayout";
import { BoardView } from "../ui/BoardView";
import { PIECE_COLORS, PieceTrayView } from "../ui/PieceTrayView";
import { drawBlock } from "../ui/drawBlock";

interface DragControllerOptions {
  readonly canvas: HTMLCanvasElement;
  readonly session: GameSession;
  readonly boardView: BoardView;
  readonly trayView: PieceTrayView;
  readonly ghostLayer: Container;
  readonly getLayout: () => ResponsiveLayout;
  readonly isActive: () => boolean;
  readonly isUiPoint: (point: Point) => boolean;
  readonly activateUiPoint: (point: Point, trusted: boolean) => void;
  readonly onUiPress: (point: Point | null) => void;
  readonly onStateChanged: () => void;
  readonly onInteract: (point: Point, trusted: boolean) => void;
  readonly onFeedback: (kind: "pickup" | "invalid" | "place", result?: MoveResult) => void;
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
  private returning: { pieceId: PieceId; x: number; y: number; targetX: number; targetY: number; scale: number; age: number } | null = null;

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
    if (this.pendingUi) this.options.onUiPress(null);
    if (this.activeDrag) {
      this.options.trayView.show(this.activeDrag.pieceId);
    }
    if (this.returning) this.options.trayView.show(this.returning.pieceId);
    this.returning = null;
    this.activeDrag = null;
    this.activePointerId = null;
    this.pendingUi = false;
    this.ghost.clear();
    this.options.onStateChanged();
  }

  update(delta: number): void {
    const returning = this.returning;
    if (!returning) return;
    returning.age += delta;
    const t = Math.min(1, returning.age / 0.25);
    const eased = 1 - (1 - t) ** 3;
    this.ghost.position.set(returning.x + (returning.targetX - returning.x) * eased, returning.y + (returning.targetY - returning.y) * eased);
    this.ghost.scale.set(1 + (returning.scale - 1) * eased);
    this.ghost.alpha = 0.9;
    if (t === 1) {
      this.options.trayView.show(returning.pieceId);
      this.returning = null; this.ghost.clear(); this.ghost.scale.set(1);
      this.options.onStateChanged();
    }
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
    if (!this.options.isActive() || this.activePointerId !== null || (event.pointerType === "mouse" && event.button !== 0)) {
      return;
    }
    if (this.returning) this.cancel();

    const point = this.toScreenPoint(event);
    this.options.onInteract(point, event.isTrusted);
    if (this.options.isUiPoint(point)) {
      this.activePointerId = event.pointerId;
      this.pendingUi = true;
      this.options.onUiPress(point);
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
    this.options.onFeedback("pickup");
    this.capturePointer(event.pointerId);
    this.updateDrag(point);
  };

  private readonly onPointerMove = (event: PointerEvent): void => {
    if (event.cancelable) {
      event.preventDefault();
    }
    if (this.options.isActive() && event.pointerId === this.activePointerId && this.pendingUi) {
      const point = this.toScreenPoint(event);
      this.options.onUiPress(this.options.isUiPoint(point) ? point : null);
      return;
    }
    if (!this.options.isActive() || event.pointerId !== this.activePointerId || !this.activeDrag) {
      return;
    }
    this.updateDrag(this.toScreenPoint(event));
  };

  private readonly onPointerUp = (event: PointerEvent): void => {
    if (event.cancelable) {
      event.preventDefault();
    }
    if (!this.options.isActive() || event.pointerId !== this.activePointerId) {
      return;
    }
    const point = this.toScreenPoint(event);
    if (this.pendingUi) {
      this.options.onUiPress(null);
      if (this.options.isUiPoint(point)) {
        this.options.activateUiPoint(point, event.isTrusted);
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
        this.options.onFeedback("place", result);
        this.options.trayView.show(drag.pieceId);
        this.finishDrag();
        this.options.onStateChanged();
        return;
      }
    }
    this.options.onFeedback("invalid");
    const slot = this.options.trayView.getSlot(drag.pieceId);
    if (slot) {
      this.returning = { pieceId: drag.pieceId, x: this.ghost.x, y: this.ghost.y,
        targetX: slot.pieceOrigin.x, targetY: slot.pieceOrigin.y,
        scale: slot.cellSize / this.options.boardView.getCellSize(), age: 0 };
      this.activeDrag = null; this.activePointerId = null;
      this.options.onStateChanged();
    } else this.cancel();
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
    this.ghost.scale.set(1.04);
    this.ghost.alpha = this.options.boardView.cellAtPoint(point) ? 0.48 : 0.9;
    this.ghost.position.set(point.x - grabX, point.y - grabY);
    for (const cell of getPiece(drag.pieceId).cells) {
      drawBlock(this.ghost, cell.col * size + 1, cell.row * size + 1, size - 2, PIECE_COLORS[drag.pieceId]);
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
