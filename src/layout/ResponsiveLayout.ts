export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface Rect extends Point {
  readonly width: number;
  readonly height: number;
}

export interface ResponsiveLayout {
  readonly width: number;
  readonly height: number;
  readonly orientation: "portrait" | "landscape";
  readonly title: Point;
  readonly restartButton: Rect;
  readonly locks: Point;
  readonly cat: Rect;
  readonly objective: Rect;
  readonly board: Rect;
  readonly tray: Rect;
  readonly trayMode: "row" | "column";
  readonly instruction: Rect;
  readonly resultCard: Rect;
  readonly resultButton: Rect;
}

export function computeResponsiveLayout(width: number, height: number): ResponsiveLayout {
  const safeWidth = Math.max(1, width);
  const safeHeight = Math.max(1, height);
  const orientation = safeWidth > safeHeight ? "landscape" : "portrait";

  if (orientation === "portrait") {
    const boardSize = Math.min(safeWidth - 32, safeHeight * 0.48, 480);
    const contentHeight = boardSize + 12 + 88 + 8 + 20;
    const boardY = Math.max(136, (safeHeight - contentHeight) / 2);
    const trayY = boardY + boardSize + 12;
    const cardWidth = Math.min(safeWidth - 32, 420);
    const cardHeight = 190;
    const cardX = (safeWidth - cardWidth) / 2;
    const cardY = (safeHeight - cardHeight) / 2;

    return {
      width: safeWidth,
      height: safeHeight,
      orientation,
      title: { x: 16, y: 16 },
      restartButton: { x: safeWidth - 96, y: 12, width: 80, height: 36 },
      locks: { x: 16, y: 65 },
      cat: { x: safeWidth < 370 ? safeWidth - 70 : safeWidth / 2 - 25, y: 57, width: 50, height: 48 },
      objective: { x: 12, y: 109, width: safeWidth - 24, height: 20 },
      board: { x: (safeWidth - boardSize) / 2, y: boardY, width: boardSize, height: boardSize },
      tray: { x: 16, y: trayY, width: safeWidth - 32, height: 88 },
      trayMode: "row",
      instruction: { x: 12, y: trayY + 91, width: safeWidth - 24, height: 20 },
      resultCard: { x: cardX, y: cardY, width: cardWidth, height: cardHeight },
      resultButton: {
        x: cardX + (cardWidth - 190) / 2,
        y: cardY + 124,
        width: 190,
        height: 44,
      },
    };
  }

  const leftWidth = clamp(safeWidth * 0.2, 156, 240);
  const trayWidth = clamp(safeWidth * 0.21, 160, 220);
  const gap = 12;
  const boardSize = Math.max(180, Math.min(safeHeight - 64, safeWidth * 0.43, 460));
  const groupWidth = leftWidth + gap + boardSize + gap + trayWidth;
  const leftX = (safeWidth - groupWidth) / 2;
  const boardX = leftX + leftWidth + gap;
  const boardY = (safeHeight - boardSize) / 2 - 8;
  const trayX = boardX + boardSize + gap;
  const cardWidth = Math.min(safeWidth - 32, 420);
  const cardHeight = 190;
  const cardX = (safeWidth - cardWidth) / 2;
  const cardY = (safeHeight - cardHeight) / 2;

  return {
    width: safeWidth,
    height: safeHeight,
    orientation,
    title: { x: leftX + 6, y: 20 },
    restartButton: { x: leftX + 6, y: safeHeight - 54, width: leftWidth - 12, height: 38 },
    locks: { x: leftX + 8, y: 78 },
    cat: { x: leftX + (leftWidth - 68) / 2, y: 132, width: 68, height: 68 },
    objective: { x: leftX + 6, y: 214, width: leftWidth - 12, height: 48 },
    board: { x: boardX, y: boardY, width: boardSize, height: boardSize },
    tray: { x: trayX, y: 24, width: trayWidth, height: safeHeight - 48 },
    trayMode: "column",
    instruction: { x: boardX, y: boardY + boardSize + 6, width: boardSize, height: 18 },
    resultCard: { x: cardX, y: cardY, width: cardWidth, height: cardHeight },
    resultButton: {
      x: cardX + (cardWidth - 190) / 2,
      y: cardY + 124,
      width: 190,
      height: 44,
    },
  };
}

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value));
}
