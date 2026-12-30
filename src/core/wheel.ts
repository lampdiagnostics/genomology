// The wheel. A sequence is drawn as part of a great wheel whose rim is the whole of it: the
// circle whose circumference is the sequence's length at the present width zoom. Zoomed in,
// that circle is so large that the stretch in view is straight (and above 5 px a base pair
// it is drawn exactly straight). The curve comes in gradually over the zooms below that. Zoomed out, the rim curves, and at the widest view the whole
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
export const WHEEL_FILL = 0.27;
/** The rim starts to curve below the upper width (px per base pair) and is a true circle from
 * the lower, easing evenly over the steps of zoom between. (From 1.2 px a base pair, the owner,
 * 29 Dec 2026, where it was 5: above it the molecule lies straight from edge to edge of the
 * window with its genes straight over it; by 1.2 the ladder has become the blocks, lod.ts.) A short sequence's
 * circle is true a little before its widest view, and its curve starts that much sooner. */
const BEND_FROM = 0.9;
const BEND_FULL = 0.6;
/** The circle is closed from this many times the widest view's width: while it is still too
 * large for its far side to be in the window, so the gap that closes there is never seen (the
 * owner, 30 Dec 2026; it was 1.25, and the gap showed at the bottom of the window). */
/* (3.2, not 2.2: where the wheel is made smaller to leave room for its genes, 2.2 times its
 * radius was within the window's height, and the closing gap came into view at the bottom.) */
export const CLOSED_AT = 3.2;
/* (A little more gradual, the owner again: over half as much zoom again, from 3.3 to 2.2 times
 * the widest view's width; it was a quarter, from 3.2 to 2.56.) */
/* (And closed at once: the owner, later the same night, "close the circle completely at the
 * beginning of the zoom out from straight, before zooming and tipping the circle into the
 * center". The rim goes from straight to a true circle over a quarter more zoom (BEND_FROM /
 * BEND_FULL = 1.25: from 3.2 to 2.56 times the widest view's width), and the closed circle
 * then comes down to the window's size and into its middle.) */
/** The rim's greatest width across, as a share of the standing wheel's radius. */
export const RIM_MAX = 0.3;
const BEND_OCTAVES = Math.log(BEND_FROM / BEND_FULL);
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
  /** How far the standing wheel is turned in its own plane, as drawn, radians clockwise: a quarter
   * turn when it stands whole in the window, so that the place in the title is at its right-hand side. */
  readonly turn: number;
  /** The eye's distance, px, and the depth it is measured from. */
  readonly eye: number;
  readonly z0: number;
  /** Where things are placed from: the point of the wheel that is held still (its hub when it
   * stands in the window, the top of its rim when it is larger than the window; as turned, from
   * the hub), and where on the screen that point is put. Nearer things grow, and farther ones
   * shrink, about that point, so that the stretch in view keeps its shape however large the wheel. */
  /** The most the rim's half-width may be, px: on the wheel the rim is never thicker than
   * RIM_MAX of the standing wheel's radius across, so that it stays a ring, well short of
   * filling the circle. No limit while the molecule is straight; it comes in with the curve. */
  readonly rimMax: number;
  readonly pivotX: number;
  readonly pivotY: number;
  readonly ox: number;
  readonly oy: number;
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
  return w.eye / Math.max(w.eye - (z - w.z0), w.eye * (1 - PAST_GONE));
}

/** A point given in the wheel's own frame (see turnPoint) as it is seen: screen x and y, and depth. */
export function seen(u: number, v: number, w: number, wheel: WheelView): [number, number, number] {
  const [x, y, z] = turnPoint(u, v, w, wheel.yaw, wheel.pitch);
  // Face-on, nothing is drawn larger for being nearer (the owner, 29 Dec 2026: the base pairs
  // of the straight molecule, upright at the Atoms level, leaned every way as the ladder came
  // in, their near ends drawn farther from the middle of the window than their far ends).
  // Distance tells only as the wheel is turned away from face-on, and fully from about 30°.
  // (Face-on it tells only round the curved rim, where the molecule and its genes are solid
  // things with depth: the owner, 30 Dec 2026. Never along the straight molecule.)
  // (Round the curved rim it tells as much however the wheel is turned: turned a little from
  // face-on it used to tell less than face-on, so the depth of things went and came back as a
  // turn began. The owner, 30 Dec 2026. Along a straight molecule it tells only when swung.)
  const q = larger(z, wheel);
  return [wheel.ox + (x - wheel.pivotX) * q, wheel.oy + (y - wheel.pivotY) * q, z];
}
/** How many times its own size a thing at depth z is drawn in this view (see `seen`). */
function larger(z: number, wheel: WheelView): number {
  const faceOnNow = wheel.yaw === 0 && wheel.pitch === 0;
  const told = Math.max(
    faceOnNow ? 0 : smoothstep(0, 0.15, 1 - Math.abs(Math.cos(wheel.yaw))),
    smoothstep(0, 0.3, wheel.bend ?? (faceOnNow ? 0 : 1)),
  );
  return 1 + (nearer(z, wheel) - 1) * told;
}

/** The wheel for this camera. `midY` is where the axis lies when drawn straight. */
/** How far the rim has bent at a width zoom (0 straight … 1 a true circle), for a standing wheel of that radius. */
export function bendFor(pxPerBp: number, length: number, radius: number): number {
  // (The circle is true a little before its widest view, and the rim begins to curve one step
  // of zoom (an octave) before that: the molecule is straight until its circle would be about
  // twice the window, then closes and comes to the middle quickly. The owner, 29 Dec 2026,
  // night: a long sequence's circle was true from 0.6 px a base pair, far larger than the
  // window, and spent most of the zoom out of it.)
  const full = (CLOSED_AT * 2 * Math.PI * radius) / rimLength(length);
  return 1 - smoothstep(0, BEND_OCTAVES, Math.log(Math.max(pxPerBp, 1e-9) / full));
}

/** `radius`: the standing wheel's, where it is not the window's usual share (a wheel made smaller
 * to fit). `homeY`: where its hub stands, where that is not the middle of the window. */
/** From how many times the width at which the wheel stands (px per base pair) it may begin to turn up. */
const RISE_FROM = 8;
export function wheelFor(cam: Camera, length: number, width: number, height: number, visibleWidth: number, midY: number, radius?: number, homeY?: number): Wheel {
  const R = radius ?? wheelRadius(visibleWidth, height);
  const bend = bendFor(cam.pxPerBp, length, R);
  const yaw = cam.yaw ?? 0;
  const eye = EYE * R;
  const from = bendsFrom(length, R);
  if (bend <= 0) return { bend: 0, k: 0, rho: Infinity, cx: width / 2, cy: midY, axisY: midY, standing: 0, yaw, pitch: cam.roll - facingRim(cam.pxPerBp, 0, from), turn: 0, eye, z0: 0, rimMax: Infinity, pivotX: 0, pivotY: 0, ox: width / 2, oy: midY };
  const k = (bend * 2 * Math.PI) / (rimLength(length) * cam.pxPerBp);
  const rho = 1 / k;
  // The place in the middle of the window stays there while the wheel is larger than the
  // window (the owner, 29 Dec 2026); only as the wheel comes to stand does its rim move off
  // the middle, so that the standing wheel is centred.
  const lift = Math.min(1, R * k);
  const y0 = midY + ((homeY ?? height / 2) - midY) * bend;
  // The wheel comes to stand as it comes to fit the window; and, for one much longer than the
  // window, all the way from where the viewer has turned to face its rim (the owner, 29 Dec
  // 2026: widening the view from there turns the whole circle up to fill the window, where
  // the edge-on ring only grew smaller until it nearly fitted).
  const fits = (2 * Math.PI * R) / (0.85 * rimLength(length)); // (px per base pair at which it stands)
  // (Not from farther than RISE_FROM times the width at which it stands: a wheel far larger than
  // the window is held by its top, and turned up from there it would leave the window.)
  const faced = Math.min(from, fits * RISE_FROM);
  // (Evenly with the zoom, so that it begins to turn as soon as the view widens from there.)
  const rising = fits < faced ? Math.max(0, Math.min(1, Math.log(faced / Math.max(cam.pxPerBp, 1e-9)) / Math.log(faced / fits))) : 0;
  const standing = Math.max(smoothstep(0.5, 0.85, lift), rising);
  // (The place looked at goes up as the circle comes to stand under it: it ends at the top of the standing wheel.)
  // (Early: it is there by two fifths of the way to standing, while the circle is still far
  // larger than the window, so that the rest of the circle comes up into the window under it
  // as it shrinks, and is whole in the middle of the window sooner. The owner, 29 Dec 2026:
  // the top stayed in the middle until the circle nearly fitted, most of it out of the window below.)
  const risen = TIPS ? lift * standing : Math.max(lift * standing, smoothstep(0, 0.4, standing) * Math.min(1, lift * 4));
  const axisY = y0 - R * risen * Math.cos(facingRim(cam.pxPerBp, 1, from));
  const pitch = cam.roll - facingRim(cam.pxPerBp, standing, from);
  const turn = quarterTurn(standing);
  // Standing, the wheel turns about its hub, in the middle of the window. Larger than the
  // window, it is held by its top instead: the base pair in the title stays put, at its own size.
  const hold = 1 - standing;
  const top = turnPoint(0, -rho, 0, yaw, pitch);
  const z0 = top[2] * (TIPS ? 1 : hold);
  const pivotX = top[0] * hold;
  const pivotY = top[1] * hold;
  const ox = width / 2;
  // (Its hub, as the wheel would lie with no turn of the camera's own: so that standing, however turned, it is about the middle of the window.)
  const oy = axisY + rho * Math.cos(facingRim(cam.pxPerBp, standing, from)) * (1 - hold);
  const q = nearer(0, { eye, z0 }); // (the hub, for cx and cy)
  return { bend, k, rho, cx: ox - pivotX * q, cy: oy - pivotY * q, axisY, standing, yaw, pitch, turn, eye, z0, rimMax: ((RIM_MAX / 2) * R) / (bend * bend * bend), pivotX, pivotY, ox, oy };
}

/** Angle round the wheel from its top, clockwise, of base-pair index i (0 when straight). */
export function rimAngle(w: Wheel, cam: Camera, i: number): number {
  return (i - cam.centre) * cam.pxPerBp * w.k;
}

/** Screen x, y and depth of index i, `out` px outward and `back` px behind (see rimPoint). */
export function rimPlace(w: Wheel, cam: Camera, i: number, out: number, back: number): [number, number, number] {
  if (w.k === 0) return seen((i - cam.centre) * cam.pxPerBp, -out, -back, w);
  const a = rimAngle(w, cam, i);
  const r = w.rho + out;
  return seen(r * Math.sin(a), -r * Math.cos(a), -back, w);
}

/** Screen point of index i, `out` px outward from the molecule's middle line (up, when
 * straight; negative: toward the hub) and `back` px behind its face. */
export function rimPoint(w: Wheel, cam: Camera, i: number, out: number, back = 0): [number, number] {
  const p = rimPlace(w, cam, i, out, back);
  return [p[0], p[1]];
}

/** How many times its own size what is at that point is drawn, for being nearer the viewer or farther. */
export function rimLarger(w: Wheel, cam: Camera, i: number, out: number, back = 0): number {
  return larger(rimPlace(w, cam, i, out, back)[2], w);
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
    // (Never less than what is across the window face-on: a long sequence is still straight
    // when thousands of base pairs are across it, and only its middle 3,000 were drawn. The
    // owner, 30 Dec 2026, of lambda: "only a small block of sequence remains visible".)
    const reach = Math.min((width / 2 + 80) / (cam.pxPerBp * across), Math.max(1500, (width / 2 + 80) / cam.pxPerBp));
    return [cam.centre - reach, cam.centre + reach];
  }
  if (w.rho < 2 * Math.max(width, height)) {
    // The far side of the wheel may be in view: all of it, once.
    return circular ? [cam.centre - length / 2, cam.centre + length / 2] : [0, length];
  }
  const reach = (Math.asin(Math.min(1, (width / 2 + 80) / (w.rho * across))) * w.rho) / cam.pxPerBp;
  return [cam.centre - reach, cam.centre + reach];
}

// ---------------------------------------------------------------------------------------
// Looking along the rim. Swung round, a wheel larger than the window (or the straight molecule)
// comes toward the viewer and goes past them. What is near is drawn large, as near things are,
// and is not thinned for being near (the owner, 17 Dec 2026): only what has gone past the
// viewer is not drawn. That is the one break there is in the circle. A wheel that is all in
// front of the viewer is whole from every side, its forward edge in front.
//
// The far side is never stopped short: it goes on until it leaves the window or is lost in
// the distance (farFade).

/** How nearly the view runs along the molecule at the title's position: 0 side-on, 1 head-on. */
export function headOn(yaw: number, pitch: number): number {
  return Math.abs(Math.sin(yaw) * Math.cos(pitch));
}

/** How nearly the wheel's face is turned to the viewer: 1 face-on, 0 edge-on. */
export function faceOn(yaw: number, pitch: number): number {
  return Math.abs(Math.cos(yaw) * Math.cos(pitch));
}

/** Where the genes float (the owner, 17 Dec 2026): off the rim's outer and inner edges while the
 * wheel's face can be seen (0), and off its two faces, beside it, once it is seen from the edge
 * (1), where bars over the rim would stand between the viewer and the rim. They swing round
 * from the one to the other between 50° and 65° from face-on, and back as soon as the view
 * comes back: a function of the view alone. */
export function genesBeside(yaw: number, pitch: number): number {
  return 1 - smoothstep(Math.cos((65 * Math.PI) / 180), Math.cos((50 * Math.PI) / 180), faceOn(yaw, pitch));
}

/** Going past the viewer. A thing is drawn larger the nearer it is, without limit as it
 * reaches where the viewer stands; `nearer` stops at NEAR_MOST times its size, which is
 * 1 − 1/NEAR_MOST of the way there. Over the last of that way (from PAST_FROM of it) a thing
 * thins, and at PAST_GONE and beyond, level with the viewer or behind them, it is not drawn. */
export const PAST_FROM = 0.78;
export const PAST_GONE = 0.85;

/** How much of what is `z` px nearer than the reference depth is drawn: 1 in front of the viewer, 0 once it has gone past them. */
export function notPast(z: number, w: Pick<Wheel, 'eye' | 'z0'>): number {
  return 1 - smoothstep(PAST_FROM, PAST_GONE, (z - w.z0) / w.eye);
}

/** How much of what is at index i is drawn (notPast): 1 everywhere, seen face-on. */
export function rimInFront(w: Wheel, cam: Camera, i: number): number {
  if (w.yaw === 0 && w.pitch === 0) return 1;
  return notPast(rimPlace(w, cam, i, 0, 0)[2], w);
}

/** Lost in the distance: a thing drawn at under FAR_FADE of its size thins, and under FAR_GONE
 * of it is not drawn, so a long straight molecule going away closes on a point and is gone
 * there, with no end to be seen. */
export const FAR_FADE = 0.1;
export const FAR_GONE = 0.03;
export function farFade(scale: number): number {
  return smoothstep(FAR_GONE, FAR_FADE, scale);
}

/** How large what is at index i is drawn, for its distance: 1 at the title's position when the
 * wheel is held by its top (and everywhere, seen face-on). */
export function rimScale(w: Wheel, cam: Camera, i: number): number {
  if (w.yaw === 0 && w.pitch === 0) return 1;
  return nearer(rimPlace(w, cam, i, 0, 0)[2], w);
}

/** Which way along the sequence, from the title's position, goes away from the viewer: rising indices (1) or falling (−1). */
export function awayAlong(w: Pick<Wheel, 'yaw' | 'pitch'>): 1 | -1 {
  return Math.sin(w.yaw) * Math.cos(w.pitch) < 0 ? -1 : 1;
}

/** How far along the sequence (base pairs from the title's position, on the side going away
 * from the viewer) the rim can be seen: to where it leaves the window (x0 … x1, y0 … y1, with
 * room for what floats off it) for the last time, or is lost in the distance; round a wheel, to
 * its foot at the most. Found by stepping along it, in steps that lengthen with the distance. */
export function rimFarReach(w: Wheel, cam: Camera, x0: number, y0: number, x1: number, y1: number): number {
  if (w.yaw === 0 && w.pitch === 0) return 0;
  const p = Math.abs(cam.pxPerBp);
  const away = awayAlong(w);
  const most = w.k > 0 ? Math.PI * w.rho : 120_000;
  const room = 120;
  let last = 0;
  let s = 0;
  for (let n = 0; n < 2000 && s <= most; n++) {
    const [x, y, z] = rimPlace(w, cam, cam.centre + (away * s) / p, 0, 0);
    const scale = nearer(z, w);
    if (scale >= FAR_GONE && x > x0 - room && x < x1 + room && y > y0 - room && y < y1 + room) last = s;
    else if (w.k === 0 && scale < FAR_GONE) break;
    s += Math.max(12, 0.03 * s);
  }
  return Math.min(most, last + Math.max(12, 0.03 * last)) / p;
}

/** What is needed to find a place on the wheel as it is drawn. */
export type WheelView = Pick<Wheel, 'rho' | 'yaw' | 'pitch' | 'eye' | 'z0' | 'pivotX' | 'pivotY' | 'ox' | 'oy'> & { readonly bend?: number };

/** Zooming out (the owner, 29 Dec 2026). As the molecule bends, the viewer comes to face its rim:
 * the wheel is tipped until it is seen from its own plane exactly, at a right angle (head-on:
 * only its leading edge is seen, and that hides the rest of the circle behind it; it was 84°,
 * which showed the far side in the distance), so that the place in the
 * middle of the window stays there, nearest the viewer, and the rest curves away into the
 * distance on both sides. The tip comes in between these widths, px per base pair (the higher is
 * where the amino acids' rows have gone), and goes again as the whole wheel comes to stand in
 * the window; as it goes, the wheel turns a quarter in its own plane, so that the place set out
 * from is at its right-hand side. */
/* (The owner, 29 Dec 2026, last of all: the molecule stays straight until it is drawn as blocks
 * and its genes' names are read; then it becomes round as the whole circle tips upward to fill
 * the window, and the place looked at simply goes down to 6 o'clock. So: while it is still
 * straight it is rolled a quarter about its own length (which is not seen: it looks the same,
 * and what rides on it stays over it); from where it begins to curve it is therefore a hoop
 * seen from its edge, lying away into the distance; and as it comes to stand it is tipped on
 * through a second quarter, its far side rising, until it faces the viewer with that place
 * at the bottom. No quarter turn in its own plane follows.) */
export const FACE_RIM = Math.PI / 2;
const TIPS: boolean = false;
/** Over how much of the zoom above where it begins to curve the straight molecule is rolled: this many times. */
const ROLL_OVER = 1.4;
/** How far the wheel is tipped at a width zoom: `from` is where it begins to curve, px per base pair. */
export function facingRim(pxPerBp: number, standing: number, from = BEND_FROM): number {
  // (Not now: the owner, 29 Dec 2026, last of all. The molecule curves in the plane of the
  // window, its ends going down, and the place looked at is at the top of the standing circle,
  // with the 5′ genes, which are over the straight molecule, outside it. The tip is nothing;
  // TIPS true has it back.)
  if (!TIPS) return 0;
  const rolled = 1 - smoothstep(Math.log(from), Math.log(from * ROLL_OVER), Math.log(Math.max(pxPerBp, 1e-9)));
  return FACE_RIM * (rolled + Math.max(0, Math.min(1, standing)));
}
/** Where a sequence's rim begins to curve, px per base pair (see bendFor). */
export function bendsFrom(length: number, radius: number): number {
  return (((CLOSED_AT * 2 * Math.PI * radius) / rimLength(length)) * BEND_FROM) / BEND_FULL;
}
/** Coming to stand, the wheel does one thing at a time, each a turn a real wheel could make
 * before a real viewer (the owner, 29 Dec 2026: no skewing): first it is tipped up to face the
 * viewer (over this share of its coming to stand), and only then, face-on, does it turn a
 * quarter in its own plane. (The two together were a slanted ellipse rolling as it opened.) */
export function quarterTurn(_standing: number): number {
  return 0;
}

/** How the rim moves across the screen for each radian the wheel turns (px), at the point of
 * the rim nearest screen point (x, y); or, with no point given, at the point of the rim
 * nearest the viewer (the top, when the wheel is seen face-on). A drag, a swipe on the rim or an arrow
 * key along that line turns the wheel; one across it does not. */
export function rimTangent(w: WheelView, x?: number, y?: number): { tx: number; ty: number; away: number } {
  const at = (a: number): [number, number, number] => seen(w.rho * Math.sin(a), -w.rho * Math.cos(a), 0, w);
  let best = 0;
  let bestScore = Infinity;
  for (let k = 0; k < 240; k++) {
    const a = (k / 240) * 2 * Math.PI;
    const [px, py, pz] = at(a);
    // Nearest the point (and, of two as near, the one on the near side); or simply nearest the viewer.
    const score = x === undefined || y === undefined ? -pz : Math.hypot(px - x, py - y) - pz * 0.15;
    if (score < bestScore - 1e-9) {
      bestScore = score;
      best = a;
    }
  }
  const p0 = at(best - 0.01);
  const p1 = at(best + 0.01);
  const pb = at(best);
  // (`away`: how far the point given is from the rim's middle line there, px.)
  return { tx: (p1[0] - p0[0]) / 0.02, ty: (p1[1] - p0[1]) / 0.02, away: x === undefined || y === undefined ? 0 : Math.hypot(pb[0] - x, pb[1] - y) };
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
