import type { Genre } from "./genre";
import { chord, sound, writePart, type Sheet } from "./write";

const main: Sheet = {
  kick: "1000 0001 0010 0000",
  snare: "0000 1000 0000 1000",
  hat: "1010 1010 1010 1013",
  perc: "0000 0010 0000 0000",
  bass: [
    [0, 0, 6],
    [7, 2, 2],
    [10, 3, 5],
  ],
  keys: [...chord(0, 0, 8, 4), ...chord(8, 3, 8, 4)],
};

const variation: Sheet = {
  ...main,
  kick: "1000 0001 0100 0010",
  hat: "1010 1030 1010 1010",
  bass: [
    [0, 5, 6],
    [7, 5, 2],
    [9, 4, 4],
    [14, 6, 2],
  ],
  keys: [...chord(0, 5, 8, 4), ...chord(8, 4, 8, 4)],
};

const breakdown: Sheet = {
  perc: "0000 1000 0000 1000",
  bass: [
    [0, 0, 8],
    [8, 3, 8],
  ],
  keys: main.keys!,
};

const ending: Sheet = {
  ...main,
  kick: "1000 0001 0000 0000",
  snare: "0000 1000 0000 1003",
  bass: [
    [0, 0, 7],
    [7, 2, 8],
  ],
  keys: chord(0, 0, 16, 4),
};

export const rnb: Genre = {
  id: "rnb",
  name: "R&B",
  beat: {
    genre: "rnb",
    bpm: 72,
    swing: 18,
    root: 4,
    mode: "minor",
    order: ["A", "A", "B", "A", "C", "A", "B", "D"],
    parts: {
      A: writePart(main, "minor"),
      B: writePart(variation, "minor"),
      C: writePart(breakdown, "minor"),
      D: writePart(ending, "minor"),
    },
    sounds: {
      kick: sound(2, { volume: 13, length: 9 }),
      snare: sound(1, { volume: 11, tone: 5, length: 5 }),
      hat: sound(0, { volume: 7, length: 5, tone: 9 }),
      perc: sound(2, { volume: 9 }),
      bass: sound(1, { volume: 12, tone: 2, colour: 3 }),
      keys: sound(0, { volume: 12, tone: 4, length: 10 }),
    },
  },
  tips: [
    {
      title: "Reach for bigger chords",
      text: "Add a seventh to a plain chord. It gives the harmony its depth.",
      steps: { keys: [0, 8] },
    },
    {
      title: "Snare on two and four",
      text: "Leave some room around it, so that every hit counts.",
      steps: { snare: [4, 12] },
    },
    {
      title: "Lock the bass to the kick",
      text: "Start the bass notes on the steps where the kick lands.",
      steps: { kick: [0, 7, 10], bass: [0, 7, 10] },
    },
  ],
  sources: [
    {
      title: "RnB Type Beat Guide: R&B Instruments, BPM and Sounds",
      publisher: "Output",
      url: "https://output.com/blog/rnb-type-beat",
    },
    {
      title: "How to Produce Laid-Back R&B",
      publisher: "UJAM",
      url: "https://www.ujam.com/tutorials/how-to-produce-laid-back-rb/",
    },
    {
      title: "Dark R&B",
      publisher: "Attack Magazine",
      url: "https://www.attackmagazine.com/technique/beat-dissected/dark-rb/",
    },
    {
      title: "Drake Type Beat Guide: Drums, Chords and FX for Drake Beats",
      publisher: "Output",
      url: "https://output.com/blog/drake-type-beat",
    },
  ],
  plastic: { shell: "#e292ae", shade: "#8c2f55", board: "#cf7f9c", text: "#380820" },
};
