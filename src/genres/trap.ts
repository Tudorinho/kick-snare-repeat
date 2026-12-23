import type { Genre } from "./genre";
import { sound, writePart, type Sheet } from "./write";

const main: Sheet = {
  kick: "1000 0010 0010 0000",
  snare: "0000 0000 1000 0000",
  hat: "1010 1030 1010 2040",
  perc: "0000 0000 0000 0010",
  bass: [
    [0, 0, 5],
    [6, 0, 3],
    [10, 2, 6],
  ],
  keys: [
    [0, 4, 3],
    [3, 7, 3],
    [6, 6, 2],
    [8, 4, 4],
    [12, 2, 4],
  ],
};

const variation: Sheet = {
  ...main,
  kick: "1000 0010 0001 0010",
  hat: "1110 1010 1030 1140",
  bass: [
    [0, 5, 5],
    [6, 5, 4],
    [11, 4, 3],
    [14, 2, 2],
  ],
  keys: [
    [0, 5, 3],
    [3, 9, 3],
    [6, 7, 2],
    [8, 6, 4],
    [12, 4, 4],
  ],
};

const breakdown: Sheet = { hat: "1000 1000 1000 1000", bass: [[0, 0, 16]], keys: main.keys! };

const ending: Sheet = {
  ...main,
  kick: "1000 0000 0000 0000",
  snare: "0000 0000 1000 1234",
  hat: "1010 1010 1000 0000",
  bass: [[0, 0, 12]],
};

export const trap: Genre = {
  id: "trap",
  name: "Trap",
  beat: {
    genre: "trap",
    bpm: 140,
    swing: 0,
    root: 5,
    mode: "minor",
    order: ["A", "A", "B", "A", "C", "A", "B", "D"],
    parts: {
      A: writePart(main, "minor"),
      B: writePart(variation, "minor"),
      C: writePart(breakdown, "minor"),
      D: writePart(ending, "minor"),
    },
    sounds: {
      kick: sound(1),
      snare: sound(1, { volume: 13 }),
      hat: sound(0, { volume: 10, length: 5 }),
      perc: sound(2, { volume: 10 }),
      bass: sound(0, { volume: 13, length: 10, colour: 8 }),
      keys: sound(2, { volume: 11, length: 6 }),
    },
  },
  tips: [
    {
      title: "The snare lands once",
      text: "One snare on the third beat makes 140 BPM feel half as fast.",
      steps: { snare: [8] },
    },
    {
      title: "Hats do the talking",
      text: "Keep a steady pulse, then let one step hit three or four times.",
      steps: { hat: [0, 2, 4, 6, 8, 10, 12, 14] },
    },
    {
      title: "The 808 is the bass line",
      text: "Hold the notes long and build them around the kick.",
      steps: { kick: [0, 6, 10], bass: [0, 6, 10] },
    },
  ],
  sources: [
    {
      title: "How to make a trap beat",
      publisher: "Native Instruments",
      url: "https://www.native-instruments.com/blogs/blog/how-to-make-a-trap-beat",
    },
    {
      title: "How To Make Trap Music: 7 Steps To Hard-Hitting Beats",
      publisher: "EDMProd",
      url: "https://www.edmprod.com/how-to-make-trap-music/",
    },
    {
      title: "How to Write a Bassline for Different Genres",
      publisher: "Splice",
      url: "https://splice.com/blog/how-to-make-basslines/",
    },
  ],
  plastic: { shell: "#f58220", shade: "#a8400a", board: "#d98427", text: "#3b1206" },
};
