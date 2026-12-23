import type { Beat, GenreId, Instrument } from "../beat/types";

export interface Tip {
  title: string;
  text: string;
  /** What the tip is about. "Show me" lights these steps and plays only these instruments. */
  steps: Partial<Record<Instrument, number[]>>;
}

export interface Source {
  title: string;
  publisher: string;
  url: string;
}

/** The colours of the machine: its plastic, the edge of it, the board behind it, and the text on top. */
export interface Plastic {
  shell: string;
  shade: string;
  board: string;
  text: string;
}

export interface Genre {
  id: GenreId;
  name: string;
  beat: Beat;
  /** What "Show me" plays when it is not the beat itself. */
  example?: Beat;
  tips: Tip[];
  sources: Source[];
  plastic: Plastic;
}
