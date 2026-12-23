import { useId, useRef, type CSSProperties } from "react";

interface Props {
  label: string;
  value: number;
  min: number;
  max: number;
  show: string;
  /** `group` is the same for one whole drag, so that it can be undone at once. */
  onChange: (value: number, group: string) => void;
}

let drags = 0;

function useDrag() {
  const drag = useRef("");
  return {
    begin: () => void (drag.current = `drag ${++drags}`),
    group: () => (drag.current ||= `drag ${++drags}`),
  };
}

export function Fader({ label, value, min, max, show, onChange }: Props) {
  const id = useId();
  const { begin, group } = useDrag();
  return (
    <div className="fader">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        value={value}
        aria-valuetext={show}
        onPointerDown={begin}
        onFocus={begin}
        onChange={(event) => onChange(Number(event.target.value), group())}
      />
      <span aria-hidden="true">{show}</span>
    </div>
  );
}

/** A knob that turns. Underneath it is a slider, so dragging sideways and the arrow keys work. */
export function Knob({ label, value, onChange }: Pick<Props, "label" | "value" | "onChange">) {
  const id = useId();
  const { begin, group } = useDrag();
  return (
    <div className="knob">
      <div className="knob-dial" style={{ "--turn": `${-135 + value * 18}deg` } as CSSProperties}>
        <input
          id={id}
          type="range"
          min={0}
          max={15}
          value={value}
          onPointerDown={begin}
          onFocus={begin}
          onChange={(event) => onChange(Number(event.target.value), group())}
        />
      </div>
      <label htmlFor={id}>{label}</label>
    </div>
  );
}
