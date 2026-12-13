import { Container, type Texture } from "pixi.js";
import { GameSession } from "../game/GameSession";
import { boardToRows } from "../game/level01";
import type { GameStatus, PieceId } from "../game/types";
import { DragController } from "../input/DragController";
import type { Point, ResponsiveLayout } from "../layout/ResponsiveLayout";
import { computeResponsiveLayout } from "../layout/ResponsiveLayout";
import { BoardView } from "../ui/BoardView";
import { PieceTrayView, PIECE_COLORS } from "../ui/PieceTrayView";
import { RescueHudView, type RescueTextures } from "../ui/RescueHudView";
import { ResultScene } from "./ResultScene";
import { TutorialView } from "../ui/TutorialView";
import { EffectsController } from "../fx/EffectsController";
import { AudioController } from "../audio/AudioController";
import { RESCUE, easedProgress } from "../fx/RescueTimeline";
import type { CtaResult } from "../platform/AdBridge";

export class GameplayScene {
  readonly container = new Container();
  readonly session = new GameSession();
  private readonly boardView = new BoardView();
  private readonly trayView = new PieceTrayView();
  private readonly hudView: RescueHudView;
  private readonly resultScene: ResultScene;
  private readonly ghostLayer = new Container();
  private readonly tutorial: TutorialView;
  private readonly effects = new EffectsController();
  private readonly audio = new AudioController();
  private readonly dragController: DragController;
  private elapsed = 0;
  private hudElapsed = 0;
  private celebrationCount = 0;
  private ctaCount = 0;
  private readonly celebrationSounds: string[] = [];
  private celebrationColors: readonly (readonly (number | null)[])[] = [];
  private layout: ResponsiveLayout;
  private active = false;

  constructor(canvas: HTMLCanvasElement, width: number, height: number, handTexture: Texture, rescueTextures: RescueTextures,
    private readonly onCta: () => CtaResult, private readonly onGameplayInteraction: () => void) {
    this.layout = computeResponsiveLayout(width, height);
    this.audio.setPlatformActive(false);
    this.tutorial = new TutorialView(handTexture);
    this.hudView = new RescueHudView(rescueTextures);
    this.resultScene = new ResultScene(rescueTextures.cat);
    this.container.addChild(
      this.boardView.container,
      this.trayView.container,
      this.hudView.container,
      this.effects.container,
      this.ghostLayer,
      this.tutorial.container,
      this.resultScene.container,
    );
    this.renderState();
    this.dragController = new DragController({
      canvas,
      session: this.session,
      boardView: this.boardView,
      trayView: this.trayView,
      ghostLayer: this.ghostLayer,
      getLayout: () => this.layout,
      isActive: () => this.active,
      isUiPoint: (point) => this.isUiPoint(point),
      activateUiPoint: (point, trusted) => this.activateUiPoint(point, trusted),
      onUiPress: (point) => {
        const pressed = this.session.status === "lost" && !!point && this.resultScene.actionAt(point) === "primary";
        if (this.resultScene.setRetryPressed(pressed)) this.renderState();
      },
      onStateChanged: () => this.renderState(),
      onInteract: (point, trusted) => {
        this.tutorial.interact();
        if (trusted) {
          if (this.session.status === "playing" && this.hudView.hitMute(point)) this.audio.controlGesture();
          else this.audio.gesture();
        }
      },
      onFeedback: (kind, result) => {
        this.audio.play(kind);
        if (kind === "place" && result?.accepted) {
          this.onGameplayInteraction();
          this.boardView.colorCells(result.placedCells, PIECE_COLORS[result.pieceId]);
          if (result.completedRows.length) this.audio.play("row");
          if (result.status === "won" && this.effects.age < 0) { this.celebrationCount++; this.celebrationColors = this.boardView.getColors(); this.effects.start(); }
          if (result.status === "lost") this.audio.play("failure");
        }
      },
    });
  }

  resize(width: number, height: number): void {
    this.dragController.cancel();
    this.layout = computeResponsiveLayout(width, height);
    this.renderState();
  }

  setActive(active: boolean): void {
    if (this.active === active) return;
    this.active = active;
    if (!active) this.dragController.cancel();
    this.audio.setPlatformActive(active);
  }

  reset(): void {
    this.dragController.cancel();
    this.effects.reset(); this.audio.stopVoices();
    this.resultScene.reset(); this.celebrationSounds.length = 0; this.celebrationColors = [];
    this.boardView.resetColors();
    this.celebrationCount = 0;
    this.tutorial.reset();
    this.elapsed = 0; this.hudElapsed = 0;
    this.trayView.clearTransientState();
    this.session.reset();
    this.renderState();
  }

  dispose(): void {
    this.dragController.destroy();
    this.audio.destroy();
    this.container.destroy({ children: true });
  }

  update(deltaSeconds: number): void {
    if (!this.active) return;
    this.elapsed += deltaSeconds;
    this.hudElapsed += deltaSeconds;
    if (this.hudElapsed >= 1 / 15) {
      this.hudElapsed = 0;
      this.hudView.render(this.layout, this.session.progress, this.session.status, this.audio.state, this.elapsed, this.effects.age);
    }
    this.dragController.update(deltaSeconds);
    const previousAge = this.effects.age;
    this.effects.update(deltaSeconds, this.layout, this.celebrationColors);
    if (this.session.status === "won" && previousAge >= 0 && previousAge < RESCUE.end) {
      const playAt = (at: number, sound: "complete" | "cascade" | "cage" | "meow" | "victory") => {
        if (previousAge < at && this.effects.age >= at) { this.audio.play(sound); this.celebrationSounds.push(sound); }
      };
      playAt(RESCUE.wave, "complete"); playAt(RESCUE.cascade, "cascade"); playAt(RESCUE.door, "cage");
      playAt(RESCUE.kitten, "meow"); playAt(RESCUE.kitten, "victory");
      this.renderState();
    }
    this.tutorial.update(deltaSeconds, this.layout, this.trayView.getSlot("P1"),
      this.session.status === "playing" && this.session.remainingPieceIds.includes("P1"),
      this.dragController.getPreviewState() !== null);
  }

  getDebugSnapshot() {
    return {
      status: this.session.status,
      occupiedCells: this.session.occupiedCells,
      progress: this.session.progress,
      queue: this.session.queuedPieceIds,
      celebrationAge: this.effects.age,
      celebrationCount: this.celebrationCount,
      celebrationSounds: [...this.celebrationSounds],
      ctaCount: this.ctaCount,
      resultVisible: this.resultScene.container.visible,
      resultText: this.resultScene.textContent,
      retryPressed: this.resultScene.isRetryPressed,
      ctaFeedbackVisible: this.resultScene.demoFeedbackVisible,
      platformActive: this.active,
      kitten: this.hudView.diagnostics(),
      boardRows: boardToRows(this.session.getBoard()),
      boardColors: this.boardView.getColors(),
      remainingPieces: this.session.remainingPieceIds,
      layout: this.layout,
      traySlots: this.trayView.getSlots(),
      preview: this.dragController.getPreviewState(),
      tutorialActive: this.tutorial.active,
      muted: this.audio.muted,
      audioState: this.audio.state,
      audioDiagnostics: import.meta.env.DEV ? this.audio.diagnostics() : undefined,
    };
  }

  private renderState(): void {
    const board = this.session.getBoard();
    this.boardView.render(this.layout, board, null, this.session.status === "won" ? this.effects.age : -1);
    this.trayView.render(this.layout, this.session.remainingPieceIds);
    this.hudView.render(this.layout, this.session.progress, this.session.status, this.audio.state, this.elapsed, this.effects.age);
    this.resultScene.render(this.layout, this.session.status === "won" && this.effects.age < RESCUE.endCard ? "playing" : this.session.status,
      easedProgress(this.effects.age, RESCUE.endCard, RESCUE.end));
  }

  private isUiPoint(point: Point): boolean {
    return this.session.status === "playing"
      ? this.hudView.hitMute(point)
      : (this.session.status === "lost" || this.effects.age >= RESCUE.endCard) && this.resultScene.actionAt(point) !== null;
  }

  private activateUiPoint(point: Point, trusted: boolean): void {
    if (this.session.status === "playing" || (this.session.status === "won" && this.effects.age < RESCUE.endCard)) return;
    const action = this.resultScene.actionAt(point);
    if (action === "replay" || (action === "primary" && this.session.status === "lost")) this.reset();
    else if (action === "primary" && trusted) {
      this.ctaCount++;
      const result = this.onCta();
      if (result !== "opened") this.resultScene.showDemoFeedback(result === "failed" ? "Store unavailable. Try again." : undefined);
      this.renderState();
    }
  }
}

export interface GameDebugSnapshot {
  readonly status: GameStatus;
  readonly occupiedCells: number;
  readonly progress: number;
  readonly queue: readonly PieceId[];
  readonly celebrationAge: number;
  readonly celebrationCount: number;
  readonly celebrationSounds: readonly string[];
  readonly ctaCount: number;
  readonly resultVisible: boolean;
  readonly resultText: { readonly heading: string; readonly message: string; readonly button: string };
  readonly retryPressed: boolean;
  readonly ctaFeedbackVisible: boolean;
  readonly platformActive: boolean;
  readonly kitten: ReturnType<RescueHudView["diagnostics"]>;
  readonly boardRows: readonly string[];
  readonly boardColors: readonly (readonly (number | null)[])[];
  readonly remainingPieces: readonly PieceId[];
  readonly layout: ResponsiveLayout;
  readonly traySlots: readonly {
    readonly id: PieceId;
    readonly hitArea: { readonly x: number; readonly y: number; readonly width: number; readonly height: number };
    readonly pieceOrigin: Point;
    readonly cellSize: number;
  }[];
  readonly preview: { readonly pieceId: PieceId; readonly anchor: { readonly row: number; readonly col: number }; readonly valid: boolean; readonly pointerType: string } | null;
  readonly tutorialActive: boolean;
  readonly muted: boolean;
  readonly audioState: "muted" | "ready" | "unavailable" | "waiting";
  readonly audioDiagnostics?: ReturnType<AudioController["diagnostics"]>;
}
