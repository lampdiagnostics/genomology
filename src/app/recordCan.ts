// The little of recording that the app needs before anyone records: whether this browser can,
// and saving a file. The recorder itself (record.ts, with the video encoder and the MP4 writer)
// is fetched the first time ⏺ Record is used, so it is not part of what the page opens with
// (the owner, 30 Dec 2026).

/** The best format MediaRecorder can make (the fallback where WebCodecs is missing). */
export function fallbackFormat(): { mime: string; ext: string } | null {
  if (typeof MediaRecorder === 'undefined') return null;
  for (const [mime, ext] of [['video/mp4;codecs=avc1', 'mp4'], ['video/mp4', 'mp4'], ['video/webm;codecs=vp9', 'webm'], ['video/webm', 'webm']] as const) {
    if (MediaRecorder.isTypeSupported(mime)) return { mime, ext };
  }
  return null;
}

/** Whether this browser can record at all. */
export function canRecord(): boolean {
  return (typeof VideoEncoder !== 'undefined' && typeof VideoFrame !== 'undefined') || fallbackFormat() !== null;
}

/** Save a file to Downloads. */
export function download(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
