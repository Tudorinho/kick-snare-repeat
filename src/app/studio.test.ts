import { expect, test } from "vitest";
import { emptyBeat, putHits, setTempo } from "../beat/edit";
import { start } from "../beat/history";
import type { Beat } from "../beat/types";
import { blank } from "../genres/blank";
import { trap } from "../genres/trap";
import { open, reduce, shown, type Action, type Studio } from "./studio";

const run = (studio: Studio, ...actions: Action[]) => actions.reduce(reduce, studio);
const fresh = () => open(start(trap.beat));
const faster: Action = { type: "change", edit: (beat) => setTempo(beat, 150) };
const shared: Beat = setTempo(emptyBeat(), 99);

test("starts with the whole song and part A", () => {
  expect(shown(fresh())).toEqual({ beat: trap.beat, part: "A" });
  expect(fresh().mode).toBe("order");
});

test("changes the beat and undoes it", () => {
  const changed = run(fresh(), faster);
  expect(shown(changed).beat.bpm).toBe(150);
  expect(shown(run(changed, { type: "undo" })).beat.bpm).toBe(140);
  expect(shown(run(changed, { type: "undo" }, { type: "redo" })).beat.bpm).toBe(150);
});

test("says so when there is nothing to undo or redo", () => {
  expect(run(fresh(), { type: "undo" }).message?.text).toBe("Nothing to undo");
  expect(run(fresh(), { type: "redo" }).message?.text).toBe("Nothing to redo");
});

test("choosing a part repeats it", () => {
  expect(run(fresh(), { type: "part", part: "C" })).toMatchObject({ part: "C", mode: "loop" });
});

test("changing a pad while the song plays repeats that part, so it stays in view", () => {
  const edit = (beat: Beat) => putHits(beat, "B", "kick", 1, 1);
  const studio = run(fresh(), { type: "change", edit, stayOn: "B" });
  expect(studio).toMatchObject({ part: "B", mode: "loop" });
  expect(studio.message?.text).toBe("Repeating part B while you change it");
  expect(run(studio, { type: "change", edit, stayOn: "B" }).message).toEqual(studio.message);
});

test("a fifth note is refused with a reason", () => {
  const studio = run(fresh(), { type: "change", edit: () => "too-many-notes" });
  expect(shown(studio).beat).toEqual(trap.beat);
  expect(studio.message?.text).toBe("Four notes at a time");
});

test("a genre replaces the beat, and one undo brings it back", () => {
  const studio = run(fresh(), faster, { type: "part", part: "C" }, { type: "genre", id: "blank" });
  expect(shown(studio)).toEqual({ beat: blank.beat, part: "A" });
  expect(studio.message).toMatchObject({ text: "Blank replaced your beat", undo: true });
  expect(shown(run(studio, { type: "undo" })).beat.bpm).toBe(150);
});

test("an example is shown without touching the beat, the part or the mode", () => {
  const before = run(fresh(), faster, { type: "part", part: "C" });
  const during = run(before, { type: "example", tip: 1 });
  expect(shown(during)).toEqual({ beat: trap.beat, part: "A" });
  const after = run(during, { type: "end-example" });
  expect(shown(after)).toEqual(shown(before));
  expect(after.mode).toBe(before.mode);
});

test("an example cannot be changed", () => {
  const studio = run(fresh(), { type: "example", tip: 0 }, faster, { type: "part", part: "B" });
  expect(shown(studio)).toEqual({ beat: trap.beat, part: "A" });
  expect(studio.message?.text).toBe("Go back to your beat to change it");
  expect(shown(run(studio, { type: "end-example" })).beat.bpm).toBe(140);
});

test("choosing a genre ends the example", () => {
  expect(run(fresh(), { type: "example", tip: 0 }, { type: "genre", id: "blank" }).example).toBeNull();
});

test("Blank has an example of its own", () => {
  const studio = run(fresh(), { type: "genre", id: "blank" }, { type: "example", tip: 0 });
  expect(shown(studio).beat.parts.A.kick[0]).toBe(1);
});

test("a shared beat leaves the visitor's own beat alone until it is changed", () => {
  const own = run(fresh(), faster);
  const visiting = run(own, { type: "shared", beat: shared });
  expect(shown(visiting).beat).toEqual(shared);
  expect(visiting.own).toEqual(own.history);
  expect(shown(run(visiting, { type: "back-to-own" })).beat.bpm).toBe(150);

  const kept = run(visiting, { type: "change", edit: (beat) => setTempo(beat, 77) });
  expect(kept.own).toBeNull();
  expect(shown(kept).beat).toEqual(setTempo(shared, 77));
  expect(shown(run(kept, { type: "undo" })).beat).toEqual(shared);
  expect(shown(run(kept, { type: "undo" }, { type: "undo" })).beat.bpm).toBe(150);
});

test("a change that changes nothing does not adopt a shared beat", () => {
  const visiting = run(fresh(), { type: "shared", beat: shared });
  expect(run(visiting, { type: "change", edit: (beat) => ({ ...beat }) }).own).not.toBeNull();
});

test("the offer to undo a genre is gone after the next change", () => {
  const studio = run(fresh(), { type: "genre", id: "blank" }, faster);
  expect(studio.message).toBeNull();
});

test("a second link does not lose the visitor's own beat", () => {
  const studio = run(fresh(), { type: "shared", beat: shared }, { type: "shared", beat: setTempo(shared, 120) });
  expect(shown(run(studio, { type: "back-to-own" })).beat).toEqual(trap.beat);
});

test("a link to the beat that is already open changes nothing", () => {
  expect(run(fresh(), { type: "shared", beat: trap.beat }).own).toBeNull();
});
