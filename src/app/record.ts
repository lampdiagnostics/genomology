// Recording a path as it plays (as sp4cetime's ⏺ Record): the picture, frame by frame, into a
// video file. The picture is the app's one canvas; the caption of the point shown and a small
// mark are drawn over it in the video (they are not part of the app's own drawing).

import { startEncoding } from './videoEncode';

export const WATERMARK = 'genomology.org';
const FPS = 30;

export interface Recording {
  /** Stop, and hand back the file (null if nothing could be made). */
  stop(): Promise<{ blob: Blob; ext: string } | null>;
}

const even = (x: number): number => Math.max(2, Math.round(x / 2) * 2);

/** The video's size: the canvas's own shape and pixels, made smaller where it would not fit 1920 × 1080 (upright too), even on both sides. */
export function videoDims(width: number, height: number): { w: number; h: number; k: number } {
  const k = Math.min(1, 1920 / Math.max(width, height, 1), 1080 / Math.max(1, Math.min(width, height)));
  return { w: even(width * k), h: even(height * k), k };
}

/** The best format MediaRecorder can make (the fallback where WebCodecs is missing). */
function fallbackFormat(): { mime: string; ext: string } | null {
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

/** Record `source` until stopped. `look()` is asked every frame for the caption and the colours to write it in. */
export async function startRecording(source: HTMLCanvasElement, look: () => { caption: string; ink: string; background: string }): Promise<Recording | null> {
  const dims = videoDims(source.width, source.height);
  const c = document.createElement('canvas');
  c.width = dims.w;
  c.height = dims.h;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.imageSmoothingQuality = 'high';
  const paint = (): void => {
    ctx.drawImage(source, 0, 0, c.width, c.height);
    const { caption, ink, background } = look();
    const u = Math.max(1, c.height / 720); // (writing sized for a 720-line picture, larger on a larger one)
    ctx.textBaseline = 'alphabetic';
    ctx.lineJoin = 'round';
    if (caption) {
      ctx.font = `500 ${Math.round(22 * u)}px Inter, system-ui, sans-serif`;
      ctx.textAlign = 'center';
      // (Long captions are set smaller, to fit the picture's width.)
      const wide = ctx.measureText(caption).width;
      const fit = Math.min(1, (c.width * 0.9) / Math.max(1, wide));
      if (fit < 1) ctx.font = `500 ${Math.max(10, Math.round(22 * u * fit))}px Inter, system-ui, sans-serif`;
      ctx.strokeStyle = background;
      ctx.lineWidth = 5 * u;
      ctx.strokeText(caption, c.width / 2, c.height - 34 * u);
      ctx.fillStyle = ink;
      ctx.fillText(caption, c.width / 2, c.height - 34 * u);
    }
    ctx.font = `500 ${Math.round(12 * u)}px Inter, system-ui, sans-serif`;
    ctx.textAlign = 'right';
    ctx.globalAlpha = 0.6;
    ctx.fillStyle = ink;
    ctx.fillText(WATERMARK, c.width - 14 * u, c.height - 12 * u);
    ctx.globalAlpha = 1;
  };

  const period = 1000 / FPS;
  const enc = await startEncoding(c.width, c.height, FPS).catch(() => null);
  if (enc) {
    let t0 = -1;
    let nextSlot = 0;
    let raf = 0;
    let stopped = false;
    const tick = (ts: number): void => {
      if (stopped) return;
      raf = requestAnimationFrame(tick);
      if (t0 < 0) t0 = ts;
      const slot = Math.floor((ts - t0) / period);
      if (slot < nextSlot) return;
      try {
        paint();
        // A slow screen frame fills the slots it missed with itself: time in the video stays true.
        enc.frame(c, slot - nextSlot + 1);
      } catch (e) {
        console.warn('Video frame skipped:', e);
      }
      nextSlot = slot + 1;
    };
    raf = requestAnimationFrame(tick);
    return {
      async stop() {
        if (stopped) return null;
        stopped = true;
        cancelAnimationFrame(raf);
        const blob = await enc.finish();
        return blob ? { blob, ext: 'mp4' } : null;
      },
    };
  }

  // Fallback: MediaRecorder on the recording canvas.
  const fmt = fallbackFormat();
  if (!fmt) return null;
  try {
    paint();
    const stream = c.captureStream(FPS);
    const rec = new MediaRecorder(stream, { mimeType: fmt.mime, videoBitsPerSecond: Math.min(12e6, Math.max(4e6, c.width * c.height * FPS * 0.13)) });
    const chunks: Blob[] = [];
    rec.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };
    let raf = 0;
    let stopped = false;
    let next = performance.now();
    const tick = (ts: number): void => {
      if (stopped) return;
      raf = requestAnimationFrame(tick);
      if (ts + 2 < next) return;
      next = Math.max(next + period, ts - period);
      paint();
    };
    rec.start(1000);
    raf = requestAnimationFrame(tick);
    return {
      stop() {
        if (stopped) return Promise.resolve(null);
        stopped = true;
        cancelAnimationFrame(raf);
        return new Promise((resolve) => {
          rec.onstop = () => {
            stream.getTracks().forEach((t) => t.stop());
            resolve(chunks.length ? { blob: new Blob(chunks, { type: fmt.mime.split(';')[0] ?? fmt.mime }), ext: fmt.ext } : null);
          };
          if (rec.state !== 'inactive') rec.stop();
          else resolve(null);
        });
      },
    };
  } catch (e) {
    console.warn('Video recording could not start:', e);
    return null;
  }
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
