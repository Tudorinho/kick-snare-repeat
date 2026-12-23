import { useState } from "react";
import type { StudioControls } from "../app/useStudio";
import { clearPart, copyPart, setOrder } from "../beat/edit";
import { MAX_ORDER, PARTS, type PartId } from "../beat/types";

const after = (part: PartId): PartId => PARTS[(PARTS.indexOf(part) + 1) % PARTS.length]!;

export function Parts({ studio, beat, part, sound, stayOn, dispatch }: StudioControls) {
  const [copied, setCopied] = useState<PartId | null>(null);
  const inOrder = studio.mode === "order" && studio.example === null;
  const { order } = beat;
  const reorder = (next: PartId[]) => dispatch({ type: "change", edit: (now) => setOrder(now, next) });
  const paste = (from: PartId) => {
    dispatch({ type: "change", edit: (now) => copyPart(now, from, part) });
    setCopied(null);
  };

  return (
    <section className="parts" aria-label="Parts">
      <div className="row" role="group" aria-label="Part">
        <span className="row-label" aria-hidden="true">
          Part
        </span>
        {PARTS.map((id) => (
          <button
            key={id}
            type="button"
            className="cap"
            aria-label={`Part ${id}`}
            aria-pressed={part === id}
            onClick={() => dispatch({ type: "part", part: id })}
          >
            {id}
          </button>
        ))}
        {copied && copied !== part ? (
          <button type="button" className="cap" aria-label={`Paste into part ${part}`} onClick={() => paste(copied)}>
            Paste {copied}
          </button>
        ) : (
          <button
            type="button"
            className="cap"
            aria-label={`Copy part ${part}`}
            onClick={() => {
              setCopied(part);
              // Paste goes to the part in view, so the parts must stop moving.
              if (stayOn) dispatch({ type: "part", part });
              dispatch({ type: "say", text: `Part ${part} copied. Choose another part to paste it into.` });
            }}
          >
            Copy
          </button>
        )}
        <button
          type="button"
          className="cap"
          aria-label={`Clear part ${part}`}
          onClick={() => dispatch({ type: "change", edit: (now) => clearPart(now, part), stayOn })}
        >
          Clear
        </button>
      </div>
      <div className="row row-order" role="group" aria-label="Order">
        <button
          type="button"
          className="cap"
          aria-pressed={inOrder}
          onClick={() => dispatch({ type: "mode", mode: inOrder ? "loop" : "order" })}
        >
          Play in order
        </button>
        {order.map((id, slot) => (
          <button
            key={slot}
            type="button"
            className="cap cap-slot"
            aria-label={`Slot ${slot + 1}, part ${id}`}
            aria-current={inOrder && sound.position?.slot === slot ? "step" : undefined}
            onClick={() => reorder(order.with(slot, after(id)))}
          >
            {id}
          </button>
        ))}
        <button
          type="button"
          className="cap"
          aria-label="Remove the last slot"
          disabled={order.length === 1}
          onClick={() => reorder(order.slice(0, -1))}
        >
          −
        </button>
        <button
          type="button"
          className="cap"
          aria-label="Add a slot"
          disabled={order.length === MAX_ORDER}
          onClick={() => reorder([...order, order.at(-1)!])}
        >
          +
        </button>
      </div>
    </section>
  );
}
