import { fromLink, toLink, type Decoded } from "../beat/bytes";
import type { Beat } from "../beat/types";

/** The beat after the # of the address, or null when there is none. */
export function readAddress(): Decoded | null {
  const text = location.hash.slice(1);
  return text === "" ? null : fromLink(text);
}

/** Removes the shared beat from the address, so that a reload shows the visitor's own. */
export function clearAddress(): void {
  if (location.hash !== "") history.replaceState(null, "", location.pathname + location.search);
}

export const addressOf = (beat: Beat) => `${location.origin}${location.pathname}#${toLink(beat)}`;

export const REFUSED = {
  damaged: "This link is incomplete",
  newer: "This link was made with a newer version. Reload the page.",
};
