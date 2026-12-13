import { Application, Assets, type Texture } from "pixi.js";
import { GameplayScene } from "../scenes/GameplayScene";
import handUrl from "../assets/art/tutorial-hand.webp?url";
import catUrl from "../assets/art/cat.webp?url";
import cageBackUrl from "../assets/art/cage-back.webp?url";
import cageDoorUrl from "../assets/art/cage-door.webp?url";
import logoUrl from "../assets/logo/save-the-cat.svg?url";
import { createAdBridge } from "../platform/createAdBridge";
import { AD_CONFIG } from "../platform/config";
import { isMraidHost } from "../platform/MraidBridge";

export class GameApp {
  readonly application = new Application();
  private scene: GameplayScene | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private disposed = false;
  private initialized = false;
  private initStarted = false;
  private readonly host: unknown = (window as unknown as { mraid?: unknown }).mraid;
  private readonly bridge = createAdBridge(AD_CONFIG, this.host, document, navigator.userAgent, navigator.maxTouchPoints, () => window.dispatchEvent(new CustomEvent("block-rescue:cta")));
  private readonly unsubscribe = this.bridge.subscribe(active => this.scene?.setActive(active));

  async init(root: HTMLElement): Promise<void> {
    if (this.initStarted || this.disposed) throw new Error("GameApp has already been initialized or disposed");
    this.initStarted = true;
    this.bridge.initialize();
    if (AD_CONFIG.mode === "mraid" || (AD_CONFIG.mode === "auto" && isMraidHost(this.host))) {
      const top = Math.max(0, AD_CONFIG.safeArea.top), bottom = Math.max(0, AD_CONFIG.safeArea.bottom);
      root.style.top = `${top}px`; root.style.bottom = `${bottom}px`; root.style.height = `calc(100% - ${top + bottom}px)`;
    }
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
    this.initialized = true;
    if (this.disposed) { this.application.destroy({ removeView: true }); return; }

    const canvas = this.application.canvas as HTMLCanvasElement;
    canvas.setAttribute("aria-label", "Block Rescue: fill the board with pieces to rescue the cat");
    canvas.setAttribute("role", "application");
    canvas.tabIndex = 0;
    canvas.style.touchAction = "none";
    canvas.style.userSelect = "none";
    root.replaceChildren(canvas);

    const [handTexture, cat, cageBack, cageDoor, logo] = await Promise.all(
      [handUrl, catUrl, cageBackUrl, cageDoorUrl, logoUrl].map(url => Assets.load<Texture>(url)),
    );
    if (!handTexture || !cat || !cageBack || !cageDoor || !logo) throw new Error("Unable to load game artwork");
    if (this.disposed) return;
    this.scene = new GameplayScene(canvas, root.clientWidth, root.clientHeight, handTexture, { cat, cageBack, cageDoor, logo },
      () => this.bridge.openCta(), () => this.bridge.noteGameplayInteraction());
    this.scene.setActive(this.bridge.active);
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
    if (this.disposed) return;
    this.disposed = true;
    this.unsubscribe(); this.bridge.dispose();
    if (!this.initialized) return;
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
