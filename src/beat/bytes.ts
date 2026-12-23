import {
  BPM,
  DRUMS,
  GENRES,
  INSTRUMENTS,
  LANES,
  MAX_NOTES,
  MAX_ORDER,
  MAX_PITCH,
  MODELS,
  PARTS,
  STEPS,
  SWING,
  type Beat,
  type Hits,
  type Note,
  type Part,
  type PartId,
  type Sound,
} from "./types";

/**
 * One beat is one short list of bytes. Links, saved beats and the Rust engine all use it.
 * The layout is described in the README, and engine/src/beat.rs reads the same one.
 */
const VERSION = 1;
const MUTED = 16;
const MAJOR = 16;

export type Decoded = { ok: true; beat: Beat } | { ok: false; reason: "damaged" | "newer" };

const sum = (bytes: ArrayLike<number>) => Array.from(bytes).reduce((total, byte) => total + byte, 0) % 256;

export function encode(beat: Beat): Uint8Array {
  const order = beat.order.reduce((bits, part, slot) => bits + PARTS.indexOf(part) * 4 ** slot, 0);
  const bytes = [
    VERSION,
    GENRES.indexOf(beat.genre),
    beat.bpm,
    beat.swing,
    beat.root + (beat.mode === "major" ? MAJOR : 0),
    beat.order.length,
    ...[0, 1, 2, 3].map((index) => Math.floor(order / 256 ** index) % 256),
  ];
  for (const instrument of INSTRUMENTS) {
    const sound = beat.sounds[instrument];
    bytes.push(
      sound.model + (sound.muted ? MUTED : 0),
      sound.volume * 16 + sound.tone,
      sound.length * 16 + sound.colour,
    );
  }
  for (const id of PARTS) {
    const part = beat.parts[id];
    for (const drum of DRUMS) {
      for (let step = 0; step < STEPS; step += 2) bytes.push(part[drum][step]! + part[drum][step + 1]! * 16);
    }
    for (const lane of LANES) {
      const notes = part[lane].toSorted((a, b) => a.step - b.step || a.pitch - b.pitch);
      bytes.push(notes.length);
      for (const { step, pitch, length } of notes) bytes.push(step + (length - 1) * 16, pitch);
    }
  }
  bytes.push(sum(bytes));
  return Uint8Array.from(bytes);
}

class Damaged extends Error {}

/** Takes bytes from the front, one at a time, and refuses values that a beat cannot have. */
class Reader {
  private at = 0;

  constructor(private readonly bytes: Uint8Array) {}

  next(min = 0, max = 255): number {
    const value = this.bytes[this.at++];
    if (value === undefined || value < min || value > max) throw new Damaged();
    return value;
  }

  get done() {
    return this.at === this.bytes.length;
  }
}

function readSound(reader: Reader, models: number): Sound {
  const model = reader.next();
  const volume = reader.next();
  const length = reader.next();
  if (model % MUTED >= models || model >= MUTED * 2) throw new Damaged();
  return {
    model: model % MUTED,
    volume: volume >> 4,
    muted: model >= MUTED,
    tone: volume & 15,
    length: length >> 4,
    colour: length & 15,
  };
}

function readHits(reader: Reader): Hits[] {
  const hits: number[] = [];
  while (hits.length < STEPS) {
    const pair = reader.next();
    hits.push(pair & 15, pair >> 4);
  }
  if (hits.some((count) => count > 4)) throw new Damaged();
  return hits as Hits[];
}

function readNotes(reader: Reader, max: number): Note[] {
  return Array.from({ length: reader.next(0, max) }, () => {
    const when = reader.next();
    const note = { step: when & 15, pitch: reader.next(0, MAX_PITCH), length: (when >> 4) + 1 };
    if (note.step + note.length > STEPS) throw new Damaged();
    return note;
  });
}

function fromEntries<Key extends string, Value>(keys: readonly Key[], read: (key: Key) => Value) {
  return Object.fromEntries(keys.map((key) => [key, read(key)])) as Record<Key, Value>;
}

function read(reader: Reader): Beat {
  reader.next(VERSION, VERSION);
  const genre = GENRES[reader.next(0, GENRES.length - 1)]!;
  const bpm = reader.next(BPM.min, BPM.max);
  const swing = reader.next(SWING.min, SWING.max);
  const key = reader.next(0, MAJOR + 11);
  if (key % MAJOR > 11) throw new Damaged();
  const slots = reader.next(1, MAX_ORDER);
  const packed = Array.from({ length: 4 }, () => reader.next());
  const order = Array.from({ length: slots }, (_, slot): PartId => {
    return PARTS[(packed[slot >> 2]! >> ((slot % 4) * 2)) & 3]!;
  });
  const sounds = fromEntries(INSTRUMENTS, (instrument) => readSound(reader, MODELS[instrument].length));
  const parts = fromEntries(PARTS, (): Part => {
    return {
      ...fromEntries(DRUMS, () => readHits(reader)),
      ...fromEntries(LANES, (lane) => readNotes(reader, MAX_NOTES[lane])),
    };
  });
  reader.next();
  if (!reader.done) throw new Damaged();
  return { genre, bpm, swing, root: key % MAJOR, mode: key >= MAJOR ? "major" : "minor", parts, order, sounds };
}

export function decode(bytes: Uint8Array): Decoded {
  if (bytes.length < 2 || sum(bytes.subarray(0, -1)) !== bytes.at(-1)) return { ok: false, reason: "damaged" };
  if (bytes[0]! > VERSION) return { ok: false, reason: "newer" };
  try {
    return { ok: true, beat: read(new Reader(bytes)) };
  } catch (error) {
    if (error instanceof Damaged) return { ok: false, reason: "damaged" };
    throw error;
  }
}

export function toLink(beat: Beat): string {
  return btoa(String.fromCharCode(...encode(beat)))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");
}

export function fromLink(text: string): Decoded {
  if (!/^[\w-]+$/.test(text)) return { ok: false, reason: "damaged" };
  try {
    const binary = atob(text.replaceAll("-", "+").replaceAll("_", "/"));
    return decode(Uint8Array.from(binary, (character) => character.charCodeAt(0)));
  } catch {
    return { ok: false, reason: "damaged" };
  }
}
