import { expect, test } from "vitest";
import { chord, writePart } from "./write";

test("reads hits and scale degrees", () => {
  const part = writePart(
    {
      kick: "1000 0020 0000 0000",
      bass: [
        [0, 0, 4],
        [4, 2, 2],
        [8, 7, 1],
      ],
    },
    "minor",
  );
  expect(part.kick).toEqual([1, 0, 0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  expect(part.snare).toEqual(Array(16).fill(0));
  expect(part.bass.map(({ pitch }) => pitch)).toEqual([0, 3, 12]);
  expect(writePart({ bass: [[4, 2, 2]] }, "major").bass).toEqual([{ step: 4, pitch: 4, length: 2 }]);
});

test("stacks chords in thirds", () => {
  expect(chord(4, 1, 3, 4)).toEqual([
    [4, 1, 3],
    [4, 3, 3],
    [4, 5, 3],
    [4, 7, 3],
  ]);
});

test("refuses a bar that is not sixteen steps", () => {
  expect(() => writePart({ kick: "100" }, "minor")).toThrow("16 steps");
});
