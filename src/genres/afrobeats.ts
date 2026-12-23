import type { Genre } from "./genre";
import { chord, sound, writePart, type Sheet } from "./write";

const main: Sheet = {
  kick: "1000 0010 1000 0010",
  snare: "0001 0000 0010 0000",
  hat: "1011 1011 1011 1011",
  perc: "1001 0010 0010 1000",
  bass: [
    [0, 0, 2],
    [3, 0, 2],
    [6, 2, 3],
    [10, 3, 2],
    [12, 4, 3],
  ],
  keys: [...chord(2, 2, 3, 4), ...chord(8, 5, 4, 4)],
};

const variation: Sheet = {
  ...main,
  kick: "1000 0010 1000 1010",
  hat: "1011 1011 1011 1012",
  bass: [
    [0, 5, 2],
    [3, 5, 2],
    [6, 4, 3],
    [10, 3, 2],
    [12, 1, 3],
  ],
  keys: [...chord(2, 3, 3, 4), ...chord(8, 4, 4, 4)],
};

const breakdown: Sheet = { perc: main.perc!, hat: "1000 1000 1000 1000", keys: main.keys! };

const ending: Sheet = {
  ...main,
  kick: "1000 0010 0000 0000",
  snare: "0001 0000 1010 1022",
  bass: [
    [0, 0, 2],
    [3, 0, 2],
    [6, 2, 8],
  ],
};

export const afrobeats: Genre = {
  id: "afrobeats",
  name: "Afrobeats",
  beat: {
    genre: "afrobeats",
    bpm: 106,
    swing: 12,
    root: 6,
    mode: "minor",
    order: ["A", "A", "B", "A", "C", "A", "B", "D"],
    parts: {
      A: writePart(main, "minor"),
      B: writePart(variation, "minor"),
      C: writePart(breakdown, "minor"),
      D: writePart(ending, "minor"),
    },
    sounds: {
      kick: sound(2, { volume: 13, length: 6 }),
      snare: sound(2, { volume: 12 }),
      hat: sound(2, { volume: 10 }),
      perc: sound(1, { volume: 12, tone: 10 }),
      bass: sound(1, { volume: 13, tone: 3 }),
      keys: sound(1, { volume: 11, tone: 4, length: 9 }),
    },
  },
  tips: [
    {
      title: "Lead with a clave",
      text: "Five uneven hits, three and then two, carry the groove across the bar.",
      steps: { perc: [0, 3, 6, 10, 12] },
    },
    {
      title: "Stack your rhythms",
      text: "Kick, shaker and perc each play a pattern of their own, all at once.",
      steps: { kick: [0, 6, 8, 14], hat: [0, 2, 3, 4, 6, 7, 8, 10, 11, 12, 14, 15], perc: [0, 3, 6, 10, 12] },
    },
    {
      title: "Colour the chords",
      text: "Try sevenths and ninths where a plain chord would do.",
      steps: { keys: [2, 8] },
    },
  ],
  sources: [
    {
      title: "Beatmaking Guide: The History of, and How to Make Afrobeats",
      publisher: "Soundtrap",
      url: "https://blog.soundtrap.com/how-to-make-afrobeats/",
    },
    { title: "Afrobeats", publisher: "Wikipedia", url: "https://en.wikipedia.org/wiki/Afrobeats" },
    {
      title: "Plugins for Afrobeats Production",
      publisher: "Output",
      url: "https://output.com/blog/best-vst-plugins-for-afrobeats",
    },
    {
      title: "Clave (rhythm)",
      publisher: "Wikipedia",
      url: "https://en.wikipedia.org/wiki/Clave_(rhythm)",
    },
  ],
  plastic: { shell: "#6fd08c", shade: "#1f7a42", board: "#5fbd7b", text: "#062a16" },
};
