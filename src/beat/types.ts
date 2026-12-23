export const DRUMS = ["kick", "snare", "hat", "perc"] as const;
export const LANES = ["bass", "keys"] as const;
export const INSTRUMENTS = [...DRUMS, ...LANES] as const;
export const PARTS = ["A", "B", "C", "D"] as const;

/** The position of a genre in this list is what links store, so new ones go last. */
export const GENRES = [
  "trap",
  "hiphop",
  "drill",
  "reggaeton",
  "rnb",
  "pop",
  "house",
  "afrobeats",
  "lofi",
  "dnb",
  "blank",
] as const;

export type Drum = (typeof DRUMS)[number];
export type Lane = (typeof LANES)[number];
export type Instrument = (typeof INSTRUMENTS)[number];
export type PartId = (typeof PARTS)[number];
export type GenreId = (typeof GENRES)[number];
export type Mode = "minor" | "major";

/** How many times a drum sounds within one step. */
export type Hits = 0 | 1 | 2 | 3 | 4;

/** `pitch` counts semitones above the root of the key. */
export interface Note {
  step: number;
  pitch: number;
  length: number;
}

export type Part = Record<Drum, Hits[]> & Record<Lane, Note[]>;

/** Volume and the three knobs go from 0 to 15. */
export interface Sound {
  model: number;
  volume: number;
  muted: boolean;
  tone: number;
  length: number;
  colour: number;
}

export interface Beat {
  genre: GenreId;
  bpm: number;
  swing: number;
  root: number;
  mode: Mode;
  parts: Record<PartId, Part>;
  order: PartId[];
  sounds: Record<Instrument, Sound>;
}

export const STEPS = 16;
export const MAX_PITCH = 24;
export const MAX_ORDER = 16;
export const MAX_KNOB = 15;
export const BPM = { min: 60, max: 180 };
export const SWING = { min: 0, max: 50 };
export const MAX_NOTES: Record<Lane, number> = { bass: 16, keys: 64 };

/** The names of the sounds each instrument can make, in the order the engine knows them. */
export const MODELS: Record<Instrument, readonly string[]> = {
  kick: ["Deep", "Punchy", "Soft"],
  snare: ["Snare", "Clap", "Rim"],
  hat: ["Closed", "Open", "Shaker"],
  perc: ["Click", "Wood block", "Snap"],
  bass: ["808", "Round", "Plucked"],
  keys: ["Electric piano", "Pluck", "Bell", "Pad"],
};
