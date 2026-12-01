import { Container, Graphics, Text } from "pixi.js";
import type { GameStatus } from "../game/types";
import type { Point, Rect, ResponsiveLayout } from "../layout/ResponsiveLayout";

export class RescueHudView {
  readonly container = new Container();
  private readonly graphics = new Graphics();
  private readonly title = makeText("SAVE THE CAT!", 24, 0xf4f7ff, "left", "900");
  private readonly progress = makeText("0 / 3 LOCKS", 11, 0xffd66e, "left", "800");
  private readonly objective = makeText("Clear 3 lines to rescue the cat", 13, 0xd1dbef, "center", "600");
  private readonly instruction = makeText("Drag blocks onto the board", 12, 0xaebbd1, "center", "600");
  private readonly restartLabel = makeText("RESTART", 12, 0xeaf1ff, "center", "800");
  private readonly muteLabel = makeText("SOUND OFF", 10, 0xeaf1ff, "center", "800");
  private restartRect: Rect | null = null;
  private muteRect: Rect | null = null;

  constructor() {
    this.container.addChild(this.graphics, this.title, this.progress, this.objective, this.instruction, this.restartLabel, this.muteLabel);
  }

  render(layout: ResponsiveLayout, locksOpened: number, status: GameStatus, muted: boolean, time = 0): void {
    const { orientation } = layout;
    this.graphics.clear();
    this.title.style.fontSize = orientation === "portrait" ? (layout.width < 350 ? 21 : 23) : 20;
    this.title.position.set(layout.title.x, layout.title.y);
    this.progress.text = `${Math.min(3, locksOpened)} / 3 LOCKS`;
    this.progress.position.set(layout.locks.x + 62, layout.locks.y + 3);
    this.objective.style.fontSize = orientation === "portrait" ? 13 : 12;
    this.objective.position.set(layout.objective.x + layout.objective.width / 2, layout.objective.y + layout.objective.height / 2);
    this.instruction.style.fontSize = orientation === "portrait" ? 12 : 11;
    this.instruction.position.set(
      layout.instruction.x + layout.instruction.width / 2,
      layout.instruction.y + layout.instruction.height / 2,
    );

    this.restartRect = layout.restartButton;
    this.graphics
      .roundRect(layout.restartButton.x, layout.restartButton.y, layout.restartButton.width, layout.restartButton.height, 12)
      .fill({ color: 0x263d60, alpha: 0.96 })
      .stroke({ color: 0x58749c, width: 1.5 });
    this.restartLabel.position.set(
      layout.restartButton.x + layout.restartButton.width / 2,
      layout.restartButton.y + layout.restartButton.height / 2,
    );
    this.restartLabel.style.fontSize = orientation === "portrait" ? 11 : 10;

    const mute = layout.trayMode === "row"
      ? { x: layout.tray.x + layout.tray.width - 76, y: Math.min(layout.height - 32, layout.instruction.y + 22), width: 76, height: 28 }
      : { x: layout.restartButton.x, y: layout.restartButton.y - 36, width: layout.restartButton.width, height: 28 };
    this.muteRect = mute;
    this.graphics.roundRect(mute.x, mute.y, mute.width, mute.height, 6).fill(0x263d60);
    this.muteLabel.text = muted ? "SOUND OFF" : "SOUND ON";
    this.muteLabel.position.set(mute.x + mute.width / 2, mute.y + mute.height / 2);

    this.drawLocks(layout.locks, locksOpened);
    this.drawCat(layout.cat, status === "won", locksOpened, time);
  }

  hitRestart(point: Point): boolean {
    return this.restartRect ? contains(this.restartRect, point) : false;
  }
  hitMute(point: Point): boolean { return this.muteRect ? contains(this.muteRect, point) : false; }

  private drawLocks(origin: Point, locksOpened: number): void {
    for (let index = 0; index < 3; index += 1) {
      const x = origin.x + index * 18;
      const y = origin.y;
      const open = index < locksOpened;
      const color = open ? 0xffd66e : 0x8292ac;
      if (open) {
        this.graphics
          .moveTo(x + 5, y + 9)
          .lineTo(x + 5, y + 5)
          .quadraticCurveTo(x + 5, y, x + 10, y)
          .quadraticCurveTo(x + 15, y, x + 15, y + 5)
          .stroke({ color, width: 2.5 });
      } else {
        this.graphics.roundRect(x + 4, y, 11, 11, 5).stroke({ color, width: 2.5 });
      }
      this.graphics.roundRect(x + 2, y + 8, 15, 12, 3).fill({ color, alpha: 0.96 });
      this.graphics.circle(x + 9.5, y + 13, 1.4).fill(0x172b49);
    }
  }

  private drawCat(rect: Rect, rescued: boolean, locksOpened: number, time: number): void {
    const x = rect.x;
    const y = rect.y;
    const width = rect.width;
    const height = rect.height;
    const centerX = x + width / 2;
    const headY = y + height * 0.47 + Math.sin(time * (rescued ? 5 : 2)) * (rescued ? 2.5 : 0.7);
    const radius = Math.min(width, height) * 0.32;
    const catX = rescued ? x + width * 0.62 : centerX;

    // Cage bars stay visible until the real session reaches its win state.
    if (!rescued) {
      this.graphics.roundRect(x + 2, y + 1, width - 4, height - 2, 8).stroke({ color: 0x91a2bd, width: 2 });
      for (let index = 1; index <= 3; index += 1) {
        const barX = x + (width * index) / 4;
        this.graphics.moveTo(barX, y + 3).lineTo(barX, y + height - 3).stroke({ color: 0x91a2bd, width: 1.4, alpha: 0.9 });
      }
    } else {
      this.graphics
        .moveTo(x + 9, y + height - 3)
        .lineTo(x + 9, y + 5)
        .lineTo(x + width - 9, y + 5)
        .lineTo(x + width - 9, y + height - 3)
        .stroke({ color: 0x91a2bd, width: 2 });
      this.graphics.moveTo(x + 10, y + 7).lineTo(x - 1, y + 2).stroke({ color: 0x91a2bd, width: 2 });
    }

    this.graphics
      .moveTo(catX - radius * 0.8, headY - radius * 0.45)
      .lineTo(catX - radius * 0.75, headY - radius * 1.5)
      .lineTo(catX - radius * 0.05, headY - radius * 0.9)
      .closePath()
      .fill(0xf3a27a);
    this.graphics
      .moveTo(catX + radius * 0.15, headY - radius * 0.9)
      .lineTo(catX + radius * 0.8, headY - radius * 1.45)
      .lineTo(catX + radius * 0.78, headY - radius * 0.35)
      .closePath()
      .fill(0xf3a27a);
    this.graphics.ellipse(catX, headY + radius * 0.8, radius * 0.72, radius * 0.65).fill(0xde873f);
    this.graphics.circle(catX, headY, radius).fill(0xf4a54f);
    this.graphics.ellipse(catX, headY + radius * 0.36, radius * 0.48, radius * 0.3).fill(0xffd6a0);
    const eyeHeight = time % 4 < 0.14 ? 0.8 : Math.max(1.2, radius * 0.08);
    this.graphics.ellipse(catX - radius * 0.34, headY - radius * 0.03, Math.max(1.2, radius * 0.08), eyeHeight).fill(0x20304c);
    this.graphics.ellipse(catX + radius * 0.34, headY - radius * 0.03, Math.max(1.2, radius * 0.08), eyeHeight).fill(0x20304c);
    this.graphics.circle(catX, headY + radius * 0.24, Math.max(1.2, radius * 0.08)).fill(0xbd695b);
    if (locksOpened > 0) {
      this.graphics.moveTo(catX - radius * 0.18, headY + radius * 0.44)
        .quadraticCurveTo(catX, headY + radius * (locksOpened > 1 ? 0.73 : 0.6), catX + radius * 0.18, headY + radius * 0.44)
        .stroke({ color: 0x784638, width: 1.5 });
    }
  }
}

function makeText(
  text: string,
  fontSize: number,
  fill: number,
  align: "left" | "center",
  fontWeight: "600" | "700" | "800" | "900",
): Text {
  const label = new Text({
    text,
    style: { fontFamily: "Arial, sans-serif", fontSize, fontWeight, fill, align, lineHeight: fontSize * 1.2 },
  });
  label.anchor.set(align === "center" ? 0.5 : 0, 0.5);
  return label;
}

function contains(rect: Rect, point: Point): boolean {
  return point.x >= rect.x && point.x <= rect.x + rect.width && point.y >= rect.y && point.y <= rect.y + rect.height;
}
