const HEADER = 44;
const LOUDEST = 32_767;

/** An uncompressed stereo file of 16 bits, which every music program opens. */
export function writeWav(left: Float32Array, right: Float32Array, sampleRate: number): Uint8Array<ArrayBuffer> {
  const file = new Uint8Array(HEADER + left.length * 4);
  const view = new DataView(file.buffer);
  const text = (at: number, value: string) => file.set(new TextEncoder().encode(value), at);

  text(0, "RIFF");
  view.setUint32(4, file.length - 8, true);
  text(8, "WAVE");
  text(12, "fmt ");
  view.setUint32(16, 16, true); // the size of this section
  view.setUint16(20, 1, true); // plain samples
  view.setUint16(22, 2, true); // channels
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 4, true); // bytes in a second
  view.setUint16(32, 4, true); // bytes in one sample of both channels
  view.setUint16(34, 16, true); // bits
  text(36, "data");
  view.setUint32(40, left.length * 4, true);

  const write = (at: number, sample: number) =>
    view.setInt16(at, Math.round(Math.max(-1, Math.min(1, sample)) * LOUDEST), true);
  left.forEach((sample, index) => write(HEADER + index * 4, sample));
  right.forEach((sample, index) => write(HEADER + index * 4 + 2, sample));
  return file;
}
