import { Container, Graphics } from "pixi.js";
import type { MoveResult } from "../game/GameSession";
import type { ResponsiveLayout } from "../layout/ResponsiveLayout";

export class EffectsController {
  readonly container = new Container();
  private readonly graphics = new Graphics();
  private age = 2;
  private rows: readonly number[] = [];
  private columns: readonly number[] = [];
  private lockStart = 0;
  private lockEnd = 0;

  constructor() { this.container.addChild(this.graphics); }
  play(result: Extract<MoveResult, { accepted: true }>): void {
    this.rows = result.clearedRows; this.columns = result.clearedColumns;
    this.lockEnd = result.locksOpened;
    this.lockStart = Math.max(0, this.lockEnd - this.rows.length - this.columns.length);
    this.age = 0;
  }
  reset(): void { this.age = 2; this.graphics.clear(); }
  update(delta: number, layout: ResponsiveLayout): void {
    if (this.age >= 1.15) return;
    this.age += delta;
    this.graphics.clear();
    const size = layout.board.width / 8;
    const flash = Math.max(0, 1 - this.age / 0.5) * 0.7;
    for (const row of this.rows) this.graphics.rect(layout.board.x, layout.board.y + row * size, layout.board.width, size).fill({ color: 0xffecb1, alpha: flash });
    for (const col of this.columns) this.graphics.rect(layout.board.x + col * size, layout.board.y, size, layout.board.height).fill({ color: 0xffecb1, alpha: flash });
    for (let i = this.lockStart; i < this.lockEnd; i++) {
      const x = layout.locks.x + i * 18 + 9;
      const y = layout.locks.y + 9;
      const a = Math.max(0, 1 - this.age / 1.1);
      this.graphics.circle(x, y, 14 + this.age * 16).stroke({ color: 0xffdf80, width: 3, alpha: a });
      for (let j = 0; j < 6; j++) {
        const angle = j * Math.PI / 3;
        const distance = 12 + this.age * 25;
        this.graphics.circle(x + Math.cos(angle) * distance, y + Math.sin(angle) * distance, 2.5 * a).fill({ color: 0xffd46f, alpha: a });
      }
    }
  }
}
