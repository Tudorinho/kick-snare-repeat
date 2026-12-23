import { beforeEach, expect, test, vi } from "vitest";
import { setTempo } from "../beat/edit";
import { commit, start, undo } from "../beat/history";
import { trap } from "../genres/trap";
import { loadHistory, saveHistory } from "./storage";

const saved = new Map<string, string>();
beforeEach(() => {
  saved.clear();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => void saved.set(key, value),
  });
});
const history = undo(commit(commit(start(trap.beat), setTempo(trap.beat, 150)), setTempo(trap.beat, 160)));

test("a beat comes back with everything that can be undone and redone", () => {
  saveHistory(history);
  expect(loadHistory()).toEqual(history);
});

test("nothing saved, or something unreadable, is no beat", () => {
  expect(loadHistory()).toBeNull();
  for (const text of ["", "{", "null", "7", '{"past":[],"present":"x","future":[]}', '{"present":"AAAA"}']) {
    saved.set("kick-snare-repeat:1", text);
    expect(loadHistory(), text).toBeNull();
  }
});

test("steps that cannot be read are left out, and the beat is kept", () => {
  saveHistory(history);
  const value = JSON.parse(saved.get("kick-snare-repeat:1")!);
  saved.set("kick-snare-repeat:1", JSON.stringify({ ...value, past: ["damaged"] }));
  expect(loadHistory()).toEqual({ ...history, past: [] });
});

test("blocked or full storage is not a problem", () => {
  const blocked = () => {
    throw new Error("blocked");
  };
  vi.stubGlobal("localStorage", { getItem: blocked, setItem: blocked });
  expect(() => saveHistory(history)).not.toThrow();
  expect(loadHistory()).toBeNull();
});
