import { Container, Graphics, Sprite, type Texture } from "pixi.js";
import type { ResponsiveLayout } from "../layout/ResponsiveLayout";
import type { PieceSlot } from "./PieceTrayView";

export class TutorialView {
  readonly container = new Container();
  private readonly graphics = new Graphics();
  private readonly hand: Sprite;
  private idle = 0;
  private elapsed = 0;
  private interrupted = false;
  active = false;

  constructor(texture: Texture) {
    this.hand = new Sprite(texture);
    this.hand.anchor.set(0.13, 0.43);
    this.hand.visible = false;
    this.container.addChild(this.graphics, this.hand);
  }

  interact(): void { this.idle = 0; this.active = false; this.interrupted = true; this.graphics.clear(); this.hand.visible = false; }
  reset(): void { this.interact(); }

  update(delta: number, layout: ResponsiveLayout, slot: PieceSlot | null, playing: boolean, dragging: boolean): void {
    if (!playing || dragging || !slot || this.interrupted) { this.active = false; this.graphics.clear(); this.hand.visible = false; return; }
    this.idle += delta;
    if (this.idle < (this.interrupted ? 7 : 1.5)) return;
    this.active = true;
    this.elapsed += delta;
    const t = Math.min(1, (this.elapsed % 2.8) / 1.8);
    const ease = t * t * (3 - 2 * t);
    const size = layout.board.width / 8;
    const startX = slot.pieceOrigin.x + slot.cellSize / 2;
    const startY = slot.pieceOrigin.y + slot.cellSize / 2;
    const endX = layout.board.x + size * 0.5;
    const endY = layout.board.y + size * 0.5;
    const x = startX + (endX - startX) * ease;
    const y = startY + (endY - startY) * ease;
    this.graphics.clear();
    for (const [row, col] of [[0,0],[1,0],[1,1]]) {
      this.graphics.roundRect(layout.board.x + col! * size + 3, layout.board.y + row! * size + 3, size - 6, size - 6, 4)
        .stroke({ color: 0xffe39d, width: 3, alpha: 0.8 });
    }
    this.graphics.roundRect(slot.hitArea.x + 3, slot.hitArea.y + 3, slot.hitArea.width - 6, slot.hitArea.height - 6, 7)
      .stroke({ color: 0xffdf8b, width: 2, alpha: 0.7 });
    this.hand.visible = true;
    const handSize = Math.min(100, Math.max(68, size * 2.1));
    this.hand.width = handSize; this.hand.height = handSize;
    this.hand.position.set(x, y);
  }
}
