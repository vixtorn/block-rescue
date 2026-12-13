import { Container, Graphics, Sprite, Text, type Texture } from "pixi.js";
import type { GameStatus } from "../game/types";
import type { Point, Rect, ResponsiveLayout } from "../layout/ResponsiveLayout";
import { RESCUE, easedProgress } from "../fx/RescueTimeline";

export interface RescueTextures { readonly cat: Texture; readonly cageBack: Texture; readonly cageDoor: Texture }

export class RescueHudView {
  readonly container = new Container();
  private readonly graphics = new Graphics();
  private readonly title = label("SAVE THE CAT!", 23, 0xf4f7ff, false);
  private readonly progress = label("0%", 11, 0xffd66e, false);
  private readonly objective = label("Fill the board to save the cat!", 13, 0xd1dbef, true);
  private readonly cageBack: Sprite;
  private readonly cageDoor: Sprite;
  private readonly cat: Sprite;
  private muteRect: Rect | null = null;
  private previousProgress = 0;
  private reactionUntil = 0;
  private animationMode: "idle" | "rescue" | "still" = "idle";

  constructor(textures: RescueTextures) {
    this.cageBack = new Sprite(textures.cageBack);
    this.cat = new Sprite(textures.cat);
    this.cat.anchor.set(0.5, 1);
    this.cageDoor = new Sprite(textures.cageDoor);
    this.cageDoor.anchor.set(0.17, 0);
    this.container.addChild(this.graphics, this.cageBack, this.cat, this.cageDoor, this.title, this.progress, this.objective);
  }

  render(layout: ResponsiveLayout, progress: number, status: GameStatus, soundState: "muted" | "ready" | "unavailable" | "waiting", time = 0, celebrationAge = -1): void {
    this.animationMode = status === "won" ? "rescue" : status === "playing" ? "idle" : "still";
    this.graphics.clear();
    this.title.style.fontSize = layout.orientation === "portrait" ? (layout.width < 350 ? 21 : 23) : 20;
    this.title.position.set(layout.title.x, layout.title.y);
    this.progress.text = `${Math.round(progress * 100)}%`;
    this.progress.position.set(layout.locks.x + 96, layout.locks.y + 6);
    this.objective.style.fontSize = layout.trayMode === "row" ? 13 : 11;
    this.objective.position.set(layout.objective.x + layout.objective.width / 2, layout.objective.y + layout.objective.height / 2);
    this.graphics.roundRect(layout.locks.x, layout.locks.y, 88, 14, 5).fill(0x40516d);
    if (progress > 0) this.graphics.roundRect(layout.locks.x, layout.locks.y, 88 * progress, 14, 5).fill(0x73d6a3);

    const mute = { x: layout.trayMode === "column" ? layout.width - 50 : layout.tray.x + layout.tray.width - 44, y: 6, width: 44, height: 44 };
    this.muteRect = mute;
    const sx = mute.x + 11, sy = mute.y + 13;
    this.graphics.moveTo(sx, sy + 6).lineTo(sx + 5, sy + 6).lineTo(sx + 11, sy + 1)
      .lineTo(sx + 11, sy + 21).lineTo(sx + 5, sy + 16).lineTo(sx, sy + 16).closePath().stroke({ color:0xd9e2ef,width:1.7,cap:"round",join:"round" });
    if (soundState === "ready") {
      this.graphics.moveTo(sx + 14, sy + 6).quadraticCurveTo(sx + 21, sy + 11, sx + 14, sy + 16).stroke({ color:0xd9e2ef,width:1.7,cap:"round",join:"round" });
    } else if (soundState === "muted") {
      this.graphics.moveTo(sx + 14, sy + 6).lineTo(sx + 22, sy + 16).moveTo(sx + 22, sy + 6).lineTo(sx + 14, sy + 16).stroke({ color:0xd9e2ef,width:1.7,cap:"round",join:"round" });
    } else {
      this.graphics.circle(sx + 18, sy + 10, 7).fill(0xffc174);
      this.graphics.moveTo(sx + 18, sy + 6).lineTo(sx + 18, sy + 11).stroke({ color:0x20304c,width:2 });
      this.graphics.circle(sx + 18, sy + 14, 1).fill(0x20304c);
    }

    const rect = layout.cat;
    this.cageBack.position.set(rect.x, rect.y);
    this.cageBack.width = rect.width; this.cageBack.height = rect.height;
    if (progress < this.previousProgress) this.reactionUntil = 0;
    if (status === "playing" && ((this.previousProgress < 0.5 && progress >= 0.5) || (this.previousProgress < 0.85 && progress >= 0.85))) this.reactionUntil = time + 0.45;
    this.previousProgress = progress;
    const door = status === "won" ? easedProgress(celebrationAge, RESCUE.door, RESCUE.kitten) : 0;
    const escape = status === "won" ? easedProgress(celebrationAge, RESCUE.kitten, 2.75) : 0;
    const breathing = status === "playing" ? 1 + 0.008 * Math.sin(time * Math.PI * 2 / 2.6) : 1;
    const reaction = status === "playing" && time < this.reactionUntil ? Math.sin((this.reactionUntil - time) / 0.45 * Math.PI) : 0;
    const size = Math.min(rect.width, rect.height) * 0.84 * breathing;
    this.cat.width = size; this.cat.height = size;
    this.cat.position.set(rect.x + rect.width * (0.5 + 0.38 * escape), rect.y + rect.height * 0.925 + (size - Math.min(rect.width, rect.height) * 0.84) * 0.1 - Math.sin(escape * Math.PI) * rect.height * 0.15 - reaction * rect.height * 0.015);
    this.cageDoor.position.set(rect.x + rect.width * 0.17, rect.y);
    this.cageDoor.width = rect.width * (1 - 0.8 * door); this.cageDoor.height = rect.height;
  }

  hitMute(point: Point): boolean {
    const r = this.muteRect;
    return !!r && point.x >= r.x && point.x <= r.x + r.width && point.y >= r.y && point.y <= r.y + r.height;
  }

  diagnostics() {
    return { mode: this.animationMode, bounds: { x: this.cat.x - this.cat.width / 2, y: this.cat.y - this.cat.height, width: this.cat.width, height: this.cat.height } };
  }
}

function label(text: string, fontSize: number, fill: number, centered: boolean): Text {
  const result = new Text({ text, style: { fontFamily: "Arial, sans-serif", fontSize, fontWeight: "800", fill } });
  result.anchor.set(centered ? 0.5 : 0, 0.5);
  return result;
}
