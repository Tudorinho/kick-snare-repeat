import { memo, useCallback, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import type { StudioControls } from "../app/useStudio";
import { putHits } from "../beat/edit";
import { DRUMS, STEPS, type Drum, type Hits, type Instrument } from "../beat/types";
import { NAMES } from "./names";
import { SoundButton } from "./SoundPanel";

interface PadProps {
  drum: Drum;
  step: number;
  hits: Hits;
  isNow: boolean;
  isLit: boolean;
  isFocusable: boolean;
}

const Pad = memo(function Pad({ drum, step, hits, isNow, isLit, isFocusable }: PadProps) {
  return (
    <button
      type="button"
      className={`pad pad-${drum}`}
      data-drum={drum}
      data-step={step}
      data-now={isNow || undefined}
      data-lit={isLit || undefined}
      tabIndex={isFocusable ? 0 : -1}
      aria-pressed={hits > 0}
      aria-label={`${NAMES[drum]}, step ${step + 1}${hits > 1 ? `, ${hits} hits` : ""}`}
    >
      {hits > 1 && <span aria-hidden="true">{hits}</span>}
    </button>
  );
});

function padAt(target: EventTarget | null) {
  const { drum, step } = (target as HTMLElement | null)?.closest<HTMLElement>(".pad")?.dataset ?? {};
  return drum === undefined ? null : { drum: drum as Drum, step: Number(step) };
}

let strokes = 0;

interface Props extends StudioControls {
  onOpenSound: (instrument: Instrument) => void;
}

export function Pads({ studio, beat, part, tip, sound, dispatch, preview, stayOn, onOpenSound }: Props) {
  const [focus, setFocus] = useState<{ drum: Drum; step: number }>({ drum: "kick", step: 0 });
  /** What the mouse paints while its button is down. */
  const stroke = useRef<{ hits: Hits; group: string } | null>(null);
  /** The browser reports a click after every press of the mouse, which has already been handled. */
  const isHandled = useRef(false);
  const { brush } = studio;
  const drums = beat.parts[part];

  const put = useCallback(
    (drum: Drum, step: number, hits: Hits, group?: string) => {
      const change = {
        type: "change",
        edit: (now: typeof beat) => putHits(now, part, drum, step, hits),
        stayOn,
      } as const;
      dispatch(group === undefined ? change : { ...change, group });
      if (hits > 0 && !tip) preview(drum);
    },
    [dispatch, part, preview, stayOn, tip],
  );
  const flipped = (drum: Drum, step: number): Hits => (drums[drum][step] === brush ? 0 : brush);

  const onPointerDown = (event: PointerEvent) => {
    const pad = padAt(event.target);
    isHandled.current = false;
    // A finger may be about to scroll, so touch waits for the click.
    if (!pad || event.pointerType !== "mouse" || event.button !== 0) return;
    isHandled.current = true;
    stroke.current = { hits: flipped(pad.drum, pad.step), group: `stroke ${++strokes}` };
    put(pad.drum, pad.step, stroke.current.hits, stroke.current.group);
    window.addEventListener("pointerup", () => (stroke.current = null), { once: true });
  };
  const onPointerOver = (event: PointerEvent) => {
    const pad = padAt(event.target);
    if (pad && stroke.current && drums[pad.drum][pad.step] !== stroke.current.hits) {
      put(pad.drum, pad.step, stroke.current.hits, stroke.current.group);
    }
  };
  const onClick = (event: { target: EventTarget }) => {
    const pad = padAt(event.target);
    if (pad && !isHandled.current) put(pad.drum, pad.step, flipped(pad.drum, pad.step));
    isHandled.current = false;
  };

  const onKeyDown = (event: KeyboardEvent) => {
    isHandled.current = false;
    const pad = padAt(event.target);
    if (!pad) return;
    const row = DRUMS.indexOf(pad.drum);
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [row, pad.step - 1],
      ArrowRight: [row, pad.step + 1],
      ArrowUp: [row - 1, pad.step],
      ArrowDown: [row + 1, pad.step],
      Home: [row, 0],
      End: [row, STEPS - 1],
    };
    const move = moves[event.key];
    if (!move) return;
    event.preventDefault();
    const drum = DRUMS[Math.min(DRUMS.length - 1, Math.max(0, move[0]))]!;
    const step = Math.min(STEPS - 1, Math.max(0, move[1]));
    setFocus({ drum, step });
    event.currentTarget.querySelector<HTMLElement>(`[data-drum="${drum}"][data-step="${step}"]`)?.focus();
  };

  return (
    <section
      className="pads"
      aria-label="Drums"
      data-teaching={tip !== undefined || undefined}
      onPointerDown={onPointerDown}
      // A pad pressed with the mouse does not take the focus, so that Space still plays and stops.
      onMouseDown={(event) => padAt(event.target) && event.preventDefault()}
      onPointerOver={onPointerOver}
      onClick={onClick}
      onKeyDown={onKeyDown}
      onFocus={(event) => {
        const pad = padAt(event.target);
        if (pad) setFocus(pad);
      }}
    >
      {DRUMS.map((drum) => (
        <div key={drum} className="pads-row" role="group" aria-label={NAMES[drum]}>
          <div className="name" data-muted={beat.sounds[drum].muted || undefined}>
            <button
              type="button"
              className="name-play"
              aria-label={`Hear the ${NAMES[drum]}`}
              onClick={() => preview(drum)}
            >
              {NAMES[drum]}
            </button>
            <SoundButton instrument={drum} onOpen={onOpenSound} />
          </div>
          {drums[drum].map((hits, step) => (
            <Pad
              key={step}
              drum={drum}
              step={step}
              hits={hits}
              isNow={sound.position?.step === step}
              isLit={tip?.steps[drum]?.includes(step) ?? false}
              isFocusable={focus.drum === drum && focus.step === step}
            />
          ))}
        </div>
      ))}
    </section>
  );
}
