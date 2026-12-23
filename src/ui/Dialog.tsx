import { useEffect, useId, useRef, type ReactNode } from "react";
import { Icon } from "./icons";

interface Props {
  title: string;
  className?: string;
  onClose: () => void;
  children: ReactNode;
}

/** Escape, the close button and a press outside all close it. */
export function Dialog({ title, className = "", onClose, children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  /** Whether the press began outside. A slider dragged out of the panel ends there too. */
  const isOutside = useRef(false);
  const id = useId();
  useEffect(() => {
    dialog.current?.showModal();
    // The browser picks the first button, which is Close, unless something asks for the focus.
    dialog.current?.querySelector<HTMLElement>("[data-first]")?.focus();
  }, []);

  return (
    <dialog
      ref={dialog}
      className={`panel ${className}`}
      aria-labelledby={id}
      onClose={onClose}
      onPointerDown={(event) => (isOutside.current = event.target === event.currentTarget)}
      onClick={(event) => isOutside.current && event.target === event.currentTarget && dialog.current?.close()}
    >
      <div className="panel-inside">
        <div className="panel-head">
          <h2 id={id}>{title}</h2>
          <button type="button" className="cap" aria-label="Close" onClick={() => dialog.current?.close()}>
            <Icon name="close" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
