import { Container } from "pixi.js";
import { GameSession } from "../game/GameSession";
import { boardToRows } from "../game/level01";
import type { GameStatus, PieceId } from "../game/types";
import { DragController } from "../input/DragController";
import type { Point, ResponsiveLayout } from "../layout/ResponsiveLayout";
import { computeResponsiveLayout } from "../layout/ResponsiveLayout";
import { BoardView } from "../ui/BoardView";
import { PieceTrayView } from "../ui/PieceTrayView";
import { RescueHudView } from "../ui/RescueHudView";
import { ResultScene } from "./ResultScene";
import { TutorialView } from "../ui/TutorialView";
import { EffectsController } from "../fx/EffectsController";
import { AudioController } from "../audio/AudioController";

export class GameplayScene {
  readonly container = new Container();
  readonly session = new GameSession();
  private readonly boardView = new BoardView();
  private readonly trayView = new PieceTrayView();
  private readonly hudView = new RescueHudView();
  private readonly resultScene = new ResultScene();
  private readonly ghostLayer = new Container();
  private readonly tutorial = new TutorialView();
  private readonly effects = new EffectsController();
  private readonly audio = new AudioController();
  private readonly dragController: DragController;
  private elapsed = 0;
  private hudElapsed = 0;
  private layout: ResponsiveLayout;

  constructor(canvas: HTMLCanvasElement, width: number, height: number) {
    this.layout = computeResponsiveLayout(width, height);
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
      onInteract: () => this.tutorial.interact(),
      onFeedback: (kind, result) => {
        this.audio.play(kind);
        if (kind === "place" && result?.accepted) {
          this.effects.play(result);
          if (result.clearedRows.length + result.clearedColumns.length) {
            this.audio.play("clear"); this.audio.play("unlock");
          }
          if (result.status === "won") this.audio.play("rescue");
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
    this.effects.reset();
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
      this.hudView.render(this.layout, this.session.locksOpened, this.session.status, this.audio.muted, this.elapsed);
    }
    this.dragController.update(deltaSeconds);
    this.effects.update(deltaSeconds, this.layout);
    this.tutorial.update(deltaSeconds, this.layout, this.trayView.getSlot("L3"),
      this.session.status === "playing" && this.session.remainingPieceIds.includes("L3"),
      this.dragController.getPreviewState() !== null);
  }

  getDebugSnapshot() {
    return {
      status: this.session.status,
      locksOpened: this.session.locksOpened,
      totalLinesCleared: this.session.totalLinesCleared,
      boardRows: boardToRows(this.session.getBoard()),
      remainingPieces: this.session.remainingPieceIds,
      layout: this.layout,
      traySlots: this.trayView.getSlots(),
      preview: this.dragController.getPreviewState(),
      tutorialActive: this.tutorial.active,
      muted: this.audio.muted,
    };
  }

  private renderState(): void {
    this.boardView.render(this.layout, this.session.getBoard(), null);
    this.trayView.render(this.layout, this.session.remainingPieceIds);
    this.hudView.render(this.layout, this.session.locksOpened, this.session.status, this.audio.muted);
    this.resultScene.render(this.layout, this.session.status);
  }

  private isUiPoint(point: Point): boolean {
    return this.session.status === "playing"
      ? this.hudView.hitRestart(point) || this.hudView.hitMute(point)
      : this.resultScene.hitButton(point);
  }

  private activateUiPoint(point: Point): void {
    if (this.session.status === "playing" && this.hudView.hitMute(point)) {
      this.audio.toggle(); this.renderState();
    } else if (this.session.status === "playing" && this.hudView.hitRestart(point)) {
      this.reset();
    } else if (this.session.status !== "playing" && this.resultScene.hitButton(point)) {
      this.reset();
    }
  }
}

export interface GameDebugSnapshot {
  readonly status: GameStatus;
  readonly locksOpened: number;
  readonly totalLinesCleared: number;
  readonly boardRows: readonly string[];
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
}
