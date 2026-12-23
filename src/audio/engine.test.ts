import { readFileSync } from "node:fs";
import { beforeEach, expect, test } from "vitest";
import fixtures from "../../fixtures/beats.json";
import { encode } from "../beat/bytes";
import type { Beat } from "../beat/types";
import { createEngine, type Engine } from "./engine";

// The real engine, as the page uses it. Build it first with `npm run engine`.
const wasm = new WebAssembly.Module(readFileSync(new URL("./engine.wasm", import.meta.url)));
const beat = (name: keyof typeof fixtures) => encode(fixtures[name].beat as Beat);

let engine: Engine;
beforeEach(() => {
  engine = createEngine(wasm, 48_000);
});

function peak(blocks: number) {
  let loudest = 0;
  for (let block = 0; block < blocks; block++) {
    engine.render(128);
    for (const side of [engine.left, engine.right])
      for (const sample of side) loudest = Math.max(loudest, Math.abs(sample));
  }
  return loudest;
}

test("plays a beat written by the page", () => {
  expect(engine.load(beat("full"))).toBe("fine");
  expect(peak(10)).toBe(0);
  engine.play("order", "A");
  expect(peak(100)).toBeGreaterThan(0.3);
});

test("says which step, slot and part is playing", () => {
  engine.load(beat("notes")); // A A B A C A B D
  expect(engine.position).toBeNull();
  engine.play("loop", "C");
  engine.render(128);
  expect(engine.position).toEqual({ step: 0, slot: 0, part: "C" });
  engine.stop();
  expect(engine.position).toBeNull();
});

test("tells a damaged beat from a newer one", () => {
  expect(engine.load(Uint8Array.of(1, 2, 3))).toBe("damaged");
  expect(engine.load(Uint8Array.of(2, 2))).toBe("newer");
  expect(engine.load(new Uint8Array(5_000))).toBe("damaged");
});

test("solo and preview take instrument names", () => {
  engine.load(beat("full"));
  engine.solo(["keys"]);
  engine.preview("snare");
  expect(peak(5)).toBeGreaterThan(0.05);
});

test("playing once ends in silence", () => {
  engine.load(beat("hits"));
  engine.play("once", "A");
  expect(engine.silent).toBe(false);
  peak(2_000);
  expect(engine.silent).toBe(true);
});
