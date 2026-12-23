import type { Mode } from "./types";

/** Semitones above the root that belong to each key. */
export const SCALES: Record<Mode, readonly number[]> = {
  minor: [0, 2, 3, 5, 7, 8, 10],
  major: [0, 2, 4, 5, 7, 9, 11],
};

export function pitchOf(degree: number, mode: Mode): number {
  const scale = SCALES[mode];
  return scale[degree % scale.length]! + 12 * Math.floor(degree / scale.length);
}
