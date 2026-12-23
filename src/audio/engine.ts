import { INSTRUMENTS, PARTS, type Instrument, type PartId } from "../beat/types";

export type PlayMode = "loop" | "order" | "once";

export interface Position {
  step: number;
  slot: number;
  part: PartId;
}

/** The functions in engine/src/ffi.rs. `at` is the address of the engine. */
interface Exports {
  memory: WebAssembly.Memory;
  engine_new(sampleRate: number): number;
  engine_input(at: number): number;
  engine_load(at: number, length: number): number;
  engine_play(at: number, mode: number, part: number): void;
  engine_stop(at: number): void;
  engine_solo(at: number, instruments: number): void;
  engine_preview(at: number, instrument: number, pitch: number): void;
  engine_render(at: number, frames: number): void;
  engine_left(at: number): number;
  engine_right(at: number): number;
  engine_position(at: number): number;
  engine_silent(at: number): number;
}

const INPUT_BYTES = 1024;
const BLOCK = 128;
const MODES: PlayMode[] = ["loop", "order", "once"];

export type Engine = ReturnType<typeof createEngine>;

/** Wraps the Rust engine. It runs in the audio thread, in the export worker and in tests. */
export function createEngine(module: WebAssembly.Module, sampleRate: number) {
  const rust = new WebAssembly.Instance(module).exports as unknown as Exports;
  const at = rust.engine_new(sampleRate);
  const { buffer } = rust.memory;
  const input = new Uint8Array(buffer, rust.engine_input(at), INPUT_BYTES);

  return {
    left: new Float32Array(buffer, rust.engine_left(at), BLOCK),
    right: new Float32Array(buffer, rust.engine_right(at), BLOCK),

    load(bytes: Uint8Array): "fine" | "damaged" | "newer" {
      if (bytes.length > INPUT_BYTES) return "damaged";
      input.set(bytes);
      return (["fine", "damaged", "newer"] as const)[rust.engine_load(at, bytes.length)] ?? "damaged";
    },
    play: (mode: PlayMode, part: PartId) => rust.engine_play(at, MODES.indexOf(mode), PARTS.indexOf(part)),
    stop: () => rust.engine_stop(at),
    /** Leaves only these instruments; none of them means all. */
    solo(instruments: readonly Instrument[]) {
      rust.engine_solo(
        at,
        instruments.reduce((bits, instrument) => bits | (1 << INSTRUMENTS.indexOf(instrument)), 0),
      );
    },
    preview: (instrument: Instrument, pitch = 0) => rust.engine_preview(at, INSTRUMENTS.indexOf(instrument), pitch),
    render: (frames: number) => rust.engine_render(at, frames),

    get position(): Position | null {
      // JavaScript reads the number as signed, so "nothing plays" arrives as -1.
      const packed = rust.engine_position(at);
      if (packed === -1) return null;
      return { step: packed & 255, slot: (packed >> 8) & 255, part: PARTS[(packed >> 16) & 255]! };
    },
    get silent() {
      return rust.engine_silent(at) === 1;
    },
  };
}
