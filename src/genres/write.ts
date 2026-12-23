import { pitchOf } from "../beat/scale";
import { DRUMS, LANES, STEPS, type Drum, type Hits, type Lane, type Mode, type Part, type Sound } from "../beat/types";

/** Step, degree of the scale (0 is the root, 7 the root above it), length in steps. */
export type Written = [step: number, degree: number, length: number];

/** A short way to write a part. Drums are 16 digits: how many times each step sounds. */
export type Sheet = Partial<Record<Drum, string> & Record<Lane, Written[]>>;

function readDrum(line = "0".repeat(STEPS)): Hits[] {
  const hits = [...line.replaceAll(" ", "")].map(Number);
  if (hits.length !== STEPS) throw new Error(`A bar has 16 steps, not ${hits.length}: ${line}`);
  return hits as Hits[];
}

export function writePart(sheet: Sheet, mode: Mode): Part {
  const drums = DRUMS.map((drum) => [drum, readDrum(sheet[drum])]);
  const lanes = LANES.map((lane) => [
    lane,
    (sheet[lane] ?? []).map(([step, degree, length]) => ({ step, pitch: pitchOf(degree, mode), length })),
  ]);
  return Object.fromEntries([...drums, ...lanes]);
}

/** Every other note of the scale, starting from one of them. */
export function chord(step: number, degree: number, length: number, size = 3): Written[] {
  return Array.from({ length: size }, (_, index) => [step, degree + index * 2, length]);
}

export function sound(model: number, change: Partial<Sound> = {}): Sound {
  return { model, volume: 12, muted: false, tone: 7, length: 7, colour: 7, ...change };
}
