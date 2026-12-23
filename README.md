# Kick Snare Repeat

A beat maker that runs in the browser. Pick one of ten genres, listen to its beat, and change anything in it.

**[Open it](https://tudorinho.github.io/kick-snare-repeat/)**

![The machine, playing a 2000s pop beat](docs/machine.png)

- **Ten genres**, each with a beat in four parts and three tips. "Show me" plays only what the tip is about.
- **Drums, bass and keys**, 16 steps to a bar, with up to four hits in one step.
- **Every sound is calculated**: 19 of them, with knobs, and no audio files.
- **Links hold the whole beat.** Nothing is sent to a server. A beat can also be saved as a WAV.
- Works with a mouse, a finger or a keyboard.

## How it works

```
React page ──(the beat, as bytes)──► AudioWorklet ──► Rust engine ──► speakers
     ▲                                     │
     └────────(which step is playing)──────┘
React page ──(the same bytes)──► Web Worker ──► the same Rust engine ──► WAV
```

**The engine** (`engine/`) is written in Rust and compiled to WebAssembly. It has no dependencies.

| File        | What it does                                                                                |
| ----------- | ------------------------------------------------------------------------------------------- |
| `beat.rs`   | Reads a beat from bytes, and refuses anything a beat cannot be                              |
| `clock.rs`  | Decides when each hit sounds, by counting samples, so a busy page cannot disturb the timing |
| `voices/`   | The sounds: sines, saws, noise, filters and decays                                          |
| `engine.rs` | Mixes the voices and keeps the sum below full volume                                        |
| `ffi.rs`    | The functions JavaScript calls, and the only `unsafe` code                                  |

After it starts, the engine never asks for memory: a beat has a fixed size, and so does every voice. Asking for memory
can take longer than the 2.7 milliseconds in which each block of sound must be ready.

**The page** (`src/`) is React and TypeScript. A beat is one value that is never changed in place: every edit makes a
new one, so undo is a list of earlier beats.

**One format** connects them. The page writes a beat as a short list of bytes, which is also what goes in a link and in
the browser's storage. Both languages are tested against the same examples in `fixtures/beats.json`.

<details>
<summary>The bytes of a beat</summary>

| Bytes         | Content                                                                                                |
| ------------- | ------------------------------------------------------------------------------------------------------ |
| 0             | Version, 1                                                                                             |
| 1             | Genre                                                                                                  |
| 2, 3          | Tempo in BPM, swing in percent                                                                         |
| 4             | Root of the key, 0 to 11 from C, plus 16 for major                                                     |
| 5             | Length of the order, 1 to 16                                                                           |
| 6–9           | The order, two bits for each part                                                                      |
| 10–27         | Six instruments, three bytes each: `sound + 16 if muted`, `volume × 16 + tone`, `length × 16 + colour` |
| For each part | 32 bytes of hits, four bits a step; then the bass notes and the keys, each list after its length       |
| Each note     | `step + 16 × (length − 1)`, then semitones above the root                                              |
| Last          | Sum of all the bytes before it, modulo 256                                                             |

The largest beat is 805 bytes.

</details>

## Run it

You need [Rust](https://rustup.rs) and Node 26.

```sh
rustup target add wasm32-unknown-unknown
npm install
npm run engine   # builds the Rust engine
npm run dev      # http://localhost:4457
```

## Test it

```sh
cd engine && cargo test   # timing, levels, and that every sound ends
npm test                  # the beat, its bytes, undo, the genres
npm run build && npm run e2e   # the site in Chromium, Firefox and WebKit, listening to what it plays
```

The tips come from published articles, listed under About on the page.
