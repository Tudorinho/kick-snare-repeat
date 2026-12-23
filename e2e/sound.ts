import type { Page } from "@playwright/test";

/** Listens to everything the page sends to the speakers. Call before opening the page. */
export async function listen(page: Page) {
  await page.addInitScript(() => {
    const connect = AudioNode.prototype.connect as (this: AudioNode, ...to: unknown[]) => AudioNode;
    AudioNode.prototype.connect = function (this: AudioNode, ...to: unknown[]) {
      if (to[0] instanceof AudioDestinationNode) {
        const analyser = new AnalyserNode(this.context, { fftSize: 32768 });
        connect.call(this, analyser);
        (window as unknown as { heard: AnalyserNode }).heard = analyser;
      }
      return connect.apply(this, to);
    } as typeof AudioNode.prototype.connect;
  });
}

/** The loudest sample of roughly the last 0.7 seconds. */
export function loudness(page: Page): Promise<number> {
  return page.evaluate(() => {
    const { heard } = window as unknown as { heard?: AnalyserNode };
    if (!heard) return 0;
    const samples = new Float32Array(heard.fftSize);
    heard.getFloatTimeDomainData(samples);
    return samples.reduce((peak, sample) => Math.max(peak, Math.abs(sample)), 0);
  });
}

/** Waits until the page is louder than this. It listens all the time, so that a short sound is not missed. */
export async function hear(page: Page, level: number) {
  await page.waitForFunction(
    (wanted) => {
      const { heard } = window as unknown as { heard?: AnalyserNode };
      if (!heard) return false;
      const samples = new Float32Array(heard.fftSize);
      heard.getFloatTimeDomainData(samples);
      return samples.some((sample) => Math.abs(sample) > wanted);
    },
    level,
    { polling: 150, timeout: 8_000 },
  );
}

/** Watches on every frame, because what follows the music may last for only a moment. */
export async function glimpse(page: Page, selector: string) {
  await page.waitForFunction((wanted) => document.querySelector(wanted) !== null, selector, { timeout: 8_000 });
}
