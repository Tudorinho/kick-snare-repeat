import type { Genre } from "./genre";
import { chord, sound, writePart, type Sheet } from "./write";

const main: Sheet = {
  kick: "1000 0001 0010 0000",
  snare: "0000 1000 0000 1000",
  hat: "1010 1010 1010 1010",
  perc: "0000 0000 0000 0001",
  bass: [
    [0, 0, 3],
    [4, 4, 2],
    [7, 6, 1],
    [8, 7, 2],
    [10, 3, 3],
    [14, 4, 2],
  ],
  keys: [...chord(0, 0, 6, 4), ...chord(10, 3, 5, 4)],
};

const variation: Sheet = {
  ...main,
  kick: "1010 0001 0110 0000",
  perc: "0001 0000 0001 0000",
  bass: [
    [0, 5, 3],
    [4, 5, 2],
    [7, 4, 1],
    [8, 4, 4],
    [14, 2, 2],
  ],
  keys: [...chord(0, 5, 6, 4), ...chord(8, 4, 6, 4)],
};

const breakdown: Sheet = { hat: "1010 1010 1010 1010", perc: "0000 1000 0000 1000", keys: main.keys! };

const ending: Sheet = {
  ...main,
  kick: "1000 0001 0000 0000",
  snare: "0000 1000 0010 1012",
  hat: "1010 1010 1000 0000",
  bass: [[0, 0, 6]],
  keys: chord(0, 0, 14, 4),
};

export const hiphop: Genre = {
  id: "hiphop",
  name: "Hip-hop",
  beat: {
    genre: "hiphop",
    bpm: 90,
    swing: 28,
    root: 2,
    mode: "minor",
    order: ["A", "A", "B", "A", "C", "A", "B", "D"],
    parts: {
      A: writePart(main, "minor"),
      B: writePart(variation, "minor"),
      C: writePart(breakdown, "minor"),
      D: writePart(ending, "minor"),
    },
    sounds: {
      kick: sound(1, { length: 5, colour: 9 }),
      snare: sound(0, { volume: 12, length: 6 }),
      hat: sound(0, { volume: 9, length: 6, colour: 4 }),
      perc: sound(1, { volume: 8 }),
      bass: sound(1, { volume: 12, tone: 4, colour: 4 }),
      keys: sound(0, { volume: 11, tone: 5 }),
    },
  },
  tips: [
    {
      title: "Snare on two and four",
      text: "This is the backbone. Everything else moves around it.",
      steps: { snare: [4, 12] },
    },
    {
      title: "Push the swing up",
      text: "Late in-between steps give the drums their head-nodding feel.",
      steps: { kick: [7], hat: [0, 2, 4, 6, 8, 10, 12, 14] },
    },
    {
      title: "Sneak in a kick before three",
      text: "An extra kick just ahead of the middle of the bar pulls you into it.",
      steps: { kick: [7] },
    },
  ],
  sources: [
    {
      title: "What is boom bap? How to produce a 90s-style hip hop beat",
      publisher: "Native Instruments",
      url: "https://www.native-instruments.com/blogs/blog/what-is-boom-bap",
    },
    {
      title: "Hip hop drums 101: How to write drum patterns",
      publisher: "Native Instruments",
      url: "https://www.native-instruments.com/blogs/blog/hip-hop-drums-101",
    },
    {
      title: "90s Boom Bap Hip Hop",
      publisher: "Attack Magazine",
      url: "https://www.attackmagazine.com/technique/beat-dissected/90s-boom-bap-hip-hop/",
    },
  ],
  plastic: { shell: "#74a9ef", shade: "#2a559c", board: "#6496da", text: "#0a1c3d" },
};
