import { toLink } from "./bytes";
import type { Beat } from "./types";

export interface History {
  past: Beat[];
  present: Beat;
  future: Beat[];
  /** The drag or slider that made the last change, while it may still be going on. */
  group?: string | undefined;
}

const LIMIT = 100;

export const start = (beat: Beat): History => ({ past: [], present: beat, future: [] });

/** Changes with the same group are one step, so a whole drag is undone at once. */
export function commit(history: History, beat: Beat, group?: string): History {
  if (toLink(beat) === toLink(history.present)) return history;
  if (group !== undefined && group === history.group) return { ...history, present: beat, future: [] };
  return { past: [...history.past, history.present].slice(-LIMIT), present: beat, future: [], group };
}

export function undo(history: History): History {
  const { past, present, future } = history;
  const before = past.at(-1);
  if (!before) return history;
  return { past: past.slice(0, -1), present: before, future: [present, ...future] };
}

export function redo(history: History): History {
  const { past, present, future } = history;
  const [after, ...rest] = future;
  if (!after) return history;
  return { past: [...past, present], present: after, future: rest };
}
