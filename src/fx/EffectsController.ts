import { Container, Graphics } from "pixi.js";
import type { ResponsiveLayout } from "../layout/ResponsiveLayout";
import { RESCUE } from "./RescueTimeline";

export class EffectsController {
  readonly container = new Container();
  private readonly graphics = new Graphics();
  age = -1;
  constructor() { this.container.addChild(this.graphics); }
  start(): void { if (this.age < 0) this.age = 0; }
  reset(): void { this.age = -1; this.graphics.clear(); }
  update(delta: number, layout: ResponsiveLayout, colors: readonly (readonly (number | null)[])[]): void {
    if (this.age < 0 || this.age >= RESCUE.end) return;
    this.age += delta; this.graphics.clear();
    const board = layout.board;
    if (this.age < RESCUE.wave) {
      this.graphics.roundRect(board.x, board.y, board.width, board.height, 8)
        .stroke({ color: 0xffe8a1, width: 2, alpha: 0.35 * (1 - this.age / RESCUE.wave) });
    }
    if (this.age >= RESCUE.wave && this.age < RESCUE.cascade) {
      const waveX = board.x + board.width * (this.age - RESCUE.wave) / (RESCUE.cascade - RESCUE.wave);
      this.graphics.rect(waveX - 5, board.y, 10, board.height).fill({ color: 0xffffff, alpha: 0.18 });
    }
    if (this.age >= RESCUE.cascade && this.age < RESCUE.door) {
      const row = Math.min(7, Math.floor((this.age - RESCUE.cascade) / 0.085));
      for (let i = 0; i < 8; i++) {
        const x = board.x + (i + 0.5) * board.width / 8;
        const y = board.y + (row + 0.5) * board.height / 8;
        this.graphics.circle(x, y - 3, 2.2).fill({ color: colors[row]?.[i] ?? 0x438ad8, alpha: 0.75 });
      }
    }
    if (this.age >= RESCUE.kitten && this.age < RESCUE.endCard) {
      const t = (this.age - RESCUE.kitten) / (RESCUE.endCard - RESCUE.kitten);
      for (let i = 0; i < 8; i++) {
        const angle = i * Math.PI / 4;
        const radius = layout.cat.width * (0.35 + 0.35 * t);
        const x = layout.cat.x + layout.cat.width * 0.75 + Math.cos(angle) * radius;
        const y = layout.cat.y + layout.cat.height * 0.45 + Math.sin(angle) * radius;
        this.graphics.star(x, y, 5, 3.5, 1.5).fill({ color: 0xffd66e, alpha: 1 - t });
      }
    }
  }
}
