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
  readonly resultReplay: Rect;
}

export function computeResponsiveLayout(width: number, height: number): ResponsiveLayout {
  const safeWidth = Math.max(1, width);
  const safeHeight = Math.max(1, height);
  const orientation = safeWidth > safeHeight ? "landscape" : "portrait";

  // A tall desktop has room for the same compact composition as a phone.
  if (safeWidth > safeHeight && safeHeight >= 700) {
    const contentWidth = Math.min(430, safeHeight * 0.55);
    const base = computeResponsiveLayout(contentWidth, safeHeight);
    const offset = (safeWidth - contentWidth) / 2;
    const shift = <T extends Point>(value: T): T => ({ ...value, x: value.x + offset });
    return { ...base, width: safeWidth, height: safeHeight, orientation: "landscape",
      title: shift(base.title), restartButton: shift(base.restartButton), locks: shift(base.locks),
      cat: shift(base.cat), objective: shift(base.objective), board: shift(base.board),
      tray: shift(base.tray), instruction: shift(base.instruction), resultCard: shift(base.resultCard),
      resultButton: shift(base.resultButton), resultReplay: shift(base.resultReplay) };
  }

  if (orientation === "portrait") {
    const tall = safeHeight >= 700;
    const catSize = tall ? Math.min(140, safeHeight * 0.16) : Math.min(84, safeHeight * 0.15);
    const catY = 42;
    const progressY = catY + catSize + 6;
    const boardSize = Math.min(safeWidth - 32, safeHeight * (tall ? 0.46 : 0.48), 480);
    const boardY = Math.max(progressY + 38, (safeHeight - (boardSize + 100)) / 2 + Math.min(45, Math.max(0, (safeHeight - 700) * 0.2)));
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
      locks: { x: safeWidth / 2 - 62, y: progressY },
      cat: { x: (safeWidth - catSize) / 2, y: catY, width: catSize, height: catSize },
      objective: { x: 12, y: progressY + 18, width: safeWidth - 24, height: 18 },
      board: { x: (safeWidth - boardSize) / 2, y: boardY, width: boardSize, height: boardSize },
      tray: { x: 16, y: trayY, width: safeWidth - 32, height: 88 },
      trayMode: "row",
      instruction: { x: 12, y: trayY + 91, width: safeWidth - 24, height: 20 },
      resultCard: { x: cardX, y: cardY, width: cardWidth, height: cardHeight },
      resultButton: {
        x: cardX + (cardWidth - 190) / 2,
        y: cardY + 124,
        width: 190,
        height: 50,
      },
      resultReplay: { x: cardX + (cardWidth - 110) / 2, y: cardY + cardHeight + 4, width: 110, height: 44 },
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
    cat: { x: leftX + (leftWidth - 100) / 2, y: 112, width: 100, height: 96 },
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
      height: 50,
    },
    resultReplay: { x: cardX + (cardWidth - 110) / 2, y: cardY + cardHeight + 4, width: 110, height: 44 },
  };
}

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value));
}
