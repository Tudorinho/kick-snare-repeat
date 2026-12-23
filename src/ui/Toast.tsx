import { useEffect } from "react";
import type { StudioControls } from "../app/useStudio";

const SECONDS = 6;

export function Toast({ studio: { message }, dispatch }: StudioControls) {
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => dispatch({ type: "forget-message" }), SECONDS * 1000);
    return () => clearTimeout(timer);
  }, [message, dispatch]);

  return (
    <div role="status" className="toast" data-empty={message === null || undefined}>
      {message?.text}
      {message?.undo && (
        <button type="button" onClick={() => dispatch({ type: "undo" })}>
          Undo
        </button>
      )}
    </div>
  );
}
