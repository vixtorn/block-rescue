import { Container, Graphics } from "pixi.js";
import type { ResponsiveLayout } from "../layout/ResponsiveLayout";
import type { PieceSlot } from "./PieceTrayView";

export class TutorialView {
  readonly container = new Container();
  private readonly graphics = new Graphics();
  private idle = 0;
  private elapsed = 0;
  private interrupted = false;
  active = false;

  constructor() { this.container.addChild(this.graphics); }

  interact(): void { this.idle = 0; this.active = false; this.interrupted = true; this.graphics.clear(); }
  reset(): void { this.idle = 0; this.elapsed = 0; this.interrupted = false; this.active = false; this.graphics.clear(); }

  update(delta: number, layout: ResponsiveLayout, slot: PieceSlot | null, playing: boolean, dragging: boolean): void {
    if (!playing || dragging || !slot) { this.active = false; this.graphics.clear(); return; }
    this.idle += delta;
    if (this.idle < (this.interrupted ? 7 : 1.5)) return;
    this.active = true;
    this.elapsed += delta;
    const t = Math.min(1, (this.elapsed % 2.8) / 1.8);
    const ease = t * t * (3 - 2 * t);
    const size = layout.board.width / 8;
    const startX = slot.pieceOrigin.x + slot.cellSize / 2;
    const startY = slot.pieceOrigin.y + slot.cellSize / 2;
    const endX = layout.board.x + size * 2.5;
    const endY = layout.board.y + size * 3.5;
    const x = startX + (endX - startX) * ease;
    const y = startY + (endY - startY) * ease;
    this.graphics.clear();
    for (const [row, col] of [[3,2],[4,2],[4,3]]) {
      this.graphics.roundRect(layout.board.x + col! * size + 3, layout.board.y + row! * size + 3, size - 6, size - 6, 4)
        .stroke({ color: 0xffe39d, width: 3, alpha: 0.8 });
    }
    this.graphics.roundRect(slot.hitArea.x + 3, slot.hitArea.y + 3, slot.hitArea.width - 6, slot.hitArea.height - 6, 7)
      .stroke({ color: 0xffdf8b, width: 2, alpha: 0.7 });
    this.graphics.circle(x + 9, y + 14, 11).fill({ color: 0x0b1a31, alpha: 0.3 });
    this.graphics.roundRect(x + 1, y + 2, 18, 22, 7).fill(0xffe5bd).stroke({ color: 0x9b6953, width: 1.5 });
    this.graphics.roundRect(x + 1, y - 10, 7, 22, 4).fill(0xffe5bd).stroke({ color: 0x9b6953, width: 1.2 });
  }
}
