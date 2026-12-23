import type { Genre } from "./genre";
import { chord, sound, writePart, type Sheet } from "./write";

const main: Sheet = {
  kick: "1000 0002 1000 0000",
  snare: "0000 1000 0000 1000",
  hat: "1010 1010 1010 1010",
  perc: "0001 0000 0010 0000",
  bass: [
    [0, 0, 2],
    [3, 0, 1],
    [7, 2, 1],
    [8, 3, 2],
    [11, 3, 1],
    [14, 1, 2],
  ],
  keys: [
    [0, 7, 1],
    [2, 4, 1],
    [3, 5, 2],
    [6, 7, 1],
    [8, 9, 1],
    [10, 7, 1],
    [11, 5, 2],
    [14, 4, 1],
  ],
};

const variation: Sheet = {
  ...main,
  kick: "1002 0000 1002 0000",
  perc: "0001 0000 0010 0010",
  bass: [
    [0, 5, 2],
    [3, 5, 1],
    [7, 5, 1],
    [8, 4, 2],
    [11, 4, 1],
    [14, 6, 2],
  ],
  keys: [...chord(0, 5, 2), ...chord(3, 5, 2), ...chord(8, 4, 2), ...chord(11, 4, 2)],
};

const breakdown: Sheet = { snare: "0000 1000 0000 1000", keys: main.keys! };

const ending: Sheet = {
  ...main,
  kick: "1000 0002 0000 0000",
  snare: "0000 1000 1010 1111",
  bass: [
    [0, 0, 2],
    [3, 0, 1],
  ],
  keys: [
    [0, 7, 1],
    [2, 4, 1],
    [3, 5, 2],
    [6, 7, 8],
  ],
};

export const pop: Genre = {
  id: "pop",
  name: "2000s pop",
  beat: {
    genre: "pop",
    bpm: 100,
    swing: 0,
    root: 11,
    mode: "minor",
    order: ["A", "A", "B", "A", "C", "A", "B", "D"],
    parts: {
      A: writePart(main, "minor"),
      B: writePart(variation, "minor"),
      C: writePart(breakdown, "minor"),
      D: writePart(ending, "minor"),
    },
    sounds: {
      kick: sound(1, { length: 4, colour: 9 }),
      snare: sound(1, { volume: 12, tone: 9, length: 4 }),
      hat: sound(0, { volume: 8, length: 4 }),
      perc: sound(0, { volume: 10 }),
      bass: sound(2, { volume: 13, tone: 6 }),
      keys: sound(1, { volume: 12, tone: 9, length: 4 }),
    },
  },
  tips: [
    {
      title: "Start from the simplest beat",
      text: "Kick on one and three, snare on two and four. Build on that.",
      steps: { kick: [0, 8], snare: [4, 12] },
    },
    {
      title: "Stutter a kick",
      text: "Let one kick hit twice. The trick came from the R&B of those years.",
      steps: { kick: [7] },
    },
    {
      title: "Leave space",
      text: "Much of what was made then is sparse. Empty steps make each hit stand out.",
      steps: { perc: [3, 10] },
    },
  ],
  sources: [
    {
      title: "How to Make a Pop Beat?",
      publisher: "eMastered",
      url: "https://emastered.com/blog/how-to-make-a-pop-beat",
    },
    {
      title: "How to create a minimal noughties-style hip-hop beat",
      publisher: "MusicRadar",
      url: "https://www.musicradar.com/tuition/tech/how-to-create-a-minimal-noughties-style-hip-hop-beat-645494",
    },
    {
      title: "Behind the bounce of Millennium Hip Hop",
      publisher: "Native Instruments",
      url: "https://www.native-instruments.com/blogs/blog/snipe-young",
    },
    {
      title: "Timbaland",
      publisher: "Wikipedia",
      url: "https://en.wikipedia.org/wiki/Timbaland",
    },
  ],
  plastic: { shell: "#86daee", shade: "#22748c", board: "#74c6da", text: "#06293a" },
};
