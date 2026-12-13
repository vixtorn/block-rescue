import { describe, expect, it } from "vitest";
import { computeResponsiveLayout } from "../src/layout/ResponsiveLayout";

const VIEWPORTS = [
  { width: 320, height: 568, orientation: "portrait" },
  { width: 320, height: 844, orientation: "portrait" },
  { width: 360, height: 640, orientation: "portrait" },
  { width: 390, height: 844, orientation: "portrait" },
  { width: 412, height: 915, orientation: "portrait" },
  { width: 768, height: 1024, orientation: "portrait" },
  { width: 844, height: 390, orientation: "landscape" },
  { width: 1440, height: 900, orientation: "landscape" },
] as const;

describe("ResponsiveLayout", () => {
  it.each(VIEWPORTS)("keeps the board, tray, and buttons inside $width×$height", (viewport) => {
    const layout = computeResponsiveLayout(viewport.width, viewport.height);

    expect(layout.orientation).toBe(viewport.orientation);
    expect(layout.board.width).toBe(layout.board.height);
    expect(layout.board.x).toBeGreaterThanOrEqual(0);
    expect(layout.board.y).toBeGreaterThanOrEqual(0);
    expect(layout.board.x + layout.board.width).toBeLessThanOrEqual(viewport.width);
    expect(layout.board.y + layout.board.height).toBeLessThanOrEqual(viewport.height);
    expect(layout.tray.x).toBeGreaterThanOrEqual(0);
    expect(layout.tray.y).toBeGreaterThanOrEqual(0);
    expect(layout.tray.x + layout.tray.width).toBeLessThanOrEqual(viewport.width);
    expect(layout.tray.y + layout.tray.height).toBeLessThanOrEqual(viewport.height);
    expect(layout.logo.width / layout.logo.height).toBe(2);
    expect(layout.logo.y + layout.logo.height).toBeLessThanOrEqual(layout.cat.y);
    expect(layout.logo.x + layout.logo.width).toBeLessThanOrEqual(layout.speaker.x);
    expect(layout.failureCard.x).toBeGreaterThanOrEqual(0);
    expect(layout.failureCard.y + layout.failureCard.height).toBeLessThanOrEqual(viewport.height);
    expect(layout.failureButton.height).toBeGreaterThanOrEqual(44);
    expect(layout.failureButton.x + layout.failureButton.width).toBe(layout.failureCard.x + layout.failureCard.width - 16);
    expect(layout.failureButton.y + layout.failureButton.height).toBe(layout.failureCard.y + layout.failureCard.height - 16);
    if (viewport.orientation === "portrait") {
      expect(layout.cat.y + layout.cat.height).toBeLessThanOrEqual(layout.locks.y);
      expect(layout.locks.y + 14).toBeLessThanOrEqual(layout.board.y);
      expect(layout.cat.x + layout.cat.width / 2).toBeCloseTo(viewport.width / 2);
    }
    expect(layout.restartButton.x + layout.restartButton.width).toBeLessThanOrEqual(viewport.width);
    expect(layout.resultButton.x + layout.resultButton.width).toBeLessThanOrEqual(viewport.width);
    expect(layout.resultButton.height).toBeGreaterThanOrEqual(48);
    expect(layout.resultReplay.height).toBeGreaterThanOrEqual(44);
    expect(layout.resultReplay.y + layout.resultReplay.height).toBeLessThanOrEqual(viewport.height);
  });
});
