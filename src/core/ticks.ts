// The sequence ruler: positions marked at a round spacing (1, 2 or 5 × a power of ten)
// that keeps the marks a readable distance apart at any width zoom.

import { wrapIndex } from './sequence';

export function niceStep(pxPerBp: number, minPx: number): number {
  const raw = minPx / pxPerBp;
  let p = 1;
  for (;;) {
    for (const m of [1, 2, 5]) if (m * p >= raw) return m * p;
    p *= 10;
  }
}

export interface Tick {
  /** Base-pair index (unwrapped). */
  readonly index: number;
  /** Position shown, 1-based (wrapped for circular sequences). */
  readonly label: number;
  /** The start of a circular sequence's numbering. */
  readonly origin: boolean;
}

/** Ticks between base pairs `from` and `to` (unwrapped indices), every `step` positions
 * (1-based multiples), plus the origin. Linear sequences get none beyond their ends. */
export function ticks(from: number, to: number, step: number, length: number, circular: boolean): Tick[] {
  const out: Tick[] = [];
  const lo = Math.floor(from);
  const hi = Math.ceil(to);
  if (length <= 0) return out;
  // 1-based position k·step sits at index k·step − 1 (in each lap).
  if (circular) {
    const firstLap = Math.floor(lo / length);
    const lastLap = Math.floor(hi / length);
    for (let lap = firstLap; lap <= lastLap; lap++) {
      const base = lap * length;
      if (base >= lo && base <= hi) out.push({ index: base, label: 1, origin: true });
      const kFrom = Math.max(1, Math.ceil((lo - base + 1) / step));
      for (let k = kFrom; ; k++) {
        const pos = k * step;
        if (pos > length) break;
        const index = base + pos - 1;
        if (index > hi) break;
        if (pos === 1) continue;
        // Skip marks crowding the origin's own mark.
        if (length - pos < step * 0.5 && pos !== length) continue;
        out.push({ index, label: wrapIndex(index, length) + 1, origin: false });
      }
    }
  } else {
    if (lo <= 0 && hi >= 0) out.push({ index: 0, label: 1, origin: true });
    const kFrom = Math.max(1, Math.ceil((Math.max(lo, 0) + 1) / step));
    for (let k = kFrom; ; k++) {
      const index = k * step - 1;
      if (index > hi || index >= length) break;
      if (index === 0) continue;
      out.push({ index, label: index + 1, origin: false });
    }
  }
  return out.sort((a, b) => a.index - b.index);
}

/** 1,234,567 */
export function formatInt(n: number): string {
  return Math.round(n).toLocaleString('en-US');
}

/** "120 bp", "4.5 kb", "2.1 Mb" */
export function formatBp(n: number): string {
  if (n < 1000) return `${formatInt(n)} bp`;
  if (n < 1e6) return `${trim(n / 1000)} kb`;
  return `${trim(n / 1e6)} Mb`;
}

function trim(v: number): string {
  return v >= 100 ? v.toFixed(0) : v >= 10 ? v.toFixed(1).replace(/\.0$/, '') : v.toFixed(2).replace(/0$/, '').replace(/\.0$/, '');
}
