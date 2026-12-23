import type { Genre } from "./genre";
import { chord, sound, writePart, type Sheet } from "./write";

const main: Sheet = {
  kick: "1000 1000 1000 1000",
  snare: "0000 1000 0000 1000",
  hat: "0010 0010 0010 0010",
  perc: "0001 0001 0010 0001",
  bass: [
    [2, 0, 2],
    [6, 0, 1],
    [10, 2, 2],
    [14, 4, 2],
  ],
  keys: [
    ...chord(0, 0, 2, 4),
    ...chord(3, 0, 2, 4),
    ...chord(7, 0, 2, 4),
    ...chord(11, 0, 2, 4),
    ...chord(14, 0, 1, 4),
  ],
};

const variation: Sheet = {
  ...main,
  hat: "0010 0010 0010 0011",
  perc: "0001 0101 0010 0101",
  bass: [
    [2, 3, 2],
    [6, 3, 1],
    [10, 5, 2],
    [14, 4, 2],
  ],
  keys: [
    ...chord(0, 3, 2, 4),
    ...chord(3, 3, 2, 4),
    ...chord(7, 3, 2, 4),
    ...chord(11, 5, 2, 4),
    ...chord(14, 5, 1, 4),
  ],
};

const breakdown: Sheet = { hat: "0010 0010 0010 0010", keys: main.keys! };

const ending: Sheet = {
  ...main,
  kick: "1000 1000 0000 0000",
  snare: "0000 1000 1010 1111",
  bass: [
    [2, 0, 2],
    [6, 0, 1],
  ],
};

export const house: Genre = {
  id: "house",
  name: "House",
  beat: {
    genre: "house",
    bpm: 124,
    swing: 6,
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
      kick: sound(1, { volume: 13, length: 6 }),
      snare: sound(1, { volume: 11, length: 6 }),
      hat: sound(1, { volume: 9, length: 3 }),
      perc: sound(1, { volume: 7, tone: 9 }),
      bass: sound(2, { volume: 13, tone: 5 }),
      keys: sound(0, { volume: 11, tone: 8, length: 5 }),
    },
  },
  tips: [
    {
      title: "Four kicks, evenly spaced",
      text: "One on every beat. Everything else hangs on them.",
      steps: { kick: [0, 4, 8, 12] },
    },
    {
      title: "Hats go in between",
      text: "Open hats, exactly halfway between two kicks.",
      steps: { hat: [2, 6, 10, 14] },
    },
    {
      title: "Bass avoids the kick",
      text: "Play it between the kicks, and both stay clear.",
      steps: { kick: [0, 4, 8, 12], bass: [2, 6, 10, 14] },
    },
  ],
  sources: [
    {
      title: "7 drum patterns every producer should know",
      publisher: "Native Instruments",
      url: "https://www.native-instruments.com/blogs/blog/drum-patterns",
    },
    { title: "How to Make House Music", publisher: "Soundtrap", url: "https://blog.soundtrap.com/how-to-make-house/" },
    { title: "House music", publisher: "Wikipedia", url: "https://en.wikipedia.org/wiki/House_music" },
  ],
  plastic: { shell: "#f7d531", shade: "#a27b00", board: "#e2be27", text: "#332500" },
};
