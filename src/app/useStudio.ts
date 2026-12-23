import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import type { Player, PlayerState } from "../audio/player";
import { encode } from "../beat/bytes";
import type { Instrument } from "../beat/types";
import { genreOf } from "../genres";
import { open, reduce, shown, type Studio } from "./studio";
import type { History } from "../beat/history";

export type StudioControls = ReturnType<typeof useStudio>;

/** Connects the state of the machine to the sound. */
export function useStudio(player: Player, first: () => History) {
  const [studio, dispatch] = useReducer(reduce, undefined, (): Studio => open(first()));
  const [sound, setSound] = useState<PlayerState>({ status: "loading", position: null });
  const isOn = sound.status === "starting" || sound.status === "playing";
  const { beat, part: chosen } = shown(studio);
  const { mode, example } = studio;
  // While the song plays, the pads show the part that is heard.
  const part = example === null && mode === "order" && sound.position ? sound.position.part : chosen;

  useEffect(() => player.subscribe(setSound), [player]);
  useEffect(() => player.load(encode(beat)), [player, beat]);

  const isPlaying = useRef(isOn);
  useEffect(() => {
    isPlaying.current = isOn;
  }, [isOn]);

  const tip = example === null ? undefined : genreOf(studio.history.present.genre).tips[example];
  useEffect(() => {
    player.solo(tip ? (Object.keys(tip.steps) as Instrument[]) : []);
  }, [player, tip]);

  const lastExample = useRef<number | null>(null);
  /** Whether the beat was playing when the example began, so that it can carry on afterwards. */
  const wasOn = useRef(false);
  useEffect(() => {
    const before = lastExample.current;
    lastExample.current = example;
    if (before === example) {
      if (example === null && isPlaying.current) void player.play(mode, chosen);
      return;
    }
    if (before === null) wasOn.current = isPlaying.current;
    player.stop();
    if (example !== null) void player.play("loop", "A");
    else if (wasOn.current) void player.play(mode, chosen);
  }, [player, mode, chosen, example]);

  const toggle = useCallback(() => {
    if (isPlaying.current) {
      wasOn.current = false;
      player.stop();
    } else void player.play(example === null ? mode : "loop", chosen);
  }, [player, mode, chosen, example]);

  /** Lets a sound be heard when nothing else plays. */
  const preview = useCallback(
    (instrument: Instrument, pitch?: number) => {
      if (!isPlaying.current) void player.preview(instrument, pitch);
    },
    [player],
  );

  return useMemo(
    () => ({ studio, dispatch, sound, isOn, beat, part, tip, toggle, preview }),
    [studio, sound, isOn, beat, part, tip, toggle, preview],
  );
}
