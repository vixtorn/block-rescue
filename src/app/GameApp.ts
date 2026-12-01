import { Application } from "pixi.js";
import { GameplayScene } from "../scenes/GameplayScene";

export class GameApp {
  readonly application = new Application();
  private scene: GameplayScene | null = null;
  private resizeObserver: ResizeObserver | null = null;

  async init(root: HTMLElement): Promise<void> {
    await this.application.init({
      width: Math.max(1, root.clientWidth),
      height: Math.max(1, root.clientHeight),
      preference: "webgl",
      antialias: true,
      autoDensity: true,
      resolution: Math.min(window.devicePixelRatio || 1, 2),
      backgroundColor: 0x101a31,
      hello: false,
    });

    const canvas = this.application.canvas as HTMLCanvasElement;
    canvas.setAttribute("aria-label", "Block Rescue: drag the pieces to clear lines and rescue the cat");
    canvas.setAttribute("role", "application");
    canvas.tabIndex = 0;
    canvas.style.touchAction = "none";
    canvas.style.userSelect = "none";
    root.replaceChildren(canvas);

    this.scene = new GameplayScene(canvas, root.clientWidth, root.clientHeight);
    this.application.stage.addChild(this.scene.container);
    this.application.ticker.add(this.update);
    this.resizeObserver = new ResizeObserver(() => {
      const width = Math.max(1, root.clientWidth);
      const height = Math.max(1, root.clientHeight);
      this.application.renderer.resize(width, height);
      this.scene?.resize(width, height);
    });
    this.resizeObserver.observe(root);
  }

  getDebugSnapshot() {
    return this.scene?.getDebugSnapshot() ?? null;
  }

  destroy(): void {
    this.application.ticker.remove(this.update);
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    this.scene?.dispose();
    this.scene = null;
    this.application.destroy({ removeView: true });
  }

  private readonly update = (): void => {
    this.scene?.update(Math.min(this.application.ticker.deltaMS / 1000, 0.05));
  };
}
