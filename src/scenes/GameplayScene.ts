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
  private layout: ResponsiveLayout;

  constructor(canvas: HTMLCanvasElement, width: number, height: number, handTexture: Texture, rescueTextures: RescueTextures) {
    this.layout = computeResponsiveLayout(width, height);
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
      isUiPoint: (point) => this.isUiPoint(point),
      activateUiPoint: (point) => this.activateUiPoint(point),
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
          this.boardView.colorCells(result.placedCells, PIECE_COLORS[result.pieceId]);
          if (result.completedRows.length) this.audio.play("row");
          if (result.status === "won" && this.effects.age < 0) { this.celebrationCount++; this.effects.start(); this.audio.play("complete"); }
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

  reset(): void {
    this.dragController.cancel();
    this.effects.reset(); this.audio.stopVoices();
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
    this.elapsed += deltaSeconds;
    this.hudElapsed += deltaSeconds;
    if (this.hudElapsed >= 1 / 15) {
      this.hudElapsed = 0;
      this.hudView.render(this.layout, this.session.progress, this.effects.age >= 1.65 ? this.session.status : "playing", this.audio.state, this.elapsed, Math.min(1, Math.max(0, (this.effects.age - 1.65) / 0.65)));
    }
    this.dragController.update(deltaSeconds);
    const previousAge = this.effects.age;
    this.effects.update(deltaSeconds, this.layout);
    if (this.session.status === "won" && previousAge >= 0 && previousAge < 2.3) {
      if (previousAge < 0.85 && this.effects.age >= 0.85) this.audio.play("cascade");
      if (previousAge < 1.65 && this.effects.age >= 1.65) { this.audio.play("cage"); this.audio.play("meow"); }
      if (previousAge < 2.3 && this.effects.age >= 2.3) this.audio.play("victory");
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
    if (this.session.status === "won" && this.effects.age >= 0.85) {
      const rows = Math.min(8, Math.floor((this.effects.age - 0.85) / 0.1) + 1);
      for (let row = 0; row < rows; row++) board[row]!.fill(false);
    }
    this.boardView.render(this.layout, board, null);
    this.trayView.render(this.layout, this.session.remainingPieceIds);
    this.hudView.render(this.layout, this.session.progress, this.session.status === "won" && this.effects.age < 1.65 ? "playing" : this.session.status, this.audio.state, this.elapsed, Math.min(1, Math.max(0, (this.effects.age - 1.65) / 0.65)));
    this.resultScene.render(this.layout, this.session.status === "won" && this.effects.age < 2.3 ? "playing" : this.session.status);
  }

  private isUiPoint(point: Point): boolean {
    return this.session.status === "playing"
      ? this.hudView.hitMute(point)
      : (this.session.status === "lost" || this.effects.age >= 2.3) && this.resultScene.hitButton(point);
  }

  private activateUiPoint(point: Point): void {
    if (this.session.status !== "playing" && this.resultScene.hitButton(point)) {
      this.reset();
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
