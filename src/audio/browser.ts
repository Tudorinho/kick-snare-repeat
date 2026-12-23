import wasmUrl from "./engine.wasm?url";
import type { SoundSystem } from "./player";
import workletUrl from "./worklet.ts?worker&url";

/** The real sound system: an AudioContext with the Rust engine in its audio thread. */
export function createBrowserSystem(): SoundSystem {
  const supported = typeof AudioWorkletNode === "function" && typeof WebAssembly === "object";
  const context = supported ? new AudioContext({ latencyHint: "interactive" }) : null;
  let wasm: ArrayBuffer;

  const system: SoundSystem = {
    supported,
    get state() {
      return context?.state ?? "closed";
    },
    onstatechange: null,

    async load() {
      const download = async () => {
        const response = await fetch(wasmUrl);
        if (!response.ok) throw new Error(`The engine could not be downloaded (${response.status}).`);
        return response.arrayBuffer();
      };
      [wasm] = await Promise.all([download(), context!.audioWorklet.addModule(workletUrl)]);
    },

    resume: () => context!.resume(),

    createNode(receive, onError) {
      const node = new AudioWorkletNode(context!, "engine", {
        numberOfInputs: 0,
        outputChannelCount: [2],
        processorOptions: { wasm },
      });
      node.port.onmessage = ({ data }) => receive(data);
      node.onprocessorerror = onError;
      node.connect(context!.destination);
      return { post: (message) => node.port.postMessage(message), disconnect: () => node.disconnect() };
    },
  };
  context?.addEventListener("statechange", () => system.onstatechange?.());
  return system;
}
