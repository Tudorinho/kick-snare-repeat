import type { CSSProperties } from "react";
import type { StudioControls } from "../app/useStudio";
import { genreOf } from "../genres";
import { Board } from "./Board";
import { Controls, PlayButton } from "./Controls";
import { Pads } from "./Pads";
import { Parts } from "./Parts";
import { GenreScreen, GuideScreen } from "./Screen";
import { Toast } from "./Toast";

/** The whole beat maker. In the code its pieces are in the order of a phone; wider screens move them around. */
export function Machine(controls: StudioControls) {
  const { shell, shade, board, text } = genreOf(controls.studio.history.present.genre).plastic;
  const plastic = { "--shell": shell, "--shade": shade, "--board": board, "--text": text } as CSSProperties;

  return (
    <div className="table" style={plastic}>
      <main className="machine">
        <Board />
        <div className="bezel" aria-hidden="true" />
        <header className="head">
          <h1>Kick Snare Repeat</h1>
          <PlayButton {...controls} />
        </header>
        <GenreScreen {...controls} />
        <Pads {...controls} />
        <Parts {...controls} />
        <Controls {...controls} />
        <GuideScreen {...controls} />
      </main>
      <Toast {...controls} />
    </div>
  );
}
