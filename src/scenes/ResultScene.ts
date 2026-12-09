import { Container, Graphics, Text } from "pixi.js";
import type { GameStatus } from "../game/types";
import type { Point, Rect, ResponsiveLayout } from "../layout/ResponsiveLayout";

export class ResultScene {
  readonly container = new Container();
  private readonly graphics = new Graphics();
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
  private readonly replayLabel = new Text({ text: "REPLAY", style: { fontFamily: "Arial, sans-serif", fontSize: 12, fontWeight: "700", fill: 0xeaf1ff } });

  constructor() {
    this.heading.anchor.set(0.5);
    this.message.anchor.set(0.5);
    this.buttonLabel.anchor.set(0.5);
    this.replayLabel.anchor.set(0.5);
    this.container.addChild(this.graphics, this.heading, this.message, this.buttonLabel, this.replayLabel);
    this.container.visible = false;
  }

  render(layout: ResponsiveLayout, status: GameStatus): void {
    this.graphics.clear();
    this.container.visible = status !== "playing";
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
      const cx = card.x + card.width / 2;
      const cy = card.y - 6;
      this.graphics.moveTo(cx - 26, cy - 10).lineTo(cx - 23, cy - 40).lineTo(cx - 3, cy - 24).closePath().fill(0xf4a54f);
      this.graphics.moveTo(cx + 26, cy - 10).lineTo(cx + 23, cy - 40).lineTo(cx + 3, cy - 24).closePath().fill(0xf4a54f);
      this.graphics.circle(cx, cy, 25).fill(0xf4a54f);
      this.graphics.ellipse(cx, cy + 9, 13, 8).fill(0xffd6a0);
      this.graphics.circle(cx - 9, cy - 3, 2).fill(0x20304c).circle(cx + 9, cy - 3, 2).fill(0x20304c);
      this.graphics.circle(cx, cy + 6, 2).fill(0xbd695b);
    }
    this.heading.text = won ? "CAT RESCUED!" : "FAILED";
    this.heading.style.fontSize = layout.width < 360 ? 24 : 28;
    this.heading.position.set(card.x + (won ? card.width / 2 : 70), card.y + (won ? 48 : 30));
    this.message.text = won ? "You saved the cat!" : "No more moves";
    this.message.style.fontSize = layout.width < 360 ? 12 : 14;
    this.message.position.set(card.x + (won ? card.width / 2 : 85), card.y + (won ? 88 : 72));
    this.graphics
      .roundRect(button.x, button.y, button.width, button.height, 14)
      .fill(won ? 0x73d6a3 : 0xffc174);
    this.buttonLabel.text = won ? "PLAY AGAIN" : "Retry?";
    this.buttonLabel.position.set(button.x + button.width / 2, button.y + button.height / 2);
    this.buttonRect = button;
    this.replayLabel.visible = won;
    this.replayRect = won ? { x: card.x + card.width / 2 - 55, y: card.y + card.height + 8, width: 110, height: 36 } : null;
    if (this.replayRect) {
      this.graphics.roundRect(this.replayRect.x, this.replayRect.y, this.replayRect.width, this.replayRect.height, 8).fill(0x304d72);
      this.replayLabel.position.set(this.replayRect.x + 55, this.replayRect.y + 18);
    }
  }

  hitButton(point: Point): boolean {
    return (this.buttonRect ? contains(this.buttonRect, point) : false) || (this.replayRect ? contains(this.replayRect, point) : false);
  }
}

function contains(rect: Rect, point: Point): boolean {
  return point.x >= rect.x && point.x <= rect.x + rect.width && point.y >= rect.y && point.y <= rect.y + rect.height;
}
