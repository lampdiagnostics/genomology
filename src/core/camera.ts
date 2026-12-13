// The window onto the molecule. The helix lies across the window; the camera says which
// base pair is in the middle, how far apart base pairs are (width zoom), how tall the
// molecule is drawn (height zoom) and how it is turned about its own axis (roll).

import { OUTER_RADIUS, RISE } from './helix';

export interface Camera {
  /** Base-pair index (fractional) at the middle of the window. Never wrapped: a circular
   * sequence keeps counting as it goes round, so motion stays smooth across the origin. */
  readonly centre: number;
  /** Width zoom: screen pixels between neighbouring base pairs. */
  readonly pxPerBp: number;
  /** Height zoom: screen pixels per Å across the axis. */
  readonly pxPerAng: number;
  /** Turn about the molecule's own (level) axis, radians. Zoomed right out, the same angle
   * tips the wheel about its level axis (wheel.ts): one direction of view at every zoom. */
  readonly roll: number;
  /** Swing about the upright line through the middle of the window, radians, any angle:
   * 0 is side-on, a quarter turn either way is end-on, half a turn is side-on from behind
   * (the sequence then reads right to left). Zoomed right out it turns the wheel about its
   * upright axis. */
  readonly yaw?: number;
}

export const MAX_PX_PER_BP = 160;
export const MIN_PX_PER_ANG = 0.6;
export const MAX_PX_PER_ANG = 60;

/** Screen x of base pair `bp` (fractional) in a window `width` pixels wide. Subtract first. */
export function bpToX(cam: Camera, bp: number, width: number): number {
  return width / 2 + (bp - cam.centre) * cam.pxPerBp;
}

export function xToBp(cam: Camera, x: number, width: number): number {
  return cam.centre + (x - width / 2) / cam.pxPerBp;
}

/** The smallest width zoom: a linear sequence fits the window; a circular one fits three
 * times, so it is seen going round. */
export function minPxPerBp(length: number, circular: boolean, width: number): number {
  return (circular ? width / 3 : width * 0.9) / Math.max(1, length);
}

/** Zoom the width by `factor`, keeping the base pair under screen x where it is. */
export function zoomWidthAbout(cam: Camera, factor: number, x: number, width: number, minPx: number): Camera {
  const pxPerBp = clamp(cam.pxPerBp * factor, minPx, MAX_PX_PER_BP);
  const anchor = xToBp(cam, x, width);
  const centre = anchor - (x - width / 2) / pxPerBp;
  return { ...cam, pxPerBp, centre };
}

export function zoomHeight(cam: Camera, factor: number): Camera {
  return { ...cam, pxPerAng: clamp(cam.pxPerAng * factor, MIN_PX_PER_ANG, MAX_PX_PER_ANG) };
}

/** The height zoom that draws the molecule in its true proportions at this width zoom
 * (one Å across the axis as long as one Å along it), within the window. */
export function trueShapePxPerAng(cam: Camera, windowHeight: number): number {
  const fit = (windowHeight * 0.42) / OUTER_RADIUS;
  return clamp(Math.min(cam.pxPerBp / RISE, fit), MIN_PX_PER_ANG, MAX_PX_PER_ANG);
}

/** Vertical stretch relative to true proportions (1 = true shape). */
export function stretch(cam: Camera): number {
  return cam.pxPerAng / (cam.pxPerBp / RISE);
}

/** A linear sequence keeps its middle on the molecule; a circular one goes on for ever. */
export function clampCentre(centre: number, length: number, circular: boolean): number {
  return circular ? centre : clamp(centre, 0, Math.max(0, length - 1));
}

export function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}
