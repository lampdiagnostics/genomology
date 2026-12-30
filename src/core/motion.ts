// Motion along the sequence and flights between views. Pure functions of the clock, so a
// frame never depends on the frames before it.

import { clampCentre } from './camera';

export interface Motion {
  /** Base pair at the middle when the clock read anchorMs. */
  readonly anchor: number;
  readonly anchorMs: number;
  /** Base pairs a second; positive moves toward the 3′ end of strand I. */
  readonly speed: number;
  readonly playing: boolean;
}

export interface MotionState {
  readonly centre: number;
  /** A linear sequence ran into its end. */
  readonly ended: boolean;
}

export function centreAt(m: Motion, nowMs: number, length: number, circular: boolean): MotionState {
  if (!m.playing || m.speed === 0) return { centre: clampCentre(m.anchor, length, circular), ended: false };
  const c = m.anchor + (m.speed * (nowMs - m.anchorMs)) / 1000;
  if (circular) return { centre: c, ended: false };
  const end = Math.max(0, length - 1);
  if (c >= end && m.speed > 0) return { centre: end, ended: true };
  if (c <= 0 && m.speed < 0) return { centre: 0, ended: true };
  return { centre: c, ended: false };
}

/** The same motion, re-anchored at the current moment and place. */
export function reanchor(m: Motion, nowMs: number, centre: number, patch: Partial<Omit<Motion, 'anchor' | 'anchorMs'>> = {}): Motion {
  return { ...m, ...patch, anchor: centre, anchorMs: nowMs };
}

// ---------------------------------------------------------------------------------------
// Flights: van Wijk & Nuij's smooth zoom-and-pan ("Smooth and efficient zooming and
// panning", 2003), in one dimension. Width is what the window shows, in base pairs; a long
// jump zooms out, glides and zooms back in, so the way is always visible.

export interface View1D {
  readonly centre: number;
  /** Base pairs across the window. */
  readonly span: number;
}

export interface Flight {
  /** Path length in the curve's own units; duration is proportional to it. */
  readonly length: number;
  at(t: number): View1D;
}

const RHO = 1.4;

export function flight(a: View1D, b: View1D): Flight {
  const u1 = Math.abs(b.centre - a.centre);
  const dir = Math.sign(b.centre - a.centre) || 1;
  const w0 = a.span;
  const w1 = b.span;
  if (u1 < 1e-4 * Math.max(w0, w1)) {
    const len = Math.abs(Math.log(w1 / w0)) / RHO;
    return {
      length: len,
      at: (t) => ({ centre: a.centre + (b.centre - a.centre) * t, span: w0 * Math.pow(w1 / w0, t) }),
    };
  }
  const r2 = RHO * RHO;
  const b0 = (w1 * w1 - w0 * w0 + r2 * r2 * u1 * u1) / (2 * w0 * r2 * u1);
  const b1 = (w1 * w1 - w0 * w0 - r2 * r2 * u1 * u1) / (2 * w1 * r2 * u1);
  // ln(−b + √(b² + 1)) = −asinh(b), without the cancellation.
  const r0 = -Math.asinh(b0);
  const r1 = -Math.asinh(b1);
  const S = (r1 - r0) / RHO;
  return {
    length: S,
    at: (t) => {
      if (t >= 1) return b;
      const s = t * S;
      const u = (w0 / r2) * Math.cosh(r0) * Math.tanh(RHO * s + r0) - (w0 / r2) * Math.sinh(r0);
      const w = (w0 * Math.cosh(r0)) / Math.cosh(RHO * s + r0);
      return { centre: a.centre + dir * u, span: w };
    },
  };
}

/** Seconds a flight takes: longer for longer journeys, within reason. */
export function flightSeconds(f: Flight): number {
  return Math.min(4.5, Math.max(0.6, 0.55 * f.length + 0.4));
}

/** Ease in and out. */
export function ease(t: number): number {
  const x = Math.min(1, Math.max(0, t));
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

/** The paces, base pairs a second. */
export const PACES: readonly number[] = [0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 5000, 50_000, 500_000];

/** One press of ▶▶ (direction 1) or ◀◀ (−1) (the owner, 18 Dec 2026). The paces are one ladder:
 * from the fastest toward 5′, down through holding still, up to the fastest toward 3′. A press
 * goes one step along it: against the way it is moving it slows, pace by pace, to a hold; from
 * a hold, or with the way it is moving, it goes the next pace faster. `speed` is signed (toward
 * 3′ positive); held still is `playing: false`. The result's speed is never 0, so that the
 * direction last moved in is kept while it is held. */
export function stepPace(speed: number, playing: boolean, direction: 1 | -1): { speed: number; playing: boolean } {
  const pace = playing ? Math.abs(speed) : 0;
  const way = speed < 0 ? -1 : 1;
  if (pace > 0 && way !== direction) {
    const slower = [...PACES].reverse().find((p) => p < pace / 1.001);
    return slower === undefined ? { speed: way * PACES[0]!, playing: false } : { speed: way * slower, playing: true };
  }
  const faster = PACES.find((p) => p > pace * 1.001) ?? PACES[PACES.length - 1]!;
  return { speed: direction * faster, playing: true };
}

/** Flying by a held key has a little weight (the owner, 18 Dec 2026): it picks up quickly when a
 * key goes down and comes slowly to a stop when it is let go. How long each takes to cover all
 * but 1/e of the way, in seconds. */
/* (The owner, 30 Dec 2026: a press moved too far and bounced; it now picks up a little more
 * slowly and stops three times as soon, so a tap is a small move. They were 0.12 and 0.4.) */
export const GLIDE_UP = 0.18;
export const GLIDE_DOWN = 0.12;
/** The speed `dt` seconds on, heading from `v` toward `target`: an exponential approach, so the
 * same whatever the frame rate (two half steps are one whole one). Under a fiftieth of full
 * speed, and wanted still, it is still. `weight` 0 (reduced motion): there at once. */
export function glide(v: number, target: number, dt: number, weight = 1): number {
  if (weight <= 0) return target;
  const tau = (Math.abs(target) > Math.abs(v) || target * v < 0 ? GLIDE_UP : GLIDE_DOWN) * weight;
  const next = target + (v - target) * Math.exp(-dt / tau);
  return target === 0 && Math.abs(next) < 0.02 ? 0 : next;
}

/** A length on its way from one value to another: where it is, is a function of the clock. */
export interface Settle {
  from: number;
  to: number;
  t0: number;
  /** Milliseconds; 0: there at once. */
  dur: number;
}

/** Where a settling length is at `nowMs`: `from` until it starts, eased, `to` from its end on. */
export function settleAt(s: Settle, nowMs: number): number {
  if (s.dur <= 0 || nowMs >= s.t0 + s.dur) return s.to;
  return s.from + (s.to - s.from) * ease((nowMs - s.t0) / s.dur);
}

/** Sent toward a new value from wherever it is now, so that it never jumps. Asked for the value
 * it is already bound for, it is left as it is. */
export function settleToward(s: Settle, to: number, nowMs: number, dur: number): Settle {
  if (Math.abs(to - s.to) < 0.5) return s;
  return { from: settleAt(s, nowMs), to, t0: nowMs, dur };
}
