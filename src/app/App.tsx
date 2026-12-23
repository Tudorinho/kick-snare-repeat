import { useEffect, useLayoutEffect } from "react";
import { createBrowserSystem } from "../audio/browser";
import { createPlayer } from "../audio/player";
import { start } from "../beat/history";
import { firstGenre } from "../genres";
import { Machine } from "../ui/Machine";
import { clearAddress, readAddress, REFUSED } from "./address";
import { loadHistory, saveHistory } from "./storage";
import { open, reduce, type Studio } from "./studio";
import { useStudio } from "./useStudio";

const player = createPlayer(createBrowserSystem());
void player.prepare();

/** The beat of the last visit, or the first genre, or the beat in the link. */
function openPage(): Studio {
  const saved = loadHistory();
  const shared = readAddress();
  const own = open(saved ?? start(firstGenre.beat));
  // Without a word, a returning visitor wonders why the page does not start the way it did.
  if (!shared) return saved?.past.length ? reduce(own, { type: "say", text: "This is your beat from last time" }) : own;
  if (!shared.ok) return reduce(own, { type: "say", text: REFUSED[shared.reason] });
  // Somebody new has no beat of their own to go back to.
  return saved ? reduce(own, { type: "shared", beat: shared.beat }) : open(start(shared.beat));
}

export function App() {
  const controls = useStudio(player, openPage);
  const { studio, dispatch, toggle } = controls;

  useEffect(() => {
    if (studio.own) return;
    saveHistory(studio.history);
    // A link from a newer version is kept, because a reload may bring the version that can read it.
    const address = readAddress();
    if (address?.ok || address?.reason === "damaged") clearAddress();
  }, [studio.own, studio.history]);

  useEffect(() => {
    const onHashChange = () => {
      const shared = readAddress();
      if (shared?.ok) dispatch({ type: "shared", beat: shared.beat });
      else if (shared) dispatch({ type: "say", text: REFUSED[shared.reason] });
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, [dispatch]);

  // Listens before the page is drawn, so that a quick press of Space is not lost on a slow computer.
  useLayoutEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const isTaken = (event.target as HTMLElement).closest("button, input, dialog");
      if (event.code !== "Space" || event.repeat || isTaken) return;
      event.preventDefault();
      toggle();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [toggle]);

  return <Machine {...controls} />;
}
