import { useState, type CSSProperties } from "react";
import type { StudioControls } from "../app/useStudio";
import type { Instrument } from "../beat/types";
import { genreOf } from "../genres";
import { About } from "./About";
import { Board } from "./Board";
import { Controls, PlayButton } from "./Controls";
import { NoteGrid } from "./NoteGrid";
import { Pads } from "./Pads";
import { Parts } from "./Parts";
import { GenreScreen, GuideScreen } from "./Screen";
import { SoundPanel } from "./SoundPanel";
import { Toast } from "./Toast";

/** The whole beat maker. In the code its pieces are in the order of a phone; wider screens move them around. */
export function Machine(controls: StudioControls) {
  const [openSound, setOpenSound] = useState<Instrument | null>(null);
  const [isAboutOpen, setAboutOpen] = useState(false);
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
        <Pads {...controls} onOpenSound={setOpenSound} />
        <NoteGrid {...controls} onOpenSound={setOpenSound} />
        <Parts {...controls} />
        <Controls {...controls} onOpenAbout={() => setAboutOpen(true)} />
        <GuideScreen {...controls} />
      </main>
      {openSound && <SoundPanel {...controls} instrument={openSound} onClose={() => setOpenSound(null)} />}
      {isAboutOpen && <About onClose={() => setAboutOpen(false)} />}
      <Toast {...controls} />
    </div>
  );
}
