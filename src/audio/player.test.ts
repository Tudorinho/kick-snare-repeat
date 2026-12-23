import { beforeEach, expect, test, vi } from "vitest";
import type { Message, Report } from "./messages";
import { createPlayer, type PlayerState, type SoundSystem } from "./player";

/** Stands in for the browser's audio, so that tests decide when each step finishes. */
class FakeSystem implements SoundSystem {
  supported = true;
  nodes: FakeNode[] = [];
  loads = 0;
  state: AudioContextState | "interrupted" = "suspended";
  onstatechange: (() => void) | null = null;
  private waiting: (() => void)[] = [];
  brokenLoads = 0;

  load = async () => {
    this.loads++;
    if (this.brokenLoads-- > 0) throw new Error("offline");
  };
  resume = () => new Promise<void>((resolve) => void this.waiting.push(resolve));
  allowResume() {
    this.state = "running";
    for (const resolve of this.waiting.splice(0)) resolve();
  }
  createNode = (receive: (report: Report) => void, onError: () => void) => {
    const node = new FakeNode(receive, onError);
    this.nodes.push(node);
    return node;
  };
}

class FakeNode {
  sent: Message[] = [];
  constructor(
    readonly receive: (report: Report) => void,
    readonly fail: () => void,
  ) {}
  post = (message: Message) => void this.sent.push(message);
  disconnect = () => {};
  get types() {
    return this.sent.map(({ type }) => type);
  }
}

const settle = () => vi.waitFor(() => Promise.resolve());
let system: FakeSystem;
let player: ReturnType<typeof createPlayer>;
let state: PlayerState;

beforeEach(() => {
  system = new FakeSystem();
  player = createPlayer(system);
  player.subscribe((next) => (state = next));
});

async function startPlaying() {
  await player.prepare();
  const playing = player.play("order", "A");
  await settle();
  system.allowResume();
  await playing;
}

test("is ready once everything is prepared, before any press", async () => {
  expect(state.status).toBe("loading");
  await player.prepare();
  expect(state.status).toBe("ready");
  expect(system.nodes).toHaveLength(1);
});

test("a beat given early reaches the engine before it plays", async () => {
  player.load(Uint8Array.of(1));
  player.load(Uint8Array.of(2));
  await startPlaying();
  expect(system.nodes[0]!.sent).toEqual([
    { type: "load", bytes: Uint8Array.of(2) },
    { type: "play", mode: "order", part: "A" },
  ]);
  expect(state.status).toBe("playing");
});

test("stopping before the sound is ready means it never starts", async () => {
  await player.prepare();
  const playing = player.play("order", "A");
  expect(state.status).toBe("starting");
  await settle();
  player.stop();
  system.allowResume();
  await playing;
  expect(state.status).toBe("ready");
  expect(system.nodes).toHaveLength(1);
  expect(system.nodes[0]!.types).not.toContain("play");
});

test("two presses before anything is loaded make one engine", async () => {
  const first = player.play("order", "A");
  player.stop();
  const second = player.play("loop", "B");
  await settle();
  system.allowResume();
  await Promise.all([first, second]);
  expect(system.loads).toBe(1);
  expect(system.nodes).toHaveLength(1);
  expect(system.nodes[0]!.sent.filter(({ type }) => type === "play")).toEqual([
    { type: "play", mode: "loop", part: "B" },
  ]);
});

test("reports the step that is playing, and none after stopping", async () => {
  await startPlaying();
  const position = { step: 3, slot: 1, part: "B" } as const;
  system.nodes[0]!.receive(position);
  expect(state.position).toEqual(position);
  player.stop();
  system.nodes[0]!.receive(position);
  expect(state).toEqual({ status: "ready", position: null });
});

test("a phone call stops the beat, and Play works again", async () => {
  await startPlaying();
  system.state = "interrupted";
  system.onstatechange!();
  expect(state).toEqual({ status: "ready", position: null });
  expect(system.nodes[0]!.types.at(-1)).toBe("stop");

  const playing = player.play("order", "A");
  await settle();
  system.allowResume();
  await playing;
  expect(state.status).toBe("playing");
});

test("after the engine breaks, Play makes a new one with the same beat", async () => {
  player.load(Uint8Array.of(7));
  await startPlaying();
  system.nodes[0]!.fail();
  expect(state).toEqual({ status: "failed", position: null });
  await player.play("order", "A");
  expect(system.nodes).toHaveLength(2);
  expect(system.nodes[1]!.sent[0]).toEqual({ type: "load", bytes: Uint8Array.of(7) });
  expect(state.status).toBe("playing");
});

test("a failed download is tried again on the next press", async () => {
  system.brokenLoads = 1;
  await player.prepare();
  expect(state.status).toBe("failed");
  const playing = player.play("order", "A");
  await settle();
  system.allowResume();
  await playing;
  expect(state.status).toBe("playing");
});

test("says when the browser cannot play", async () => {
  system.supported = false;
  await player.prepare();
  expect(state.status).toBe("unsupported");
  await player.play("order", "A");
  expect(state.status).toBe("unsupported");
});
