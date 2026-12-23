import { expect, test } from "vitest";
import { keyNames, noteName } from "./names";

test("notes are spelled the way their key is written", () => {
  expect(noteName(0, "minor", 3)).toBe("E♭");
  expect(noteName(5, "minor", 3)).toBe("A♭");
  expect(noteName(6, "minor", 2)).toBe("G♯");
  expect(noteName(4, "major", 4)).toBe("G♯");
  expect(noteName(9, "minor", 24)).toBe("A");
});

test("keys have the name musicians use", () => {
  expect(keyNames("minor")[1]).toBe("C♯");
  expect(keyNames("major")[1]).toBe("D♭");
  expect(keyNames("minor")[8]).toBe("G♯");
  expect(keyNames("major")[8]).toBe("A♭");
  expect(keyNames("minor")).toHaveLength(12);
});
