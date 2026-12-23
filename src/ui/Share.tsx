import { useState } from "react";
import { addressOf } from "../app/address";
import type { StudioControls } from "../app/useStudio";
import { exportWav } from "../audio/exporter";
import { encode } from "../beat/bytes";
import { isEmpty } from "../beat/edit";
import { Dialog } from "./Dialog";

function download(file: Blob, name: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = name;
  link.click();
  // The browser needs the address until the download has started.
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}

export function Share({ studio, dispatch }: StudioControls) {
  const [isSaving, setSaving] = useState(false);
  const [address, setAddress] = useState<string | null>(null);
  const beat = studio.history.present;
  const say = (text: string) => dispatch({ type: "say", text });

  const copyLink = async () => {
    const link = addressOf(beat);
    try {
      await navigator.clipboard.writeText(link);
      say("Link copied. Whoever opens it gets this beat.");
    } catch {
      setAddress(link);
    }
  };
  const saveWav = async () => {
    if (beat.order.every((part) => isEmpty(beat.parts[part]))) return say("Add something first");
    setSaving(true);
    try {
      download(await exportWav(encode(beat)), `kick-snare-repeat-${beat.genre}.wav`);
      say("WAV saved");
    } catch {
      say("The WAV could not be made. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <button type="button" className="cap" onClick={() => void copyLink()}>
        Copy link
      </button>
      <button type="button" className="cap" disabled={isSaving} onClick={() => void saveWav()}>
        Save WAV
      </button>
      {address && (
        <Dialog title="Copy link" onClose={() => setAddress(null)}>
          <p>Your browser did not allow copying. Copy the address yourself:</p>
          <input
            className="address"
            aria-label="Address of this beat"
            value={address}
            readOnly
            data-first
            onFocus={(event) => event.target.select()}
          />
        </Dialog>
      )}
    </>
  );
}
