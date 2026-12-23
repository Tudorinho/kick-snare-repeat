import type { Instrument, PartId } from "../beat/types";
import type { PlayMode, Position } from "./engine";

/** What the page tells the audio thread. */
export type Message =
  | { type: "load"; bytes: Uint8Array }
  | { type: "play"; mode: PlayMode; part: PartId }
  | { type: "stop" }
  | { type: "solo"; instruments: readonly Instrument[] }
  | { type: "preview"; instrument: Instrument; pitch: number };

/** What the audio thread answers: the step that is playing. */
export type Report = Position | null;
