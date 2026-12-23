import type { Genre } from "./genre";
import { chord, sound, writePart, type Sheet } from "./write";

const main: Sheet = {
  kick: "1000 0001 0000 0000",
  snare: "0000 1000 0000 1000",
  hat: "1010 1010 1010 1010",
  perc: "0000 0000 0010 0000",
  bass: [
    [0, 0, 6],
    [8, 3, 6],
  ],
  keys: [...chord(0, 0, 8, 4), ...chord(8, 3, 8, 4)],
};

const variation: Sheet = {
  ...main,
  kick: "1000 0000 0010 0000",
  hat: "1010 1011 1010 1010",
  bass: [
    [0, 5, 6],
    [8, 4, 6],
  ],
  keys: [...chord(0, 5, 8, 4), ...chord(8, 4, 6, 4), [14, 8, 2]],
};

const breakdown: Sheet = { perc: "0000 1000 0000 1000", keys: [...chord(0, 0, 8, 4), ...chord(8, 3, 8, 4)] };

const ending: Sheet = {
  ...main,
  kick: "1000 0000 0000 0000",
  snare: "0000 1000 0000 0000",
  hat: "1010 1010 1000 0000",
  bass: [[0, 0, 14]],
  keys: chord(0, 0, 16, 4),
};

export const lofi: Genre = {
  id: "lofi",
  name: "Lo-fi",
  beat: {
    genre: "lofi",
    bpm: 78,
    swing: 24,
    root: 9,
    mode: "minor",
    order: ["A", "A", "B", "A", "C", "A", "B", "D"],
    parts: {
      A: writePart(main, "minor"),
      B: writePart(variation, "minor"),
      C: writePart(breakdown, "minor"),
      D: writePart(ending, "minor"),
    },
    sounds: {
      kick: sound(2, { volume: 13 }),
      snare: sound(2, { volume: 12, tone: 2, length: 11 }),
      hat: sound(2, { volume: 8, tone: 3 }),
      perc: sound(1, { volume: 7, tone: 3 }),
      bass: sound(1, { volume: 12, tone: 1, colour: 2 }),
      keys: sound(0, { volume: 12, tone: 2, length: 8, colour: 10 }),
    },
  },
  tips: [
    {
      title: "Loop it short",
      text: "A small chord loop, repeated all the way through, is enough.",
      steps: { keys: [0, 8] },
    },
    {
      title: "Let the hats swing",
      text: "A little late and not too bright.",
      steps: { hat: [0, 2, 4, 6, 8, 10, 12, 14] },
    },
    {
      title: "Take a kick away",
      text: "Place them sparsely and leave space between the drums.",
      steps: { kick: [0, 7] },
    },
  ],
  sources: [
    {
      title: "How to make lo-fi hip hop beats: a beginner's guide",
      publisher: "Native Instruments",
      url: "https://www.native-instruments.com/blogs/blog/lo-fi-hip-hop-beats",
    },
    {
      title: "Beat Building: how to make a lo-fi hip-hop beat",
      publisher: "MusicRadar",
      url: "https://www.musicradar.com/news/beat-building-how-to-make-lo-fi-hip-hop-beat",
    },
    {
      title: "How To Make LoFi Hip Hop: 5 Easy Steps",
      publisher: "EDMProd",
      url: "https://www.edmprod.com/lofi-hip-hop/",
    },
  ],
  plastic: { shell: "#bba9dc", shade: "#64508f", board: "#a896ca", text: "#1f1338" },
};
