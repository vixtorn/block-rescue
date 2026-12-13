import { Container, Graphics, Sprite, Text, type Texture } from "pixi.js";
import type { GameStatus } from "../game/types";
import type { Point, Rect, ResponsiveLayout } from "../layout/ResponsiveLayout";

export class ResultScene {
  readonly container = new Container();
  private readonly graphics = new Graphics();
  private readonly cat: Sprite;
  private readonly heading = new Text({
    text: "",
    style: { fontFamily: "Arial, sans-serif", fontSize: 28, fontWeight: "900", fill: 0xf6f8ff, align: "center" },
  });
  private readonly message = new Text({
    text: "",
    style: { fontFamily: "Arial, sans-serif", fontSize: 14, fontWeight: "600", fill: 0xd1dbef, align: "center" },
  });
  private readonly buttonLabel = new Text({
    text: "",
    style: { fontFamily: "Arial, sans-serif", fontSize: 14, fontWeight: "800", fill: 0x20304c, align: "center" },
  });
  private buttonRect: Rect | null = null;
  private replayRect: Rect | null = null;
  private readonly replayLabel = new Text({ text: "Replay", style: { fontFamily: "Arial, sans-serif", fontSize: 13, fontWeight: "700", fill: 0xeaf1ff } });
  private readonly demoLabel = new Text({ text: "Store destination not configured", style: { fontFamily: "Arial, sans-serif", fontSize: 11, fill: 0xd1dbef } });
  private demoVisible = false;

  constructor(catTexture: Texture) {
    this.cat = new Sprite(catTexture);
    this.cat.anchor.set(0.5);
    this.heading.anchor.set(0.5);
    this.message.anchor.set(0.5);
    this.buttonLabel.anchor.set(0.5);
    this.replayLabel.anchor.set(0.5);
    this.demoLabel.anchor.set(0.5);
    this.container.addChild(this.graphics, this.cat, this.heading, this.message, this.buttonLabel, this.replayLabel, this.demoLabel);
    this.container.visible = false;
  }

  render(layout: ResponsiveLayout, status: GameStatus, entrance = 1): void {
    this.graphics.clear();
    this.container.visible = status !== "playing";
    this.container.alpha = status === "won" ? entrance : 1;
    this.cat.visible = status === "won";
    if (status === "playing") {
      this.buttonRect = null;
      this.replayRect = null;
      return;
    }

    const won = status === "won";
    const card = won ? layout.resultCard : { x: layout.resultCard.x, y: layout.resultCard.y + 40, width: layout.resultCard.width, height: 110 };
    const button = won ? layout.resultButton : { x: card.x + card.width - 92, y: card.y + 8, width: 84, height: 44 };
    this.graphics.rect(0, 0, layout.width, layout.height).fill({ color: 0x071020, alpha: won ? 0.78 : 0.48 });
    this.graphics
      .roundRect(card.x, card.y, card.width, card.height, 20)
      .fill(0x203858)
      .stroke({ color: won ? 0x73d6a3 : 0xff837a, width: 2 });
    if (won) {
      this.cat.width = 96; this.cat.height = 96; this.cat.position.set(card.x + card.width / 2, card.y - 10);
      this.graphics.star(card.x + card.width / 2 - 65, card.y - 20, 5, 5, 2).fill(0xffd66e);
      this.graphics.star(card.x + card.width / 2 + 64, card.y - 34, 5, 4, 2).fill(0xffd66e);
    }
    this.heading.text = won ? "CAT RESCUED!" : "FAILED";
    this.heading.style.fontSize = layout.width < 360 ? 24 : 28;
    this.heading.position.set(card.x + (won ? card.width / 2 : 70), card.y + (won ? 48 : 30));
    this.message.text = won ? "You saved the cat!" : "No more moves";
    this.message.style.fontSize = layout.width < 360 ? 12 : 14;
    this.message.position.set(card.x + (won ? card.width / 2 : 85), card.y + (won ? 88 : 72));
    this.graphics
      .roundRect(button.x, button.y, button.width, button.height, 14)
      .fill(won ? (this.demoVisible ? 0x9aebbc : 0x73d6a3) : 0xffc174);
    this.buttonLabel.text = won ? "PLAY NOW" : "Retry?";
    this.buttonLabel.position.set(button.x + button.width / 2, button.y + button.height / 2);
    this.buttonRect = button;
    this.replayLabel.visible = won;
    this.replayRect = won ? layout.resultReplay : null;
    if (this.replayRect) {
      this.replayLabel.position.set(this.replayRect.x + this.replayRect.width / 2, this.replayRect.y + this.replayRect.height / 2);
    }
    this.demoLabel.visible = won && this.demoVisible;
    this.demoLabel.position.set(card.x + card.width / 2, card.y + 108);
  }

  actionAt(point: Point): "primary" | "replay" | null {
    if (this.buttonRect && contains(this.buttonRect, point)) return "primary";
    if (this.replayRect && contains(this.replayRect, point)) return "replay";
    return null;
  }
  showDemoFeedback(message = "Store destination not configured"): void { this.demoLabel.text = message; this.demoVisible = true; }
  get demoFeedbackVisible(): boolean { return this.demoVisible; }
  reset(): void { this.demoVisible = false; }
}

function contains(rect: Rect, point: Point): boolean {
  return point.x >= rect.x && point.x <= rect.x + rect.width && point.y >= rect.y && point.y <= rect.y + rect.height;
}
