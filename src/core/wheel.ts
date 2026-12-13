// The wheel. A sequence is drawn as part of a great wheel whose rim is the whole of it: the
// circle whose circumference is the sequence's length at the present width zoom. Zoomed in,
// that circle is so large that the stretch in view is straight (and at the Atoms and Base
// pairs levels it is drawn exactly straight). Zoomed out, the rim curves, and at the widest
// view the whole wheel stands in the window, the base pair in the middle of the title at
// the top, like the pointer of a wheel of fortune. Travelling along the sequence turns it.
//
// A circular sequence closes the wheel. A linear one (or a file's sequences end to end)
// leaves a gap in the rim between its last base and its first.

import type { Camera } from './camera';
import { smoothstep } from './colour';

/** The standing wheel's radius, as a share of the window's shorter side. */
export const WHEEL_FILL = 0.36;
/** The share of the rim left open between the ends of a linear sequence. */
export const WHEEL_GAP = 0.03;
/** The rim starts to curve below the upper width (px per base pair) and is a true circle from the lower. */
const BEND_FROM = 1.2;
const BEND_FULL = 0.6;

export function wheelRadius(visibleWidth: number, height: number): number {
  return WHEEL_FILL * Math.min(visibleWidth, height);
}

/** Base pairs round the whole rim. */
export function rimLength(length: number, circular: boolean): number {
  return Math.max(1, circular ? length : length * (1 + WHEEL_GAP));
}

/** The width zoom at which the whole wheel stands in the window: the widest view there is. */
export function wheelPxPerBp(length: number, circular: boolean, visibleWidth: number, height: number): number {
  return (2 * Math.PI * wheelRadius(visibleWidth, height)) / rimLength(length, circular);
}

export interface Wheel {
  /** 0: drawn straight. 1: a true circle. Between: the rim's curve easing in. */
  readonly bend: number;
  /** Curvature, 1/px (0 when straight). */
  readonly k: number;
  /** Radius of the rim's middle line, px (Infinity when straight). */
  readonly rho: number;
  /** The wheel's centre on screen. */
  readonly cx: number;
  readonly cy: number;
  /** Screen y of the molecule's axis at the middle of the window (the top of the wheel). */
  readonly axisY: number;
  /** 0 … 1: how nearly the whole wheel is in the window (1 at the widest view). */
  readonly standing: number;
}

/** The wheel for this camera. `midY` is where the axis lies when drawn straight. */
export function wheelFor(cam: Camera, length: number, circular: boolean, width: number, height: number, visibleWidth: number, midY: number): Wheel {
  const bend = 1 - smoothstep(BEND_FULL, BEND_FROM, cam.pxPerBp);
  if (bend <= 0) return { bend: 0, k: 0, rho: Infinity, cx: width / 2, cy: Infinity, axisY: midY, standing: 0 };
  const R = wheelRadius(visibleWidth, height);
  const k = (bend * 2 * Math.PI) / (rimLength(length, circular) * cam.pxPerBp);
  const rho = 1 / k;
  // The top of the rim rises from the middle of the window as the wheel comes into view, so
  // that the standing wheel is centred.
  const lift = Math.min(1, R * k);
  const y0 = midY + (height / 2 - midY) * bend;
  const axisY = y0 - R * lift;
  return { bend, k, rho, cx: width / 2, cy: axisY + rho, axisY, standing: smoothstep(0.5, 0.85, lift) };
}

/** Angle round the wheel from its top, clockwise, of base-pair index i. */
export function rimAngle(w: Wheel, cam: Camera, i: number): number {
  return (i - cam.centre) * cam.pxPerBp * w.k;
}

/** Screen point of index i, `out` px outward from the rim's middle line (negative: toward the hub). */
export function rimPoint(w: Wheel, cam: Camera, i: number, out: number): [number, number] {
  const a = rimAngle(w, cam, i);
  const r = w.rho + out;
  return [w.cx + r * Math.sin(a), w.cy - r * Math.cos(a)];
}

/** The stretch of the sequence (unwrapped indices) that can be in the window. */
export function rimRange(w: Wheel, cam: Camera, length: number, circular: boolean, width: number, height: number): [number, number] {
  if (w.rho < 2 * Math.max(width, height)) {
    // The far side of the wheel may be in view: all of it, once.
    return circular ? [cam.centre - length / 2, cam.centre + length / 2] : [0, length];
  }
  const reach = (Math.asin(Math.min(1, (width / 2 + 80) / w.rho)) * w.rho) / cam.pxPerBp;
  return [cam.centre - reach, cam.centre + reach];
}

/** Whether screen point (x, y) lies on the stretch of rim between angles a0 and a1 and radii rIn and rOut. */
export function onRim(w: Pick<Wheel, 'cx' | 'cy'>, x: number, y: number, a0: number, a1: number, rIn: number, rOut: number): boolean {
  const dx = x - w.cx;
  const dy = y - w.cy;
  const r = Math.hypot(dx, dy);
  if (r < rIn || r > rOut) return false;
  const a = Math.atan2(dx, -dy);
  for (const turn of [-2, -1, 0, 1, 2]) {
    const t = a + turn * 2 * Math.PI;
    if (t >= a0 && t <= a1) return true;
  }
  return false;
}

/** A spin let go: where the wheel is `seconds` after release at `v0` (base pairs a second),
 * slowing as a wheel does, and how fast it is still turning. */
export const SPIN_DRAG = 0.8;
export function spinAt(c0: number, v0: number, seconds: number): { centre: number; speed: number } {
  const e = Math.exp(-SPIN_DRAG * Math.max(0, seconds));
  return { centre: c0 + (v0 * (1 - e)) / SPIN_DRAG, speed: v0 * e };
}
