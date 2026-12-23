import type { Genre } from "./genre";
import { chord, sound, writePart, type Sheet } from "./write";

const main: Sheet = {
  kick: "1000 0000 0010 0000",
  snare: "0000 1000 0000 1000",
  hat: "1010 1010 1010 1010",
  perc: "0000 0001 0000 0001",
  bass: [
    [0, 0, 10],
    [10, 2, 6],
  ],
  keys: chord(0, 0, 16, 4),
};

const variation: Sheet = {
  ...main,
  kick: "1000 0001 0010 0000",
  hat: "1010 1010 1010 1012",
  bass: [
    [0, 5, 10],
    [10, 4, 6],
  ],
  keys: chord(0, 5, 16, 4),
};

const breakdown: Sheet = { hat: "1000 1000 1000 1000", bass: [[0, 0, 16]], keys: main.keys! };

const ending: Sheet = { ...main, kick: "1000 0000 0000 0000", snare: "0000 1000 1011 1111", bass: [[0, 0, 8]] };

export const dnb: Genre = {
  id: "dnb",
  name: "Drum & bass",
  beat: {
    genre: "dnb",
    bpm: 174,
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
      kick: sound(1, { length: 4, tone: 9 }),
      snare: sound(0, { volume: 14, tone: 9, length: 5 }),
      hat: sound(0, { volume: 9 }),
      perc: sound(0, { volume: 7 }),
      bass: sound(1, { volume: 13, tone: 6, colour: 9 }),
      keys: sound(3, { volume: 11, tone: 5 }),
    },
  },
  tips: [
    {
      title: "Delay the second kick",
      text: "It comes after the middle of the bar, just before the second snare.",
      steps: { kick: [0, 10] },
    },
    {
      title: "Hold the snare steady",
      text: "It stays on two and four, however busy the rest gets.",
      steps: { snare: [4, 12] },
    },
    {
      title: "Simple bass, fast drums",
      text: "A few long notes under a busy beat are enough.",
      steps: { bass: [0, 10] },
    },
  ],
  sources: [
    {
      title: "How to program 6 different jungle and drum 'n' bass grooves",
      publisher: "MusicRadar",
      url: "https://www.musicradar.com/how-to/how-to-program-6-different-jungle-and-drum-n-bass-grooves",
    },
    {
      title: "How to produce a drum and bass track",
      publisher: "Native Instruments",
      url: "https://www.native-instruments.com/blogs/blog/drum-and-bass",
    },
    {
      title: "How to Write a Bassline for Different Genres",
      publisher: "Splice",
      url: "https://splice.com/blog/how-to-make-basslines/",
    },
  ],
  plastic: { shell: "#bfe04a", shade: "#62800c", board: "#abcb3e", text: "#1e2a02" },
};
