import ExportWorker from "./export.worker?worker";

/** Makes the file in a worker, so that the beat on the page plays on. */
export function exportWav(bytes: Uint8Array): Promise<Blob> {
  const worker = new ExportWorker();
  return new Promise<Blob>((resolve, reject) => {
    const fail = () => reject(new Error("The WAV could not be made."));
    worker.onmessage = ({ data }: MessageEvent<Uint8Array<ArrayBuffer> | null>) =>
      data ? resolve(new Blob([data], { type: "audio/wav" })) : fail();
    worker.onerror = fail;
    worker.postMessage(bytes);
  }).finally(() => worker.terminate());
}
