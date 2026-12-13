// The wheel. A sequence is drawn as part of a great wheel whose rim is the whole of it: the
// circle whose circumference is the sequence's length at the present width zoom. Zoomed in,
// that circle is so large that the stretch in view is straight (and at the Atoms and Base
// pairs levels it is drawn exactly straight). Zoomed out, the rim curves, and at the widest
// view the whole wheel stands in the window, the base pair in the middle of the title at
// the top, like the pointer of a wheel of fortune. Travelling along the sequence turns it.
//
// The rim is always closed: a linear sequence's last base meets its first, with a line
// where they meet (it stops there when turned; a circular one goes round and round).
//
// The standing wheel can be tilted about its upright and level axes, to be seen at an
// angle or edge-on. It then has a rim's thickness: a face toward the viewer, a face behind,
// and a tread between them.

import type { Camera } from './camera';
import { smoothstep } from './colour';

/** The standing wheel's radius, as a share of the window's shorter side. */
export const WHEEL_FILL = 0.3;
/** The rim starts to curve below the upper width (px per base pair) and is a true circle from the lower. */
const BEND_FROM = 1.2;
const BEND_FULL = 0.6;

export function wheelRadius(visibleWidth: number, height: number): number {
  return WHEEL_FILL * Math.min(visibleWidth, height);
}

/** Base pairs round the whole rim. */
export function rimLength(length: number): number {
  return Math.max(1, length);
}

/** The width zoom at which the whole wheel stands in the window: the widest view there is. */
export function wheelPxPerBp(length: number, visibleWidth: number, height: number): number {
  return (2 * Math.PI * wheelRadius(visibleWidth, height)) / rimLength(length);
}

/** How the standing wheel is turned in space, radians: about the upright axis through its
 * hub (yaw) and about the level one (pitch). 0, 0 is face-on. */
export interface Tilt {
  readonly yaw: number;
  readonly pitch: number;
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
  /** The tilt as drawn: the camera's wherever the rim is a true circle, easing out only as the
   * rim straightens on the way in to the Base pairs level. Zooming the wheel never turns it:
   * a wheel too large to see whole keeps its tilt and is moved so that its top stays in the window. */
  readonly yaw: number;
  readonly pitch: number;
}

/** A point of the wheel, given in its own plane (u right, v down, from the hub; w toward the
 * viewer when face-on), turned by the tilt and seen from a little way off: screen x, y from
 * the hub, and depth toward the viewer. */
export function tiltPoint(u: number, v: number, w: number, yaw: number, pitch: number, rho: number): [number, number, number] {
  if (yaw === 0 && pitch === 0 && w === 0) return [u, v, 0];
  const x1 = u * Math.cos(yaw) + w * Math.sin(yaw);
  const z1 = -u * Math.sin(yaw) + w * Math.cos(yaw);
  const y2 = v * Math.cos(pitch) - z1 * Math.sin(pitch);
  const z2 = v * Math.sin(pitch) + z1 * Math.cos(pitch);
  const q = EYE / (EYE - z2 / rho); // nearer is larger
  return [x1 * q, y2 * q, z2];
}
/** The eye's distance from the hub, in wheel radii. */
const EYE = 5;

/** The wheel for this camera. `midY` is where the axis lies when drawn straight. */
export function wheelFor(cam: Camera, length: number, width: number, height: number, visibleWidth: number, midY: number): Wheel {
  const bend = 1 - smoothstep(BEND_FULL, BEND_FROM, cam.pxPerBp);
  if (bend <= 0) return { bend: 0, k: 0, rho: Infinity, cx: width / 2, cy: Infinity, axisY: midY, standing: 0, yaw: 0, pitch: 0 };
  const R = wheelRadius(visibleWidth, height);
  const k = (bend * 2 * Math.PI) / (rimLength(length) * cam.pxPerBp);
  const rho = 1 / k;
  // The top of the rim rises from the middle of the window as the wheel comes into view, so
  // that the standing wheel is centred.
  const lift = Math.min(1, R * k);
  const y0 = midY + (height / 2 - midY) * bend;
  const axisY = y0 - R * lift;
  const standing = smoothstep(0.5, 0.85, lift);
  const turn = 2 * Math.PI;
  const near = (v: number): number => v - Math.round(v / turn) * turn; // the same view, the short way from face-on
  const yaw = near(cam.tilt?.yaw ?? 0) * bend;
  const pitch = near(cam.tilt?.pitch ?? 0) * bend;
  // Standing, the wheel turns about its hub, in the middle of the window. Larger than the
  // window, it is held by its top instead: where the title's position is read stays put.
  const [tx, ty] = tiltPoint(0, -rho, 0, yaw, pitch, rho);
  const hold = 1 - standing;
  return { bend, k, rho, cx: width / 2 - tx * hold, cy: axisY + rho - (ty + rho) * hold, axisY, standing, yaw, pitch };
}

/** Angle round the wheel from its top, clockwise, of base-pair index i. */
export function rimAngle(w: Wheel, cam: Camera, i: number): number {
  return (i - cam.centre) * cam.pxPerBp * w.k;
}

/** Screen point of index i, `out` px outward from the rim's middle line (negative: toward the
 * hub) and `back` px behind the wheel's face (the rim has thickness). */
export function rimPoint(w: Wheel, cam: Camera, i: number, out: number, back = 0): [number, number] {
  const a = rimAngle(w, cam, i);
  const r = w.rho + out;
  const [x, y] = tiltPoint(r * Math.sin(a), -r * Math.cos(a), -back, w.yaw, w.pitch, w.rho);
  return [w.cx + x, w.cy + y];
}

/** How near the viewer that point is (px; 0 in the plane of the hub when face-on). */
export function rimDepth(w: Wheel, cam: Camera, i: number, out: number, back = 0): number {
  const a = rimAngle(w, cam, i);
  const r = w.rho + out;
  return tiltPoint(r * Math.sin(a), -r * Math.cos(a), -back, w.yaw, w.pitch, w.rho)[2];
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
