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

  constructor() {
    this.heading.anchor.set(0.5);
    this.message.anchor.set(0.5);
    this.buttonLabel.anchor.set(0.5);
    this.container.addChild(this.graphics, this.heading, this.message, this.buttonLabel);
    this.container.visible = false;
  }

  render(layout: ResponsiveLayout, status: GameStatus): void {
    this.graphics.clear();
    this.container.visible = status !== "playing";
    if (status === "playing") {
      this.buttonRect = null;
      return;
    }

    const card = layout.resultCard;
    const button = layout.resultButton;
    const won = status === "won";
    this.graphics.rect(0, 0, layout.width, layout.height).fill({ color: 0x071020, alpha: 0.78 });
    this.graphics
      .roundRect(card.x, card.y, card.width, card.height, 20)
      .fill(0x203858)
      .stroke({ color: won ? 0x73d6a3 : 0xff837a, width: 2 });
    this.heading.text = won ? "CAT RESCUED!" : "TRY AGAIN!";
    this.heading.style.fontSize = layout.width < 360 ? 24 : 28;
    this.heading.position.set(card.x + card.width / 2, card.y + 48);
    this.message.text = won ? "Three locks opened. Great rescue!" : "No remaining move can open three locks.";
    this.message.style.fontSize = layout.width < 360 ? 12 : 14;
    this.message.position.set(card.x + card.width / 2, card.y + 88);
    this.graphics
      .roundRect(button.x, button.y, button.width, button.height, 14)
      .fill(won ? 0x73d6a3 : 0xffc174);
    this.buttonLabel.text = won ? "PLAY AGAIN" : "RETRY";
    this.buttonLabel.position.set(button.x + button.width / 2, button.y + button.height / 2);
    this.buttonRect = button;
  }

  hitButton(point: Point): boolean {
    return this.buttonRect ? contains(this.buttonRect, point) : false;
  }
}

function contains(rect: Rect, point: Point): boolean {
  return point.x >= rect.x && point.x <= rect.x + rect.width && point.y >= rect.y && point.y <= rect.y + rect.height;
}
