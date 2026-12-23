import type { Brush } from "../app/studio";
import type { StudioControls } from "../app/useStudio";
import { setSwing, setTempo } from "../beat/edit";
import { BPM, SWING } from "../beat/types";
import { Fader } from "./Fader";
import { Icon } from "./icons";
import { Share } from "./Share";

const BRUSHES: Brush[] = [1, 2, 3, 4];

export function PlayButton({ isOn, sound, toggle }: StudioControls) {
  return (
    <button type="button" className="play" disabled={sound.status === "unsupported"} onClick={toggle}>
      <Icon name={isOn ? "stop" : "play"} />
      {isOn ? "Stop" : "Play"}
    </button>
  );
}

export function Controls({ onOpenAbout, ...controls }: StudioControls & { onOpenAbout: () => void }) {
  const { studio, beat, dispatch } = controls;
  return (
    <section className="controls" aria-label="Controls">
      <Fader
        label="Tempo"
        value={beat.bpm}
        min={BPM.min}
        max={BPM.max}
        show={`${beat.bpm} BPM`}
        onChange={(bpm, group) => dispatch({ type: "change", edit: (now) => setTempo(now, bpm), group })}
      />
      <Fader
        label="Swing"
        value={beat.swing}
        min={SWING.min}
        max={SWING.max}
        show={`${beat.swing}%`}
        onChange={(swing, group) => dispatch({ type: "change", edit: (now) => setSwing(now, swing), group })}
      />
      <div className="row" role="group" aria-label="Hits per step">
        <span className="row-label" aria-hidden="true">
          Hits per step
        </span>
        {BRUSHES.map((hits) => (
          <button
            key={hits}
            type="button"
            className="cap"
            aria-label={`${hits} ${hits === 1 ? "hit" : "hits"} per step`}
            aria-pressed={studio.brush === hits}
            onClick={() => dispatch({ type: "brush", brush: hits })}
          >
            {hits}
          </button>
        ))}
      </div>
      <div className="row">
        <button type="button" className="cap" onClick={() => dispatch({ type: "undo" })}>
          Undo
        </button>
        <button type="button" className="cap" onClick={() => dispatch({ type: "redo" })}>
          Redo
        </button>
        <Share {...controls} />
        <button
          type="button"
          className="cap"
          onClick={(event) => {
            event.currentTarget.focus(); // for Safari, so that the focus can come back here
            onOpenAbout();
          }}
        >
          About
        </button>
      </div>
    </section>
  );
}
