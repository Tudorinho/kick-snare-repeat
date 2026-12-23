import { createEngine } from "./engine";
import wasmUrl from "./engine.wasm?url";
import { writeWav } from "./wav";

const RATE = 44_100;
const BLOCK = 128;
/** Longer than sixteen slow bars and the longest sound. It only matters if the engine never ends. */
const MAX_SECONDS = 120;

/** Plays the order once, as fast as the computer can, with the same engine that is heard on the page. */
async function render(bytes: Uint8Array) {
  const wasm = await WebAssembly.compile(await (await fetch(wasmUrl)).arrayBuffer());
  const engine = createEngine(wasm, RATE);
  if (engine.load(bytes) !== "fine") throw new Error("The engine could not read the beat.");
  engine.play("once", "A");

  const left = new Float32Array(MAX_SECONDS * RATE);
  const right = new Float32Array(MAX_SECONDS * RATE);
  let length = 0;
  while (!engine.silent && length + BLOCK <= left.length) {
    engine.render(BLOCK);
    left.set(engine.left, length);
    right.set(engine.right, length);
    length += BLOCK;
  }
  return writeWav(left.subarray(0, length), right.subarray(0, length), RATE);
}

self.onmessage = async ({ data }: MessageEvent<Uint8Array>) => {
  try {
    const file = await render(data);
    self.postMessage(file, { transfer: [file.buffer] });
  } catch {
    self.postMessage(null);
  }
};
