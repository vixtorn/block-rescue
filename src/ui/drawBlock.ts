import { Graphics } from "pixi.js";

/** Shared upper-left lighting for board, tray, and dragged blocks. */
export function drawBlock(graphics: Graphics, x: number, y: number, size: number, color: number): void {
  const radius = Math.max(2, size * 0.09);
  graphics.roundRect(x, y + size * 0.045, size, size * 0.955, radius).fill({ color: 0x09182d, alpha: 0.35 });
  graphics.roundRect(x, y, size, size * 0.91, radius).fill(color);
  graphics.roundRect(x + size * 0.06, y + size * 0.045, size * 0.88, Math.max(1.5, size * 0.08), radius / 2)
    .fill({ color: 0xffffff, alpha: 0.24 });
}
