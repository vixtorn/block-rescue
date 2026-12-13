import { describe, expect, it } from "vitest";
import { easedProgress, RESCUE } from "../src/fx/RescueTimeline";

describe("rescue timeline", () => {
  it("opens the cage before the kitten moves and presents the end card after rescue", () => {
    expect(RESCUE.wave).toBeLessThan(RESCUE.cascade);
    expect(RESCUE.cascade).toBeLessThan(RESCUE.door);
    expect(RESCUE.door).toBeLessThan(RESCUE.kitten);
    expect(RESCUE.kitten).toBeLessThan(RESCUE.endCard);
    expect(RESCUE.end).toBeLessThanOrEqual(3.2);
    expect(easedProgress(RESCUE.kitten, RESCUE.door, RESCUE.kitten)).toBe(1);
    expect(easedProgress(RESCUE.kitten, RESCUE.kitten, 2.75)).toBe(0);
  });
});
