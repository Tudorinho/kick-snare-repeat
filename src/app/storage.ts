import { fromLink, toLink } from "../beat/bytes";
import type { History } from "../beat/history";
import type { Beat } from "../beat/types";

const KEY = "kick-snare-repeat:1";

/** Storage may be full, or blocked in a private window. The page works without it. */
export function saveHistory({ past, present, future }: History): void {
  try {
    const value = { past: past.map(toLink), present: toLink(present), future: future.map(toLink) };
    localStorage.setItem(KEY, JSON.stringify(value));
  } catch {
    // The beat is still on the page. It is just not remembered.
  }
}

function read(value: unknown): Beat | null {
  const decoded = typeof value === "string" ? fromLink(value) : null;
  return decoded?.ok ? decoded.beat : null;
}
const readAll = (values: unknown): Beat[] =>
  Array.isArray(values) ? values.map(read).filter((beat) => beat !== null) : [];

export function loadHistory(): History | null {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<Record<keyof History, unknown>> | null;
    const present = read(value?.present);
    return present && { past: readAll(value?.past), present, future: readAll(value?.future) };
  } catch {
    return null;
  }
}
