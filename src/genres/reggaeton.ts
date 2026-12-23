import type { Genre } from "./genre";
import { chord, sound, writePart, type Sheet } from "./write";

const main: Sheet = {
  kick: "1000 1000 1000 1000",
  snare: "0001 0010 0001 0010",
  hat: "1000 1000 1000 1000",
  perc: "0001 0000 0000 0100",
  bass: [
    [0, 0, 3],
    [3, 2, 3],
    [6, 4, 2],
    [8, 0, 3],
    [11, 2, 3],
    [14, 4, 2],
  ],
  keys: [
    ...chord(0, 0, 3),
    ...chord(3, 0, 3),
    ...chord(6, 0, 2),
    ...chord(8, 5, 3),
    ...chord(11, 5, 3),
    ...chord(14, 5, 2),
  ],
};

const variation: Sheet = {
  ...main,
  hat: "1010 1010 1010 1012",
  perc: "0001 0000 0001 0001",
  bass: [
    [0, 2, 3],
    [3, 4, 3],
    [6, 6, 2],
    [8, 6, 3],
    [11, 1, 3],
    [14, 3, 2],
  ],
  keys: [
    ...chord(0, 2, 3),
    ...chord(3, 2, 3),
    ...chord(6, 2, 2),
    ...chord(8, 6, 3),
    ...chord(11, 6, 3),
    ...chord(14, 6, 2),
  ],
};

const breakdown: Sheet = { snare: "0001 0010 0001 0010", keys: main.keys! };

const ending: Sheet = {
  ...main,
  kick: "1000 1000 0000 0000",
  snare: "0001 0010 1010 1234",
  bass: [
    [0, 0, 3],
    [3, 2, 3],
    [6, 4, 2],
  ],
  keys: chord(0, 0, 8),
};

export const reggaeton: Genre = {
  id: "reggaeton",
  name: "Reggaeton",
  beat: {
    genre: "reggaeton",
    bpm: 94,
    swing: 0,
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
      kick: sound(1, { length: 6 }),
      snare: sound(2, { volume: 13, tone: 4, length: 12 }),
      hat: sound(0, { volume: 8 }),
      perc: sound(2, { volume: 11 }),
      bass: sound(1, { volume: 13, tone: 3 }),
      keys: sound(1, { volume: 11, length: 6, tone: 6 }),
    },
  },
  tips: [
    {
      title: "Learn the dembow",
      text: "A steady kick with snares falling between the beats. This rhythm is the genre.",
      steps: { kick: [0, 4, 8, 12], snare: [3, 6, 11, 14] },
    },
    {
      title: "Bass in three, three, two",
      text: "Count three steps, three more, then two, and start again from the middle.",
      steps: { bass: [0, 3, 6, 8, 11, 14] },
    },
    {
      title: "Double the first snare",
      text: "Put a second sound on top of it, so that it cuts through.",
      steps: { snare: [3], perc: [3] },
    },
  ],
  sources: [
    {
      title: "Beat Building: how to make a reggaeton beat",
      publisher: "MusicRadar",
      url: "https://www.musicradar.com/news/beat-building-how-to-produce-a-reggaeton-beat",
    },
    {
      title: "What is reggaeton? How to make reggaeton beats that move you",
      publisher: "Native Instruments",
      url: "https://www.native-instruments.com/blogs/blog/reggaeton",
    },
    {
      title: "How to Write a Bassline for Different Genres",
      publisher: "Splice",
      url: "https://splice.com/blog/how-to-make-basslines/",
    },
  ],
  plastic: { shell: "#ff8474", shade: "#a82a3a", board: "#e8705f", text: "#3a0713" },
};
