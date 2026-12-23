import { createEngine } from "./engine";
import type { Message, Report } from "./messages";

// TypeScript has no types for the audio thread, so these are the few that are used here.
declare const sampleRate: number;
declare class AudioWorkletProcessor {
  readonly port: MessagePort;
}
declare function registerProcessor(name: string, processor: unknown): void;

class EngineProcessor extends AudioWorkletProcessor {
  private readonly engine;
  private reported = "";

  constructor({ processorOptions }: { processorOptions: { wasm: ArrayBuffer } }) {
    super();
    this.engine = createEngine(new WebAssembly.Module(processorOptions.wasm), sampleRate);
    this.port.onmessage = ({ data }: MessageEvent<Message>) => this.receive(data);
  }

  private receive(message: Message) {
    switch (message.type) {
      case "load":
        return this.engine.load(message.bytes);
      case "play":
        return this.engine.play(message.mode, message.part);
      case "stop":
        return this.engine.stop();
      case "solo":
        return this.engine.solo(message.instruments);
      case "preview":
        return this.engine.preview(message.instrument, message.pitch);
    }
  }

  /** The browser calls this for every block of 128 samples, about 375 times a second. */
  process(_inputs: Float32Array[][], [output]: Float32Array[][]) {
    const [left, right] = output!;
    this.engine.render(left!.length);
    left!.set(this.engine.left);
    right?.set(this.engine.right);
    this.report(this.engine.position);
    return true;
  }

  /** Tells the page only when the step changes. */
  private report(position: Report) {
    const key = position ? `${position.slot}:${position.part}:${position.step}` : "";
    if (key === this.reported) return;
    this.reported = key;
    this.port.postMessage(position);
  }
}

registerProcessor("engine", EngineProcessor);
