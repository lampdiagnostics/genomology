/**
 * Video as sp4cetime makes it (its ADR-0020), without the sound: the browser's own encoder
 * (WebCodecs) and our MP4 writer (src/core/mp4.ts), so a recording plays and uploads as it is:
 *
 * - H.264 High profile, 4:2:0, even width and height, at most 1920 × 1080;
 * - constant 30 frames a second: frame n is stamped n/30 s, whatever the screen did (a slow
 *   frame is shown twice, never skipped), a keyframe every 2 s;
 * - a silent AAC-LC stereo track, always present (some sites refuse a video without sound);
 * - the index at the front of the file ("fast start").
 *
 * Where WebCodecs is missing, record.ts falls back to MediaRecorder.
 */
import { aacConfig, SILENT_AAC_STEREO, type VideoSample, writeMp4 } from '../core/mp4';

export interface Encoding {
  /** Encode the canvas as the next frame (`repeat` times, up to a second: a frame shown again for slots the screen missed). */
  frame(canvas: HTMLCanvasElement, repeat?: number): void;
  /** Frames so far. */
  readonly frames: number;
  /** Finish: the MP4 file, or null if the encoder failed. */
  finish(): Promise<Blob | null>;
}

const SOUND_RATE = 48_000;

async function pickCodec(width: number, height: number, fps: number, bitrate: number): Promise<VideoEncoderConfig | null> {
  // High profile, level 4.0 (1080p30); then Main and Baseline if High is refused.
  for (const codec of ['avc1.640028', 'avc1.4d0028', 'avc1.42e028']) {
    const cfg: VideoEncoderConfig = { codec, width, height, bitrate, framerate: fps, bitrateMode: 'variable', latencyMode: 'quality', avc: { format: 'avc' } };
    try {
      const s = await VideoEncoder.isConfigSupported(cfg);
      if (s.supported) return cfg;
    } catch {
      /* try the next */
    }
  }
  return null;
}

/** Start an encoding `width` × `height` (even) at `fps`; null if this browser cannot. */
export async function startEncoding(width: number, height: number, fps: number): Promise<Encoding | null> {
  if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') return null;
  // About 0.2 bits per pixel per frame: 12 Mbit/s at 1080p30.
  const bitrate = Math.round(Math.min(16e6, Math.max(4e6, width * height * fps * 0.2)));
  const cfg = await pickCodec(width, height, fps, bitrate);
  if (!cfg) return null;
  const TIMESCALE = fps * 1000;
  const samples: VideoSample[] = [];
  let avcC: Uint8Array | null = null;
  let failed = false;
  const enc = new VideoEncoder({
    output: (chunk, meta) => {
      const d = meta?.decoderConfig?.description;
      if (d && !avcC) avcC = new Uint8Array(d instanceof ArrayBuffer ? d : (d as ArrayBufferView).buffer.slice((d as ArrayBufferView).byteOffset, (d as ArrayBufferView).byteOffset + (d as ArrayBufferView).byteLength));
      const data = new Uint8Array(chunk.byteLength);
      chunk.copyTo(data);
      samples.push({ data, pts: Math.round((chunk.timestamp * TIMESCALE) / 1e6 / 1000) * 1000, key: chunk.type === 'key' });
    },
    error: (e) => {
      failed = true;
      console.warn('Video encoder:', e);
    },
  });
  enc.configure(cfg);
  let n = 0;
  const frameUs = 1e6 / fps;
  return {
    get frames() {
      return n;
    },
    frame(canvas, repeat = 1) {
      if (failed || enc.state !== 'configured') return;
      for (let k = 0; k < Math.max(1, Math.min(fps, repeat)); k++) {
        const vf = new VideoFrame(canvas, { timestamp: Math.round(n * frameUs), duration: Math.round(frameUs) });
        enc.encode(vf, { keyFrame: n % (fps * 2) === 0 });
        vf.close();
        n++;
      }
    },
    async finish() {
      try {
        await enc.flush();
      } catch {
        failed = true;
      }
      enc.close();
      if (failed || !avcC || samples.length === 0) return null;
      // Silence as long as the picture.
      const need = Math.ceil(((n / fps) * SOUND_RATE) / 1024);
      const mp4 = writeMp4(
        { width: cfg.width, height: cfg.height, timescale: TIMESCALE, frameDuration: 1000, avcC, samples },
        { sampleRate: SOUND_RATE, channels: 2, asc: aacConfig(SOUND_RATE, 2), frames: Array.from({ length: need }, () => SILENT_AAC_STEREO), avgBitrate: 2000 },
      );
      return new Blob([mp4 as Uint8Array<ArrayBuffer>], { type: 'video/mp4' });
    },
  };
}
