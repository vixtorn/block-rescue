import { Container, Graphics } from "pixi.js";
import type { ResponsiveLayout } from "../layout/ResponsiveLayout";

export class EffectsController {
  readonly container = new Container();
  private readonly graphics = new Graphics();
  age = -1;
  constructor() { this.container.addChild(this.graphics); }
  start(): void { if (this.age < 0) this.age = 0; }
  reset(): void { this.age = -1; this.graphics.clear(); }
  update(delta: number, layout: ResponsiveLayout): void {
    if (this.age < 0 || this.age >= 2.3) return;
    this.age += delta; this.graphics.clear();
    const board = layout.board;
    if (this.age < 0.85) {
      const waveX = board.x + board.width * Math.max(0, (this.age - 0.15) / 0.7);
      this.graphics.roundRect(board.x, board.y, board.width, board.height, 8).fill({ color: 0xfff5bb, alpha: Math.max(0, 0.24 - this.age * 0.22) });
      this.graphics.rect(waveX - 9, board.y, 18, board.height).fill({ color: 0xffffff, alpha: 0.28 });
    }
    if (this.age >= 0.85 && this.age < 1.8) {
      const row = Math.min(7, Math.floor((this.age - 0.85) / 0.1));
      for (let i = 0; i < 8; i++) {
        const x = board.x + (i + 0.5) * board.width / 8;
        const y = board.y + (row + 0.5) * board.height / 8;
        this.graphics.circle(x, y - (this.age - 0.85) * 10, 2.2).fill({ color: 0xffd984, alpha: 0.75 });
      }
    }
  }
}
