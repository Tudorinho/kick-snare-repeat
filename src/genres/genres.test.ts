import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { createEngine } from "../audio/engine";
import { decode, encode } from "../beat/bytes";
import { isEmpty, MAX_KEYS_AT_ONCE } from "../beat/edit";
import { DRUMS, GENRES, INSTRUMENTS, LANES, PARTS, STEPS, type GenreId } from "../beat/types";
import { genres } from "./index";

/** Tempo ranges found in the sources of each genre. */
const TEMPOS: Record<Exclude<GenreId, "blank">, [number, number]> = {
  trap: [130, 170],
  hiphop: [85, 100],
  drill: [138, 151],
  reggaeton: [85, 100],
  rnb: [60, 90],
  pop: [90, 120],
  house: [115, 130],
  afrobeats: [90, 115],
  lofi: [60, 90],
  dnb: [160, 180],
};

const wasm = new WebAssembly.Module(readFileSync(new URL("../audio/engine.wasm", import.meta.url)));

/** WCAG contrast between two colours written as #rrggbb. */
function contrast(one: string, two: string) {
  const light = (colour: string) => {
    const [r, g, b] = [1, 3, 5]
      .map((at) => parseInt(colour.slice(at, at + 2), 16) / 255)
      .map((value) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
  };
  const [dark, bright] = [light(one), light(two)].sort((a, b) => a - b);
  return (bright! + 0.05) / (dark! + 0.05);
}

test("the list has every genre once, in the order links rely on", () => {
  expect(genres.map(({ id }) => id)).toEqual(GENRES);
  expect(new Set(genres.map(({ name }) => name)).size).toBe(genres.length);
});

describe.each(genres)("$name", (genre) => {
  const { beat, tips, sources, plastic, id } = genre;
  const isBlank = id === "blank";

  test("can be sent to the engine and put in a link", () => {
    expect(beat.genre).toBe(id);
    expect(decode(encode(beat))).toEqual({ ok: true, beat });
  });

  test("has four parts, all of them in the order", () => {
    for (const part of PARTS) expect(isEmpty(beat.parts[part]), part).toBe(isBlank);
    if (!isBlank) expect(new Set(beat.order)).toEqual(new Set(PARTS));
  });

  test("never asks for more keys than can sound together", () => {
    for (const part of PARTS) {
      for (let step = 0; step < STEPS; step++) {
        const held = beat.parts[part].keys.filter((note) => note.step <= step && step < note.step + note.length);
        expect(held.length).toBeLessThanOrEqual(MAX_KEYS_AT_ONCE);
      }
    }
  });

  test("has tips about things that can be seen in part A", () => {
    expect(tips).toHaveLength(isBlank ? 1 : 3);
    const { A } = (genre.example ?? beat).parts;
    for (const { title, steps } of tips) {
      expect(Object.keys(steps).length, title).toBeGreaterThan(0);
      for (const instrument of INSTRUMENTS) {
        const drum = DRUMS.find((name) => name === instrument);
        const lane = LANES.find((name) => name === instrument);
        for (const step of steps[instrument] ?? []) {
          const isThere = drum ? A[drum][step]! > 0 : A[lane!].some((note) => note.step === step);
          expect(isThere, `${title}: ${instrument} on step ${step}`).toBe(true);
        }
      }
    }
  });

  test("names at least two sources and a tempo they agree with", () => {
    if (isBlank) return;
    expect(new Set(sources.map(({ url }) => url)).size).toBeGreaterThanOrEqual(2);
    const [min, max] = TEMPOS[id];
    expect(beat.bpm).toBeGreaterThanOrEqual(min);
    expect(beat.bpm).toBeLessThanOrEqual(max);
  });

  test("can be read on its plastic", () => {
    expect(contrast(plastic.text, plastic.shell)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(plastic.text, plastic.board)).toBeGreaterThanOrEqual(4.5);
  });

  test("is neither too quiet nor too loud", () => {
    const engine = createEngine(wasm, 48_000);
    engine.load(encode(beat));
    engine.play("once", "A");
    let loudest = 0;
    while (engine.position !== null || loudest === 0) {
      engine.render(128);
      for (const sample of engine.left) loudest = Math.max(loudest, Math.abs(sample));
      if (engine.position === null) break;
    }
    expect(loudest).toBeLessThan(1);
    if (!isBlank) expect(loudest).toBeGreaterThan(0.5);
  });
});
