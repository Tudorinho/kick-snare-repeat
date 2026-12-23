import { expect, test } from "vitest";
import { writeWav } from "./wav";

test("writes a stereo file of 16 bits that never wraps around", () => {
  const file = writeWav(Float32Array.of(0, 1), Float32Array.of(-1, 1.5), 44_100);
  const view = new DataView(file.buffer);
  const text = (at: number) => String.fromCharCode(...file.slice(at, at + 4));
  expect(file).toHaveLength(52);
  expect([text(0), text(8), text(12), text(36)]).toEqual(["RIFF", "WAVE", "fmt ", "data"]);
  expect(view.getUint32(4, true)).toBe(44);
  expect(view.getUint16(20, true)).toBe(1); // plain samples, not compressed
  expect(view.getUint16(22, true)).toBe(2);
  expect(view.getUint32(24, true)).toBe(44_100);
  expect(view.getUint32(28, true)).toBe(176_400);
  expect(view.getUint16(32, true)).toBe(4);
  expect(view.getUint16(34, true)).toBe(16);
  expect(view.getUint32(40, true)).toBe(8);
  expect([44, 46, 48, 50].map((at) => view.getInt16(at, true))).toEqual([0, -32_767, 32_767, 32_767]);
});
