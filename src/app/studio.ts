import { toLink } from "../beat/bytes";
import { commit, redo, start, undo, type History } from "../beat/history";
import type { Beat, GenreId, Hits, Lane, PartId } from "../beat/types";
import { genreOf } from "../genres";

export type Brush = Exclude<Hits, 0>;

export interface Message {
  text: string;
  /** Offers Undo next to the text. */
  undo?: boolean;
}

/** Everything on the machine that a visitor can change. Sound comes from it, never the other way around. */
export interface Studio {
  history: History;
  part: PartId;
  /** Repeat the part, or play the whole order. */
  mode: "loop" | "order";
  brush: Brush;
  lane: Lane;
  /** The tip whose example is shown in place of the beat. */
  example: number | null;
  /** The visitor's own beat, while they look at a shared one without having changed it. */
  own: History | null;
  message: Message | null;
}

export type Action =
  | { type: "change"; edit: (beat: Beat) => Beat | "too-many-notes"; group?: string; stayOn?: PartId }
  | { type: "undo" | "redo" | "end-example" | "back-to-own" | "forget-message" }
  | { type: "genre"; id: GenreId }
  | { type: "part"; part: PartId }
  | { type: "mode"; mode: Studio["mode"] }
  | { type: "brush"; brush: Brush }
  | { type: "lane"; lane: Lane }
  | { type: "example"; tip: number }
  | { type: "shared"; beat: Beat }
  | { type: "say"; text: string };

export const open = (history: History): Studio => ({
  history,
  part: "A",
  mode: "order",
  brush: 1,
  lane: "bass",
  example: null,
  own: null,
  message: null,
});

/** The beat and the part to draw and to play. */
export function shown({ history, part, example }: Studio): { beat: Beat; part: PartId } {
  if (example === null) return { beat: history.present, part };
  const genre = genreOf(history.present.genre);
  return { beat: genre.example ?? genre.beat, part: "A" };
}

const say = (studio: Studio, text: string, offerUndo = false): Studio => ({
  ...studio,
  message: offerUndo ? { text, undo: true } : { text },
});

function keep(studio: Studio, beat: Beat, group?: string): Studio {
  const { own, history } = studio;
  if (toLink(beat) === toLink(history.present)) return studio;
  // An offer to undo is about the change before this one.
  const message = studio.message?.undo ? null : studio.message;
  // The first change to a shared beat makes it the visitor's. The shared beat is one undo away, and their own is two.
  const past = own ? commit(own, history.present) : history;
  return { ...studio, own: null, message, history: commit(past, beat, group) };
}

export function reduce(studio: Studio, action: Action): Studio {
  if (studio.example !== null && (action.type === "change" || action.type === "part" || action.type === "mode")) {
    return say(studio, "Go back to your beat to change it");
  }
  switch (action.type) {
    case "change": {
      const beat = action.edit(studio.history.present);
      if (beat === "too-many-notes") return say(studio, "Four notes at a time");
      const next = keep(studio, beat, action.group);
      if (!action.stayOn) return next;
      const staying: Studio = { ...next, part: action.stayOn, mode: "loop" };
      return studio.mode === "loop" ? staying : say(staying, `Repeating part ${action.stayOn} while you change it`);
    }
    case "undo": {
      const history = undo(studio.history);
      if (history === studio.history) return say(studio, "Nothing to undo");
      return { ...studio, history, example: null, message: null };
    }
    case "redo": {
      const history = redo(studio.history);
      if (history === studio.history) return say(studio, "Nothing to redo");
      return { ...studio, history, example: null, message: null };
    }
    case "genre": {
      const genre = genreOf(action.id);
      const next = keep({ ...studio, part: "A", example: null }, genre.beat);
      return next.history === studio.history ? next : say(next, `${genre.name} replaced your beat`, true);
    }
    case "part":
      return { ...studio, part: action.part, mode: "loop" };
    case "mode":
      return { ...studio, mode: action.mode };
    case "brush":
      return { ...studio, brush: action.brush };
    case "lane":
      return { ...studio, lane: action.lane };
    case "example":
      return { ...studio, example: action.tip, message: null };
    case "end-example":
      return { ...studio, example: null, message: null };
    case "shared": {
      if (toLink(action.beat) === toLink(studio.history.present)) return studio;
      const own = studio.own ?? studio.history;
      return { ...studio, own, history: start(action.beat), part: "A", mode: "order", example: null, message: null };
    }
    case "back-to-own":
      return studio.own ? { ...studio, history: studio.own, own: null, part: "A", example: null } : studio;
    case "say":
      return say(studio, action.text);
    case "forget-message":
      return { ...studio, message: null };
  }
}
