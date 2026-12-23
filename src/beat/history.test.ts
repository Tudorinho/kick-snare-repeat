import { expect, test } from "vitest";
import { emptyBeat, setTempo } from "./edit";
import { commit, redo, start, undo } from "./history";

const at = (bpm: number) => setTempo(emptyBeat(), bpm);

test("undo and redo walk through the changes", () => {
  const history = commit(commit(start(at(100)), at(110)), at(120));
  const back = undo(undo(history));
  expect(back.present.bpm).toBe(100);
  expect(undo(back)).toBe(back);
  expect(redo(redo(back)).present.bpm).toBe(120);
  expect(redo(history)).toBe(history);
});

test("a new change forgets what was undone", () => {
  const history = commit(undo(commit(start(at(100)), at(110))), at(130));
  expect(redo(history)).toBe(history);
  expect(undo(history).present.bpm).toBe(100);
});

test("changes of one drag are undone together", () => {
  let history = start(at(100));
  for (let bpm = 101; bpm <= 110; bpm++) history = commit(history, at(bpm), "drag 1");
  expect(history.present.bpm).toBe(110);
  expect(undo(history).present.bpm).toBe(100);
  history = commit(history, at(150), "drag 2");
  expect(undo(history).present.bpm).toBe(110);
});

test("after undoing a drag, the same drag starts a new step", () => {
  const history = commit(undo(commit(start(at(100)), at(110), "drag")), at(120), "drag");
  expect(undo(history).present.bpm).toBe(100);
});

test("a change that changes nothing is not a step", () => {
  const history = start(at(100));
  expect(commit(history, at(100))).toBe(history);
});

test("the last hundred changes are kept", () => {
  let history = start(at(60));
  for (let step = 1; step <= 101; step++) history = commit(history, at(60 + step));
  expect(history.past).toHaveLength(100);
  expect(history.past[0]!.bpm).toBe(61);
});
