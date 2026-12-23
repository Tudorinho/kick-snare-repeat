import { useEffect, useId, useRef } from "react";
import type { StudioControls } from "../app/useStudio";
import { setSound } from "../beat/edit";
import { MAX_KNOB, MODELS, type Instrument, type Sound } from "../beat/types";
import { Dialog } from "./Dialog";
import { Fader, Knob } from "./Fader";
import { Icon } from "./icons";
import { NAMES } from "./names";

const KNOBS = ["tone", "length", "colour"] as const;
const KNOB_NAMES = { tone: "Tone", length: "Length", colour: "Colour" };

export function SoundButton({
  instrument,
  onOpen,
}: {
  instrument: Instrument;
  onOpen: (instrument: Instrument) => void;
}) {
  return (
    <button
      type="button"
      className="sound-button"
      aria-label={`Change the sound of the ${NAMES[instrument]}`}
      aria-haspopup="dialog"
      onClick={(event) => {
        // Safari does not focus a pressed button, and the panel returns to whatever had the focus.
        event.currentTarget.focus();
        onOpen(instrument);
      }}
    >
      <Icon name="sliders" />
    </button>
  );
}

interface Props extends StudioControls {
  instrument: Instrument;
  onClose: () => void;
}

export function SoundPanel({ instrument, beat, dispatch, preview, onClose }: Props) {
  const id = useId();
  const sound = beat.sounds[instrument];
  const change = (next: Partial<Sound>, group?: string) => {
    const edit = (now: typeof beat) => setSound(now, instrument, next);
    dispatch(group === undefined ? { type: "change", edit } : { type: "change", edit, group });
  };

  // Lets every change be heard, once the engine has it and the knob has come to rest.
  const heard = useRef(sound);
  useEffect(() => {
    if (heard.current === sound) return;
    heard.current = sound;
    const timer = setTimeout(() => preview(instrument, instrument === "keys" ? 7 : 0), 90);
    return () => clearTimeout(timer);
  }, [sound, instrument, preview]);

  return (
    <Dialog title={NAMES[instrument]} onClose={onClose}>
      <fieldset className="row">
        <legend className="sr-only">Sound</legend>
        {MODELS[instrument].map((name, model) => (
          <label key={name} className="cap cap-radio">
            <input
              type="radio"
              name={id}
              className="sr-only"
              checked={sound.model === model}
              onChange={() => change({ model })}
            />
            {name}
          </label>
        ))}
      </fieldset>
      <div className="knobs">
        {KNOBS.map((knob) => (
          <Knob
            key={knob}
            label={KNOB_NAMES[knob]}
            value={sound[knob]}
            onChange={(value, group) => change({ [knob]: value }, `${knob} ${group}`)}
          />
        ))}
      </div>
      <div className="volume">
        <Fader
          label="Volume"
          value={sound.volume}
          min={0}
          max={MAX_KNOB}
          show={`${Math.round((sound.volume / MAX_KNOB) * 100)}%`}
          onChange={(volume, group) => change({ volume }, group)}
        />
        <button
          type="button"
          className="cap"
          aria-pressed={sound.muted}
          onClick={() => change({ muted: !sound.muted })}
        >
          Mute
        </button>
      </div>
    </Dialog>
  );
}
