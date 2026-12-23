import { expect, test } from "vitest";
import { trap as genre } from "../genres/trap";
import { decode, encode } from "./bytes";
import * as edit from "./edit";
import type { Beat, Note } from "./types";

const trap = genre.beat;
const blank: Beat = edit.emptyBeat();
const withNotes = (lane: "bass" | "keys", notes: Note[]): Beat =>
  notes.reduce((beat, note) => edit.addNote(beat, "A", lane, note) as Beat, blank);
const note = (step: number, pitch: number, length = 2): Note => ({ step, pitch, length });

test("no change touches the beat it was given", () => {
  const before = structuredClone(trap);
  edit.putHits(trap, "A", "kick", 1, 4);
  edit.addNote(trap, "A", "keys", note(1, 1));
  edit.resizeNote(trap, "A", "bass", 0, 1);
  edit.removeNote(trap, "A", "bass", 0);
  edit.setKey(trap, 3, "major");
  edit.setSound(trap, "kick", { muted: true });
  edit.copyPart(trap, "A", "B");
  edit.clearPart(trap, "A");
  edit.setOrder(trap, ["D"]);
  expect(trap).toEqual(before);
});

test("hits are placed in one part only, and can be cleared", () => {
  const placed = edit.putHits(blank, "B", "hat", 6, 3);
  expect(placed.parts.B.hat[6]).toBe(3);
  expect(placed.parts.A.hat[6]).toBe(0);
  expect(edit.putHits(placed, "B", "hat", 6, 0)).toEqual(blank);
});

test("tempo, swing, volume and order stay within their limits", () => {
  expect(edit.setTempo(blank, 500).bpm).toBe(180);
  expect(edit.setTempo(blank, 100.6).bpm).toBe(101);
  expect(edit.setSwing(blank, -4).swing).toBe(0);
  expect(edit.setSound(blank, "keys", { volume: 99, model: 9 }).sounds.keys).toMatchObject({ volume: 15, model: 3 });
  expect(edit.setOrder(blank, Array(20).fill("B")).order).toHaveLength(16);
  expect(edit.setOrder(blank, []).order).toEqual(["A"]);
});

test("a note ends with the bar", () => {
  expect(withNotes("keys", [note(15, 0, 4)]).parts.A.keys).toEqual([note(15, 0, 1)]);
  const beat = withNotes("bass", [note(12, 0)]);
  expect((edit.resizeNote(beat, "A", "bass", 0, 9) as Beat).parts.A.bass[0]!.length).toBe(4);
  expect((edit.resizeNote(beat, "A", "bass", 0, 0) as Beat).parts.A.bass[0]!.length).toBe(1);
});

test("a note on top of a longer one of the same pitch shortens it", () => {
  expect(withNotes("keys", [note(0, 5, 8), note(4, 5)]).parts.A.keys).toEqual([note(0, 5, 4), note(4, 5)]);
  expect(withNotes("keys", [note(4, 5), note(4, 5, 6)]).parts.A.keys).toEqual([note(4, 5, 6)]);
  const beat = withNotes("keys", [note(0, 5), note(4, 5)]);
  expect((edit.resizeNote(beat, "A", "keys", 0, 9) as Beat).parts.A.keys[0]!.length).toBe(4);
});

test("notes stay sorted, which the link relies on", () => {
  const beat = withNotes("keys", [note(8, 0), note(0, 7), note(0, 3)]);
  expect(beat.parts.A.keys.map(({ step, pitch }) => [step, pitch])).toEqual([
    [0, 3],
    [0, 7],
    [8, 0],
  ]);
  expect(decode(encode(beat))).toEqual({ ok: true, beat });
});

test("a fifth key at the same time is refused, also when a note is made longer", () => {
  const four = withNotes("keys", [note(0, 0, 5), note(1, 3, 5), note(2, 7, 4), note(3, 10, 1)]);
  expect(edit.addNote(four, "A", "keys", note(3, 12))).toBe("too-many-notes");
  const later = edit.addNote(four, "A", "keys", note(4, 12, 1)) as Beat;
  expect(edit.resizeNote(later, "A", "keys", 3, 2)).toBe("too-many-notes");
});

test("a new bass note may overlap the one before, which makes it slide", () => {
  expect(withNotes("bass", [note(0, 0, 8), note(4, 7, 4)]).parts.A.bass).toEqual([note(0, 0, 8), note(4, 7, 4)]);
});

test("two bass notes cannot start together", () => {
  expect(withNotes("bass", [note(0, 0), note(0, 7)]).parts.A.bass).toEqual([note(0, 7)]);
  expect(withNotes("bass", [note(0, 7), note(0, 0)]).parts.A.bass).toEqual([note(0, 0)]);
});

test("changing between minor and major moves the notes of the key only", () => {
  const minor = withNotes("keys", [note(0, 3), note(2, 8), note(4, 10), note(6, 1), note(8, 15)]);
  const major = edit.setKey(minor, 7, "major");
  expect(major.parts.A.keys.map(({ pitch }) => pitch)).toEqual([4, 9, 11, 1, 16]);
  expect(major.root).toBe(7);
  expect(edit.setKey(major, 0, "minor").parts).toEqual(minor.parts);
});

test("notes that meet after a change of key become one", () => {
  const minor = withNotes("keys", [note(0, 3, 4), note(0, 4)]);
  expect(edit.setKey(minor, 0, "major").parts.A.keys).toEqual([note(0, 4)]);
});

test("parts can be copied and cleared", () => {
  const copied = edit.copyPart(trap, "A", "D");
  expect(copied.parts.D).toEqual(trap.parts.A);
  expect(edit.isEmpty(edit.clearPart(copied, "D").parts.D)).toBe(true);
  expect(edit.isEmpty(trap.parts.A)).toBe(false);
});
