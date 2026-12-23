import { describe, expect, test } from "vitest";
import fixtures from "../../fixtures/beats.json";
import { decode, encode, fromLink, toLink } from "./bytes";
import type { Beat } from "./types";

const cases = Object.entries(fixtures).map(([name, { beat, bytes }]) => ({
  name,
  beat: beat as Beat,
  bytes: Uint8Array.from(Buffer.from(bytes, "hex")),
}));
const hits = cases.find(({ name }) => name === "hits")!;

/** Changes one byte and corrects the sum, so only the value itself is wrong. */
function withByte(bytes: Uint8Array, index: number, value: number) {
  const changed = bytes.slice();
  changed[index] = value;
  changed[changed.length - 1] = changed.slice(0, -1).reduce((sum, byte) => sum + byte, 0) % 256;
  return changed;
}

describe.each(cases)("the $name beat", ({ beat, bytes }) => {
  test("becomes the agreed bytes", () => {
    expect(encode(beat)).toEqual(bytes);
  });

  test("is read back unchanged", () => {
    expect(decode(bytes)).toEqual({ ok: true, beat });
  });

  test("survives a link that is safe in an address", () => {
    expect(toLink(beat)).toMatch(/^[\w-]+$/);
    expect(fromLink(toLink(beat))).toEqual({ ok: true, beat });
  });

  test("is refused when the end is missing", () => {
    expect(decode(bytes.slice(0, -1))).toEqual({ ok: false, reason: "damaged" });
  });
});

test("notes are written in order of step, then pitch", () => {
  const { beat } = cases.find(({ name }) => name === "notes")!;
  const shuffled = structuredClone(beat);
  shuffled.parts.D.keys.reverse();
  expect(encode(shuffled)).toEqual(encode(beat));
});

test("a change to any single byte is noticed", () => {
  for (let index = 0; index < hits.bytes.length; index++) {
    const changed = hits.bytes.slice();
    changed[index]! ^= 1;
    expect(decode(changed).ok, `byte ${index}`).toBe(false);
  }
});

test("a beat from a newer version is recognised", () => {
  expect(decode(withByte(hits.bytes, 0, 2))).toEqual({ ok: false, reason: "newer" });
});

test.each([
  ["genre", 1, 11],
  ["tempo too slow", 2, 59],
  ["tempo too fast", 2, 181],
  ["swing", 3, 51],
  ["root", 4, 12],
  ["empty order", 5, 0],
  ["long order", 5, 17],
  ["kick model", 10, 3],
  ["hits", 28, 5],
  ["number of notes", 60, 17],
])("a wrong value is refused: %s", (_, index, value) => {
  expect(decode(withByte(hits.bytes, index, value))).toEqual({ ok: false, reason: "damaged" });
});

test("a note past the end of the bar is refused", () => {
  const beat = structuredClone(hits.beat);
  beat.parts.A.bass = [{ step: 15, pitch: 0, length: 2 }];
  expect(decode(encode(beat))).toEqual({ ok: false, reason: "damaged" });
});

test.each(["", "%%", "hello", "é"])("a link that is not a beat is refused: %j", (text) => {
  expect(fromLink(text)).toEqual({ ok: false, reason: "damaged" });
});
