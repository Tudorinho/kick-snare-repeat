import { useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import type { StudioControls } from "../app/useStudio";
import { addNote, removeNote, resizeNote, setKey } from "../beat/edit";
import { keyNames, noteName } from "../beat/names";
import { pitchOf, SCALES } from "../beat/scale";
import { LANES, MAX_PITCH, STEPS, type Beat, type Instrument, type Lane, type Mode, type Note } from "../beat/types";
import { Menu } from "./Menu";
import { NAMES } from "./names";
import { SoundButton } from "./SoundPanel";

const MODES: Mode[] = ["minor", "major"];
/** The first note is two steps long, which is easier to see and to grab than one. */
const NEW_LENGTH = 2;
/** How close to its end a note can be grabbed, in pixels. */
const EDGE = 10;

let strokes = 0;

const startsAt = (step: number, pitch: number) => (note: Note) => note.step === step && note.pitch === pitch;
const steps = (count: number) => `${count} ${count === 1 ? "step" : "steps"}`;

export function NoteGrid(props: StudioControls & { onOpenSound: (instrument: Instrument) => void }) {
  const { studio, beat, part, tip, sound, dispatch, preview, stayOn, onOpenSound } = props;
  const [isChromatic, setChromatic] = useState(false);
  const [cursor, setCursor] = useState({ step: 0, row: 0 });
  /** The half of the bar that a phone shows. */
  const [half, setHalf] = useState(0);
  /** The note a finger has chosen. */
  const [selected, setSelected] = useState<{ step: number; pitch: number } | null>(null);
  const frame = useRef<HTMLDivElement>(null);
  /** Safari does not say what made a click, so the press before it is remembered. */
  const isTouch = useRef(false);
  const drag = useRef<{ step: number; pitch: number; group: string; last: number } | null>(null);

  // An example may be about the lane that is not in view.
  const lane = tip && !tip.steps[studio.lane] ? (LANES.find((id) => tip.steps[id]) ?? studio.lane) : studio.lane;
  const notes = beat.parts[part][lane];
  const { root, mode } = beat;

  const pitches = useMemo(() => {
    const count = isChromatic ? MAX_PITCH + 1 : SCALES[mode].length * 2 + 1;
    return Array.from({ length: count }, (_, row) => (isChromatic ? row : pitchOf(row, mode)));
  }, [isChromatic, mode]);
  const rows = pitches.length;
  /** A note outside the key is drawn on the line between two rows. */
  const rowOf = (pitch: number) => {
    const row = pitches.indexOf(pitch);
    return row >= 0 ? row : pitches.findLastIndex((other) => other < pitch) + 0.5;
  };

  useLayoutEffect(() => {
    // With all notes in view the grid scrolls, and the lowest ones matter most.
    if (frame.current) frame.current.scrollTop = frame.current.scrollHeight;
  }, [isChromatic]);

  const change = (edit: (now: Beat) => ReturnType<typeof addNote>, group?: string) =>
    dispatch({ type: "change", edit, stayOn, ...(group === undefined ? {} : { group }) });

  function add(step: number, pitch: number, group?: string): boolean {
    const edit = (now: Beat) => addNote(now, part, lane, { step, pitch, length: NEW_LENGTH });
    change(edit, group);
    const isAdded = tip === undefined && edit(beat) !== "too-many-notes";
    if (isAdded) preview(lane, pitch);
    return isAdded;
  }
  const remove = (note: Note) => {
    change((now) => {
      const index = now.parts[part][lane].findIndex(startsAt(note.step, note.pitch));
      return index < 0 ? now : removeNote(now, part, lane, index);
    });
    setSelected(null);
  };
  const resize = (step: number, pitch: number, length: number, group?: string) =>
    change((now) => {
      const index = now.parts[part][lane].findIndex(startsAt(step, pitch));
      return index < 0 ? now : resizeNote(now, part, lane, index, length);
    }, group);
  const noteAt = (step: number, pitch: number) =>
    notes.find((note) => note.pitch === pitch && note.step <= step && step < note.step + note.length);

  /** The cell under the pointer, and the note if there is one. */
  function find(event: { clientX: number; clientY: number; target: EventTarget }) {
    const box = grid.current!.getBoundingClientRect();
    const at = (value: number, count: number) => Math.min(count - 1, Math.max(0, Math.floor(value * count)));
    const step = at((event.clientX - box.left) / box.width, STEPS);
    const row = at((box.bottom - event.clientY) / box.height, rows);
    const element = (event.target as HTMLElement).closest<HTMLElement>(".note");
    const note = element ? notes[Number(element.dataset["index"])] : undefined;
    const isEdge = element !== null && element.getBoundingClientRect().right - event.clientX < EDGE;
    return { step, row, pitch: pitches[row]!, note, isEdge };
  }
  const grid = useRef<HTMLDivElement>(null);

  const onPointerDown = (event: PointerEvent) => {
    isTouch.current = event.pointerType === "touch";
    if (isTouch.current || event.button !== 0) return;
    const { step, row, pitch, note, isEdge } = find(event);
    setCursor({ step, row });
    setSelected(null);
    const group = `note ${++strokes}`;
    if (note && !isEdge) return remove(note);
    if (!note && !add(step, pitch, group)) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { step: note?.step ?? step, pitch: note?.pitch ?? pitch, group, last: step };
  };
  const onPointerMove = (event: PointerEvent) => {
    const { step, row } = find(event);
    if (event.pointerType !== "touch" && !drag.current) setCursor({ step, row });
    const { current } = drag;
    if (!current || step === current.last) return;
    current.last = step;
    resize(current.step, current.pitch, step - current.step + 1, current.group);
  };
  const onPointerUp = () => (drag.current = null);

  /** A tap adds a note or chooses one. Buttons above the grid then change it. */
  const onClick = (event: React.MouseEvent) => {
    if (!isTouch.current) return;
    const { step, pitch, note } = find(event);
    if (note) setSelected({ step: note.step, pitch: note.pitch });
    else if (add(step, pitch)) setSelected({ step, pitch });
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const pitch = pitches[Math.min(cursor.row, rows - 1)]!;
    const note = noteAt(cursor.step, pitch);
    const move = (step: number, row: number) => {
      const next = { step: Math.min(STEPS - 1, Math.max(0, step)), row: Math.min(rows - 1, Math.max(0, row)) };
      setCursor(next);
      setHalf(next.step < STEPS / 2 ? 0 : 1);
    };
    if (event.key === "Enter") {
      if (note) remove(note);
      else add(cursor.step, pitch);
    } else if ((event.key === "Delete" || event.key === "Backspace") && note) remove(note);
    else if (event.shiftKey && note && event.key === "ArrowRight") resize(note.step, note.pitch, note.length + 1);
    else if (event.shiftKey && note && event.key === "ArrowLeft") resize(note.step, note.pitch, note.length - 1);
    else if (event.key === "ArrowRight") move(cursor.step + 1, cursor.row);
    else if (event.key === "ArrowLeft") move(cursor.step - 1, cursor.row);
    else if (event.key === "ArrowUp") move(cursor.step, cursor.row + 1);
    else if (event.key === "ArrowDown") move(cursor.step, cursor.row - 1);
    else return;
    event.preventDefault();
  };

  const cursorPitch = pitches[Math.min(cursor.row, rows - 1)]!;
  const underCursor = noteAt(cursor.step, cursorPitch);
  const chosen = selected && notes.find(startsAt(selected.step, selected.pitch));
  const share = (count: number, of: number) => `${(count / of) * 100}%`;

  return (
    <section className="notes" aria-label="Bass and keys">
      <div className="notes-head">
        {LANES.map((id: Lane) => (
          <div key={id} className="row lane" data-muted={beat.sounds[id].muted || undefined}>
            <button
              type="button"
              className="cap"
              aria-pressed={lane === id}
              onClick={() => {
                dispatch({ type: "lane", lane: id });
                setSelected(null);
              }}
            >
              {NAMES[id]}
            </button>
            <SoundButton instrument={id} onOpen={onOpenSound} />
          </div>
        ))}
        <div className="row">
          <Menu
            label="Key"
            value={String(root)}
            options={keyNames(mode).map((name, index) => ({ id: String(index), name }))}
            className="menu-key"
            onChoose={(id) => dispatch({ type: "change", edit: (now) => setKey(now, Number(id), now.mode) })}
          />
          {MODES.map((id) => (
            <button
              key={id}
              type="button"
              className="cap"
              aria-pressed={mode === id}
              onClick={() => dispatch({ type: "change", edit: (now) => setKey(now, now.root, id) })}
            >
              {id === "minor" ? "Minor" : "Major"}
            </button>
          ))}
          <button type="button" className="cap" aria-pressed={isChromatic} onClick={() => setChromatic(!isChromatic)}>
            All notes
          </button>
        </div>
        <div className="row notes-half" role="group" aria-label="Half of the bar">
          {[0, 1].map((index) => (
            <button
              key={index}
              type="button"
              className="cap"
              aria-pressed={half === index}
              onClick={() => setHalf(index)}
            >
              {index === 0 ? "Steps 1–8" : "Steps 9–16"}
            </button>
          ))}
        </div>
        {chosen ? (
          <div className="row notes-chosen" role="group" aria-label={`Note ${noteName(root, mode, chosen.pitch)}`}>
            <button
              type="button"
              className="cap"
              onClick={() => resize(chosen.step, chosen.pitch, chosen.length - 1)}
              disabled={chosen.length === 1}
            >
              Shorter
            </button>
            <button type="button" className="cap" onClick={() => resize(chosen.step, chosen.pitch, chosen.length + 1)}>
              Longer
            </button>
            <button type="button" className="cap" onClick={() => remove(chosen)}>
              Remove
            </button>
          </div>
        ) : (
          <p className="notes-cursor" data-testid="cursor" aria-live="polite">
            Step {cursor.step + 1}, {noteName(root, mode, cursorPitch)},{" "}
            {underCursor ? steps(underCursor.length) : "empty"}
          </p>
        )}
      </div>
      <div ref={frame} className="roll-frame">
        <div
          ref={grid}
          className="roll"
          role="application"
          aria-label={`${NAMES[lane]} notes. Arrows move, Enter adds or removes, Shift and arrows change the length.`}
          tabIndex={0}
          data-rows={rows}
          data-half={half}
          data-teaching={tip !== undefined || undefined}
          style={{ "--rows": rows } as React.CSSProperties}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onClick={onClick}
          onKeyDown={onKeyDown}
        >
          {pitches.map((pitch, row) => {
            const kind = pitch % 12 === 0 ? "root" : SCALES[mode].includes(pitch % 12) ? undefined : "outside";
            return kind && <i key={pitch} data-kind={kind} className="roll-row" style={{ bottom: share(row, rows) }} />;
          })}
          {sound.position && <i className="roll-now" style={{ left: share(sound.position.step, STEPS) }} />}
          {notes.map((note, index) => (
            <span
              key={`${note.step}-${note.pitch}`}
              className="note"
              data-index={index}
              data-length={note.length}
              data-name={noteName(root, mode, note.pitch)}
              data-lit={tip?.steps[lane]?.includes(note.step) || undefined}
              data-selected={note === chosen || undefined}
              style={{
                left: share(note.step, STEPS),
                width: share(note.length, STEPS),
                bottom: share(rowOf(note.pitch), rows),
              }}
            />
          ))}
          <i
            className="roll-cursor"
            style={{ left: share(cursor.step, STEPS), bottom: share(Math.min(cursor.row, rows - 1), rows) }}
          />
        </div>
      </div>
    </section>
  );
}
