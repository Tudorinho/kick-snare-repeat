import type { Instrument, PartId } from "../beat/types";
import type { PlayMode, Position } from "./engine";
import type { Message, Report } from "./messages";

export type PlayerStatus = "loading" | "ready" | "starting" | "playing" | "unsupported" | "failed";
export interface PlayerState {
  status: PlayerStatus;
  position: Position | null;
}

export interface SoundNode {
  post(message: Message): void;
  disconnect(): void;
}

/** The parts of the browser the player needs. Tests use their own. */
export interface SoundSystem {
  readonly supported: boolean;
  readonly state: AudioContextState | "interrupted";
  onstatechange: (() => void) | null;
  /** Downloads the engine and gets the audio thread ready, without making a sound. */
  load(): Promise<void>;
  /** Browsers allow this only after the visitor has pressed something. */
  resume(): Promise<void>;
  createNode(receive: (report: Report) => void, onError: () => void): SoundNode;
}

export type Player = ReturnType<typeof createPlayer>;

export function createPlayer(system: SoundSystem) {
  let state: PlayerState = { status: "loading", position: null };
  let node: SoundNode | null = null;
  let loading: Promise<void> | null = null;
  let bytes: Uint8Array | null = null;
  let solo: readonly Instrument[] = [];
  /** Counts presses of Play and Stop, so that a slow start can tell it is no longer wanted. */
  let press = 0;
  const listeners = new Set<(state: PlayerState) => void>();

  function update(status: PlayerStatus, position: Position | null = null) {
    state = { status, position };
    for (const listener of listeners) listener(state);
  }

  function fail() {
    press++;
    node?.disconnect();
    node = null;
    update("failed");
  }

  function createNode() {
    node = system.createNode((position) => {
      if (state.status === "playing") update("playing", position);
    }, fail);
    if (bytes) node.post({ type: "load", bytes });
    if (solo.length > 0) node.post({ type: "solo", instruments: solo });
  }

  async function getReady() {
    loading ??= system.load();
    try {
      await loading;
    } catch (error) {
      loading = null;
      throw error;
    }
    if (!node) createNode();
  }

  /** Gets everything ready and the sound allowed. Returns false if it could not. */
  async function wake(): Promise<boolean> {
    try {
      await getReady();
      if (system.state !== "running") await system.resume();
      return true;
    } catch {
      fail();
      return false;
    }
  }

  function stop() {
    press++;
    node?.post({ type: "stop" });
    if (state.status === "starting" || state.status === "playing") update("ready");
  }

  system.onstatechange = () => {
    if (state.status === "playing" && system.state !== "running") stop();
  };

  return {
    /** Call when the page opens, so that the first press only has to let the sound out. */
    async prepare() {
      if (!system.supported) return update("unsupported");
      try {
        await getReady();
        if (state.status === "loading") update("ready");
      } catch {
        if (state.status === "loading") update("failed");
      }
    },

    load(next: Uint8Array) {
      bytes = next;
      node?.post({ type: "load", bytes });
    },

    /** While something plays, this switches to the new mode at the next bar. */
    async play(mode: PlayMode, part: PartId) {
      if (!system.supported) return;
      if (state.status === "playing") return node?.post({ type: "play", mode, part });
      const mine = ++press;
      update("starting");
      if (!(await wake()) || mine !== press) return;
      node!.post({ type: "play", mode, part });
      update("playing");
    },

    stop,

    /** Leaves only these instruments; an empty list means all of them. */
    solo(instruments: readonly Instrument[]) {
      solo = instruments;
      node?.post({ type: "solo", instruments });
    },

    async preview(instrument: Instrument, pitch = 0) {
      if (system.supported && (await wake())) node?.post({ type: "preview", instrument, pitch });
    },

    subscribe(listener: (state: PlayerState) => void) {
      listeners.add(listener);
      listener(state);
      return () => void listeners.delete(listener);
    },
  };
}
