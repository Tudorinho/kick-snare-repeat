import { SCALES } from "./scale";
import {
  BPM,
  DRUMS,
  INSTRUMENTS,
  LANES,
  MAX_KNOB,
  MAX_ORDER,
  MAX_PITCH,
  MODELS,
  PARTS,
  STEPS,
  SWING,
  type Beat,
  type Drum,
  type Hits,
  type Instrument,
  type Lane,
  type Mode,
  type Note,
  type Part,
  type PartId,
  type Sound,
} from "./types";

// Every change takes a beat and returns a new one. The old one stays as it was, which is what makes undo simple.

export const MAX_KEYS_AT_ONCE = 4;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, Math.round(value)));
const byStepThenPitch = (a: Note, b: Note) => a.step - b.step || a.pitch - b.pitch;

function record<Key extends string, Value>(keys: readonly Key[], value: (key: Key) => Value) {
  return Object.fromEntries(keys.map((key) => [key, value(key)])) as Record<Key, Value>;
}

export const emptyPart = (): Part => ({
  ...record(DRUMS, () => Array<Hits>(STEPS).fill(0)),
  ...record(LANES, (): Note[] => []),
});

export const isEmpty = (part: Part) =>
  DRUMS.every((drum) => part[drum].every((hits) => hits === 0)) && LANES.every((lane) => part[lane].length === 0);

export const emptyBeat = (): Beat => ({
  genre: "blank",
  bpm: 100,
  swing: 0,
  root: 0,
  mode: "minor",
  parts: record(PARTS, emptyPart),
  order: ["A"],
  sounds: record(INSTRUMENTS, () => ({ model: 0, volume: 12, muted: false, tone: 7, length: 7, colour: 7 })),
});

function changePart(beat: Beat, id: PartId, change: Partial<Part>): Beat {
  return { ...beat, parts: { ...beat.parts, [id]: { ...beat.parts[id], ...change } } };
}

export function putHits(beat: Beat, part: PartId, drum: Drum, step: number, hits: Hits): Beat {
  return changePart(beat, part, { [drum]: beat.parts[part][drum].with(step, hits) });
}

/** Sorts the notes, keeps them inside the bar, and makes sure that no two of one pitch overlap. */
function tidy(notes: Note[], lane: Lane): Note[] {
  const kept: Note[] = [];
  for (const note of notes.toSorted(byStepThenPitch)) {
    const before = kept.findLast((other) =>
      lane === "bass" ? other.step === note.step || other.pitch === note.pitch : other.pitch === note.pitch,
    );
    if (before?.step === note.step) kept.splice(kept.indexOf(before), 1);
    else if (before && before.step + before.length > note.step) {
      kept[kept.indexOf(before)] = { ...before, length: note.step - before.step };
    }
    kept.push({ ...note, length: clamp(note.length, 1, STEPS - note.step) });
  }
  return kept;
}

function setNotes(beat: Beat, part: PartId, lane: Lane, notes: Note[]): Beat | "too-many-notes" {
  const tidied = tidy(notes, lane);
  const atOnce = Array.from(
    { length: STEPS },
    (_, step) => tidied.filter((note) => note.step <= step && step < note.step + note.length).length,
  );
  if (lane === "keys" && Math.max(...atOnce) > MAX_KEYS_AT_ONCE) return "too-many-notes";
  return changePart(beat, part, { [lane]: tidied });
}

export function addNote(beat: Beat, part: PartId, lane: Lane, note: Note): Beat | "too-many-notes" {
  // The bass plays one note at a time, so a new one takes the place of another on the same step.
  const others = beat.parts[part][lane].filter((other) => lane !== "bass" || other.step !== note.step);
  return setNotes(beat, part, lane, [...others, note]);
}

export function resizeNote(beat: Beat, part: PartId, lane: Lane, index: number, length: number) {
  const notes = beat.parts[part][lane];
  return setNotes(beat, part, lane, notes.with(index, { ...notes[index]!, length: Math.max(1, length) }));
}

export function removeNote(beat: Beat, part: PartId, lane: Lane, index: number): Beat {
  return changePart(beat, part, { [lane]: beat.parts[part][lane].toSpliced(index, 1) });
}

/** The root only names the lowest note. Going from minor to major also moves the third, sixth and seventh. */
export function setKey(beat: Beat, root: number, mode: Mode): Beat {
  const move = (pitch: number) => {
    const degree = SCALES[beat.mode].indexOf(pitch % 12);
    return degree < 0 ? pitch : Math.min(MAX_PITCH, pitch - (pitch % 12) + SCALES[mode][degree]!);
  };
  const parts = record(PARTS, (id): Part => {
    const lanes = record(LANES, (lane) =>
      tidy(
        beat.parts[id][lane].map((note) => ({ ...note, pitch: move(note.pitch) })),
        lane,
      ),
    );
    return { ...beat.parts[id], ...lanes };
  });
  return { ...beat, root: clamp(root, 0, 11), mode, parts };
}

export function setSound(beat: Beat, instrument: Instrument, change: Partial<Sound>): Beat {
  const sound = { ...beat.sounds[instrument], ...change };
  const next: Sound = {
    model: clamp(sound.model, 0, MODELS[instrument].length - 1),
    muted: sound.muted,
    volume: clamp(sound.volume, 0, MAX_KNOB),
    tone: clamp(sound.tone, 0, MAX_KNOB),
    length: clamp(sound.length, 0, MAX_KNOB),
    colour: clamp(sound.colour, 0, MAX_KNOB),
  };
  return { ...beat, sounds: { ...beat.sounds, [instrument]: next } };
}

export const setTempo = (beat: Beat, bpm: number): Beat => ({ ...beat, bpm: clamp(bpm, BPM.min, BPM.max) });
export const setSwing = (beat: Beat, swing: number): Beat => ({ ...beat, swing: clamp(swing, SWING.min, SWING.max) });
export const setOrder = (beat: Beat, order: PartId[]): Beat => ({
  ...beat,
  order: order.length === 0 ? ["A"] : order.slice(0, MAX_ORDER),
});

export const copyPart = (beat: Beat, from: PartId, to: PartId): Beat => changePart(beat, to, beat.parts[from]);
export const clearPart = (beat: Beat, part: PartId): Beat => changePart(beat, part, emptyPart());
