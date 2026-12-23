import { emptyBeat, emptyPart } from "../beat/edit";
import type { Genre } from "./genre";

export const blank: Genre = {
  id: "blank",
  name: "Blank",
  beat: emptyBeat(),
  example: {
    ...emptyBeat(),
    parts: { ...emptyBeat().parts, A: { ...emptyPart(), kick: emptyPart().kick.with(0, 1) } },
  },
  tips: [
    {
      title: "Begin with a kick",
      text: "Put one on the first step, press Play, and add the rest by ear.",
      steps: { kick: [0] },
    },
  ],
  sources: [],
  plastic: { shell: "#c9ccd6", shade: "#7d8296", board: "#b4b9c6", text: "#23263a" },
};
