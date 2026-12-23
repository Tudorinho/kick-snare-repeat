import { useEffect } from "react";
import { createBrowserSystem } from "../audio/browser";
import { createPlayer } from "../audio/player";
import { start } from "../beat/history";
import { genreOf } from "../genres";
import { Machine } from "../ui/Machine";
import { useStudio } from "./useStudio";

const player = createPlayer(createBrowserSystem());
void player.prepare();

export function App() {
  const controls = useStudio(player, () => start(genreOf("trap").beat));
  const { toggle } = controls;

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const isTaken = (event.target as HTMLElement).closest("button, input, [role=application], dialog");
      if (event.code !== "Space" || event.repeat || isTaken) return;
      event.preventDefault();
      toggle();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [toggle]);

  return <Machine {...controls} />;
}
