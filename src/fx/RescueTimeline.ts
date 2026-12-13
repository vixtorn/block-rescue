// Seconds from the authoritative winning placement.
export const RESCUE = {
  wave: 0.18, cascade: 0.55, door: 1.45, kitten: 2.05, endCard: 2.85, end: 3.15,
} as const;

export function easedProgress(age: number, start: number, end: number): number {
  const t = Math.max(0, Math.min(1, (age - start) / (end - start)));
  return t * t * (3 - 2 * t);
}
