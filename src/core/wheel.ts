// The wheel. A sequence is drawn as part of a great wheel whose rim is the whole of it: the
// circle whose circumference is the sequence's length at the present width zoom. Zoomed in,
// that circle is so large that the stretch in view is straight (and above 1.2 px a base pair
// it is drawn exactly straight). Zoomed out, the rim curves, and at the widest view the whole
// wheel stands in the window, the base pair in the title at the top, like the pointer of a
// wheel of fortune. Travelling along the sequence turns it.
//
// The rim is always closed: a linear sequence's last base meets its first, with a line
// where they meet (it stops there when turned; a circular one goes round and round).
//
// One direction of view serves every zoom. The camera's yaw (about the upright axis) and
// roll (about the level one) turn the standing wheel about its hub; zoomed in, the same two
// angles are the molecule swung end-on and turned about its own axis, because the stretch at
// the top of the wheel lies level. So zooming in or out never changes which way you look.
// A wheel larger than the window is held by its top, where the title's position is read.
//
// Everything below the Atoms level is placed with rimPoint(index, outward, behind), whether
// the rim is curved or straight.

import type { Camera } from './camera';
import { smoothstep } from './colour';

/** The standing wheel's radius, as a share of the window's shorter side. */
export const WHEEL_FILL = 0.3;
/** The rim starts to curve below the upper width (px per base pair) and is a true circle from the lower. */
const BEND_FROM = 1.2;
const BEND_FULL = 0.6;
/** The eye's distance from what is in the middle of the window, in standing-wheel radii: nearer things are drawn larger. */
const EYE = 5;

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

export interface Wheel {
  /** 0: drawn straight. 1: a true circle. Between: the rim's curve easing in. */
  readonly bend: number;
  /** Curvature, 1/px (0 when straight). */
  readonly k: number;
  /** Radius of the rim's middle line, px (Infinity when straight). */
  readonly rho: number;
  /** The wheel's centre on screen (when straight: cx is the middle of the window, cy is not used). */
  readonly cx: number;
  readonly cy: number;
  /** Screen y of the molecule's axis at the middle of the window (the top of the wheel), face-on. */
  readonly axisY: number;
  /** 0 … 1: how nearly the whole wheel is in the window (1 at the widest view). */
  readonly standing: number;
  /** Which way it is seen: the camera's yaw and roll. */
  readonly yaw: number;
  readonly pitch: number;
  /** The eye's distance, px, and the depth it is measured from. */
  readonly eye: number;
  readonly z0: number;
}

/** A point given in the wheel's own frame (u right, v down, w toward the viewer when face-on;
 * from the hub, or from the middle of the window when straight), turned by yaw and pitch:
 * across, down and toward the viewer. */
export function turnPoint(u: number, v: number, w: number, yaw: number, pitch: number): [number, number, number] {
  if (yaw === 0 && pitch === 0) return [u, v, w];
  // (Thousands of points a frame are turned by the same two angles: their sines and cosines are kept.)
  if (yaw !== kept.yaw || pitch !== kept.pitch) kept = { yaw, pitch, cy: Math.cos(yaw), sy: Math.sin(yaw), cp: Math.cos(pitch), sp: Math.sin(pitch) };
  const x1 = u * kept.cy + w * kept.sy;
  const z1 = -u * kept.sy + w * kept.cy;
  return [x1, v * kept.cp - z1 * kept.sp, v * kept.sp + z1 * kept.cp];
}
let kept = { yaw: 0, pitch: 0, cy: 1, sy: 0, cp: 1, sp: 0 };

/** How much larger a thing `z` px nearer than the reference depth is drawn. */
function nearer(z: number, w: Pick<Wheel, 'eye' | 'z0'>): number {
  return w.eye / Math.max(w.eye - (z - w.z0), w.eye * 0.15);
}

/** That point as seen: screen x and y from the wheel's centre (or the window's middle), and depth. */
export function tiltPoint(u: number, v: number, w: number, wheel: Pick<Wheel, 'yaw' | 'pitch' | 'eye' | 'z0'>): [number, number, number] {
  const [x, y, z] = turnPoint(u, v, w, wheel.yaw, wheel.pitch);
  if (wheel.yaw === 0 && wheel.pitch === 0 && w === 0) return [x, y, z];
  const q = nearer(z, wheel);
  return [x * q, y * q, z];
}

/** The wheel for this camera. `midY` is where the axis lies when drawn straight. */
export function wheelFor(cam: Camera, length: number, width: number, height: number, visibleWidth: number, midY: number): Wheel {
  const bend = 1 - smoothstep(BEND_FULL, BEND_FROM, cam.pxPerBp);
  const R = wheelRadius(visibleWidth, height);
  const yaw = cam.yaw ?? 0;
  const pitch = cam.roll;
  const eye = EYE * R;
  if (bend <= 0) return { bend: 0, k: 0, rho: Infinity, cx: width / 2, cy: midY, axisY: midY, standing: 0, yaw, pitch, eye, z0: 0 };
  const k = (bend * 2 * Math.PI) / (rimLength(length) * cam.pxPerBp);
  const rho = 1 / k;
  // The top of the rim rises from the middle of the window as the wheel comes into view, so
  // that the standing wheel is centred.
  const lift = Math.min(1, R * k);
  const y0 = midY + (height / 2 - midY) * bend;
  const axisY = y0 - R * lift;
  const standing = smoothstep(0.5, 0.85, lift);
  // Standing, the wheel turns about its hub, in the middle of the window. Larger than the
  // window, it is held by its top instead: the base pair in the title stays put, at its own size.
  const hold = 1 - standing;
  const top = turnPoint(0, -rho, 0, yaw, pitch);
  const z0 = top[2] * hold;
  const q = nearer(top[2], { eye, z0 });
  return { bend, k, rho, cx: width / 2 - top[0] * q * hold, cy: axisY + rho - (top[1] * q + rho) * hold, axisY, standing, yaw, pitch, eye, z0 };
}

/** Angle round the wheel from its top, clockwise, of base-pair index i (0 when straight). */
export function rimAngle(w: Wheel, cam: Camera, i: number): number {
  return (i - cam.centre) * cam.pxPerBp * w.k;
}

/** Screen x, y and depth of index i, `out` px outward and `back` px behind (see rimPoint). */
export function rimPlace(w: Wheel, cam: Camera, i: number, out: number, back: number): [number, number, number] {
  if (w.k === 0) {
    const [x, y, z] = tiltPoint((i - cam.centre) * cam.pxPerBp, -out, -back, w);
    return [w.cx + x, w.axisY + y, z];
  }
  const a = rimAngle(w, cam, i);
  const r = w.rho + out;
  const [x, y, z] = tiltPoint(r * Math.sin(a), -r * Math.cos(a), -back, w);
  return [w.cx + x, w.cy + y, z];
}

/** Screen point of index i, `out` px outward from the molecule's middle line (up, when
 * straight; negative: toward the hub) and `back` px behind its face. */
export function rimPoint(w: Wheel, cam: Camera, i: number, out: number, back = 0): [number, number] {
  const p = rimPlace(w, cam, i, out, back);
  return [p[0], p[1]];
}

/** How near the viewer that point is, px. */
export function rimDepth(w: Wheel, cam: Camera, i: number, out: number, back = 0): number {
  return rimPlace(w, cam, i, out, back)[2];
}

/** The stretch of the sequence (unwrapped indices) that can be in the window. */
export function rimRange(w: Wheel, cam: Camera, length: number, circular: boolean, width: number, height: number): [number, number] {
  // Seen at an angle, more of it fits across the window.
  const across = Math.max(Math.abs(Math.cos(w.yaw)), 0.15);
  if (w.k === 0) {
    const reach = Math.min((width / 2 + 80) / (cam.pxPerBp * across), 1500);
    return [cam.centre - reach, cam.centre + reach];
  }
  if (w.rho < 2 * Math.max(width, height)) {
    // The far side of the wheel may be in view: all of it, once.
    return circular ? [cam.centre - length / 2, cam.centre + length / 2] : [0, length];
  }
  const reach = (Math.asin(Math.min(1, (width / 2 + 80) / (w.rho * across))) * w.rho) / cam.pxPerBp;
  return [cam.centre - reach, cam.centre + reach];
}

/** What is needed to find a place on the wheel as it is drawn. */
export type WheelView = Pick<Wheel, 'cx' | 'cy' | 'rho' | 'yaw' | 'pitch' | 'eye' | 'z0'>;

/** How the rim moves across the screen for each radian the wheel turns (px), at the point of
 * the rim nearest screen point (x, y); or, with no point given, at the point of the rim
 * nearest the viewer (the top, when the wheel is seen face-on). A drag, a swipe or an arrow
 * key along that line turns the wheel; one across it does not. */
export function rimTangent(w: WheelView, x?: number, y?: number): { tx: number; ty: number } {
  const at = (a: number): [number, number, number] => tiltPoint(w.rho * Math.sin(a), -w.rho * Math.cos(a), 0, w);
  let best = 0;
  let bestScore = Infinity;
  for (let k = 0; k < 240; k++) {
    const a = (k / 240) * 2 * Math.PI;
    const [px, py, pz] = at(a);
    // Nearest the point (and, of two as near, the one on the near side); or simply nearest the viewer.
    const score = x === undefined || y === undefined ? -pz : Math.hypot(w.cx + px - x, w.cy + py - y) - pz * 0.15;
    if (score < bestScore - 1e-9) {
      bestScore = score;
      best = a;
    }
  }
  const p0 = at(best - 0.01);
  const p1 = at(best + 0.01);
  return { tx: (p1[0] - p0[0]) / 0.02, ty: (p1[1] - p0[1]) / 0.02 };
}

/** The turn of the wheel (radians) that moves the rim (dx, dy) px across the screen along a tangent. */
export function turnFor(t: { tx: number; ty: number }, dx: number, dy: number): number {
  const len2 = t.tx * t.tx + t.ty * t.ty;
  return len2 < 1e-9 ? 0 : (dx * t.tx + dy * t.ty) / len2;
}

/** Whether screen point (x, y) lies on the stretch of rim between angles a0 and a1 and radii rIn and rOut (a wheel seen face-on). */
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
