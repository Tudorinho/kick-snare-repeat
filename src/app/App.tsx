import { useEffect, useState } from "react";
import { createBrowserSystem } from "../audio/browser";
import { createPlayer, type PlayerState } from "../audio/player";
import { encode } from "../beat/bytes";
import { genreOf } from "../genres";

const player = createPlayer(createBrowserSystem());
player.load(encode(genreOf("trap").beat));
void player.prepare();

export function App() {
  const [{ status, position }, setState] = useState<PlayerState>({ status: "loading", position: null });
  useEffect(() => player.subscribe(setState), []);
  const isOn = status === "starting" || status === "playing";

  return (
    <main className="grid min-h-screen place-content-center gap-6 bg-orange-500 text-center text-stone-900">
      <h1 className="text-3xl font-bold">Kick Snare Repeat</h1>
      <button
        className="rounded-full bg-yellow-300 px-10 py-4 text-2xl font-bold"
        onClick={() => (isOn ? player.stop() : void player.play("order", "A"))}
      >
        {isOn ? "Stop" : "Play"}
      </button>
      <button className="underline" onClick={() => void player.preview("kick")}>
        Kick
      </button>
      <p data-status={status}>{position ? `Part ${position.part}, step ${position.step + 1}` : status}</p>
    </main>
  );
}
