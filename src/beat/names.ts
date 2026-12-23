import type { Mode } from "./types";

const FLAT = ["C", "D♭", "D", "E♭", "E", "F", "G♭", "G", "A♭", "A", "B♭", "B"];
const SHARP = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"];

/** The roots of the keys that are written with flats. */
const FLAT_KEYS: Record<Mode, number[]> = { minor: [0, 2, 3, 5, 7, 10], major: [1, 3, 5, 8, 10] };

export function noteName(root: number, mode: Mode, pitch: number): string {
  const names = FLAT_KEYS[mode].includes(root) ? FLAT : SHARP;
  return names[(root + pitch) % 12]!;
}

export const keyNames = (mode: Mode): string[] => Array.from({ length: 12 }, (_, root) => noteName(root, mode, 0));
