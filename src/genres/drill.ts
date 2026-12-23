import type { Genre } from "./genre";
import { sound, writePart, type Sheet } from "./write";

const main: Sheet = {
  kick: "1000 0000 0000 0010",
  snare: "0000 0000 1000 0000",
  hat: "1001 0010 1001 0020",
  perc: "0000 0010 0000 0100",
  bass: [
    [0, 0, 8],
    [6, 3, 4],
    [10, 2, 5],
    [14, 5, 2],
  ],
  keys: [
    [0, 7, 3],
    [3, 9, 3],
    [6, 8, 2],
    [8, 7, 3],
    [11, 4, 5],
  ],
};

const variation: Sheet = {
  ...main,
  kick: "1001 0010 0000 0010",
  snare: "0000 0000 0000 1000",
  hat: "1001 0010 1003 0010",
  bass: [
    [0, 5, 4],
    [3, 4, 4],
    [6, 2, 8],
    [14, 1, 2],
  ],
  keys: [
    [0, 7, 3],
    [3, 9, 3],
    [6, 10, 2],
    [8, 9, 3],
    [11, 8, 5],
  ],
};

const breakdown: Sheet = { hat: "1001 0010 1001 0010", bass: [[0, 0, 16]], keys: main.keys! };

const ending: Sheet = {
  ...main,
  kick: "1001 0010 0000 0000",
  snare: "0000 0000 0000 1023",
  bass: [
    [0, 0, 7],
    [6, 7, 8],
  ],
};

export const drill: Genre = {
  id: "drill",
  name: "Drill",
  beat: {
    genre: "drill",
    bpm: 142,
    swing: 0,
    root: 0,
    mode: "minor",
    order: ["A", "B", "A", "B", "C", "B", "A", "D"],
    parts: {
      A: writePart(main, "minor"),
      B: writePart(variation, "minor"),
      C: writePart(breakdown, "minor"),
      D: writePart(ending, "minor"),
    },
    sounds: {
      kick: sound(1, { length: 5 }),
      snare: sound(0, { volume: 12, tone: 10, length: 4 }),
      hat: sound(0, { volume: 10, length: 4, tone: 9 }),
      perc: sound(0, { volume: 8, tone: 10 }),
      bass: sound(0, { volume: 13, length: 11, colour: 10 }),
      keys: sound(1, { volume: 11, length: 9, tone: 5 }),
    },
  },
  tips: [
    {
      title: "Count the hats in threes",
      text: "Three, three, two. That is where the restless feeling comes from.",
      steps: { hat: [0, 3, 6, 8, 11, 14] },
    },
    {
      title: "Think in two bars",
      text: "The snare is on beat three here in part A, and moves to beat four in part B.",
      steps: { snare: [8] },
    },
    {
      title: "Let the 808 slide",
      text: "Change notes often, and overlap two of them: the bass glides from one to the other.",
      steps: { bass: [0, 6, 10, 14] },
    },
  ],
  sources: [
    {
      title: "How to make a drill beat with haunting, dark undertones",
      publisher: "Native Instruments",
      url: "https://www.native-instruments.com/blogs/blog/drill",
    },
    { title: "UK drill", publisher: "Wikipedia", url: "https://en.wikipedia.org/wiki/UK_drill" },
    {
      title: "UK Drill",
      publisher: "Attack Magazine",
      url: "https://www.attackmagazine.com/technique/beat-dissected/uk-drill/",
    },
  ],
  plastic: { shell: "#a9b3bf", shade: "#59636f", board: "#98a3b0", text: "#171d26" },
};
