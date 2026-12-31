// The view's controller: where the window is on the sequence, its zooms and roll, motion,
// and the flights and tweens between views. The canvas asks it for a camera every frame;
// the boxes call its methods.

import { clamp, clampCentre, trueShapePxPerAng, MAX_PX_PER_ANG, MAX_PX_PER_BP, MIN_PX_PER_ANG, type Camera } from '../core/camera';
import { centreAt, ease, flight, flightSeconds, reanchor, type Flight, type Motion } from '../core/motion';
import { blendPose, nearestLap, type Pose } from '../core/path';
import { CLOSED_AT, spinAt, wheelPxPerBp } from '../core/wheel';

interface Tween { from: number; to: number; t0: number; dur: number }

const reducedMotion = (): boolean =>
  typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The most the magnifier enlarges. */
export const MAX_MAG = 12;

/** The farthest the viewer can back away: the whole wheel an eighth of its size in the widest view. */
export const MOST_AWAY = 8;
/** The nearest the viewer can fly: the picture eight times its size. */
export const MOST_NEAR = 1 / 8;
/** How many times faster the width zoom goes between where the circle closes and the widest view. */
const CLOSING_FAST = 3.5;
/** Round the circle, how near the viewer may come: the picture is not left drawn more than
 * 1/NEAR_WHEEL times its size. (Nearer than that one was up against the circle, or inside it.) */
export const NEAR_WHEEL = 0.5;

/** A view as it stands: the place, the zooms, the turn, where the picture is in the window, and how it is moving. */
export interface HomeView { centre: number; pxPerBp: number; pxPerAng: number; roll: number; yaw: number; panX: number; panY: number; away: number; speed: number; playing: boolean }

export class ViewController {
  motion: Motion;
  pxPerBp: number;
  pxPerAng: number;
  roll = 0;
  width = 1000;
  height = 800;
  /** Width of the part of the window that shows the molecule (the round window's diameter). */
  visibleWidth = 1000;
  /** The picture's scale in the window (1 or less): the whole of it drawn that much smaller where
   * it would not otherwise fit (core fitFor). width and height above are the picture's own, the
   * window's divided by this. Set by the canvas each frame. */
  fit = 1;
  /** The standing wheel's radius in the picture, where it has been made smaller to fit (null: the usual share of the window). Set by the canvas each frame. */
  wheelRadius: number | null = null;
  /** Opened as a whole wheel: the canvas sets the widest view once it knows the wheel's size. */
  wholeAtStart = false;
  /** The magnifier: the whole picture drawn `mag` times larger, as through a glass, moved by
   * (magX, magY) px so that the part wanted is in the window. It changes nothing about what
   * is drawn (the level of detail, the view, the position): only how large it is shown. */
  /** The greatest height (px per ångström) in the present view: on the wheel, what makes the rim its thickest. Set by the canvas each frame. */
  heightCap = Infinity;
  mag = 1;
  /** Flying sideways and up or down: the picture moved this many px across the window (before the magnifier). */
  panX = 0;
  panY = 0;
  /** Where the pointer last was over the picture (window px), if it has been. */
  pointer: [number, number] | null = null;
  magX = 0;
  magY = 0;
  /** How many times farther off the viewer is than where the picture is drawn at its own size (1: there; over 1: backed away, the picture smaller; under 1: flown nearer, the picture larger). */
  away = 1;
  /** The closest width zoom: the opening view's (the owner, 29 Dec 2026: the molecule as it opens is never stretched; nothing zooms in past it). */
  maxPx = MAX_PX_PER_BP;
  private fl: { f: Flight; t0: number; dur: number; toPx: number; toCentre: number } | null = null;
  private heightTw: Tween | null = null;
  /** A path's flight to a point: all that is not the place or the width zoom, blended over the flight's own time. */
  private poseTw: { from: Pose; to: Pose; t0: number; dur: number } | null = null;
  private rollTw: Tween | null = null;
  /** Swing about the upright axis (Atoms level), any angle: 0 side-on, a quarter turn end-on, half a turn from behind. */
  yaw = 0;
  private yawTw: Tween | null = null;
  /** The wheel let go with a flick: where it was, how fast, when; and whether it was moving on its own before. */
  private spin: { c0: number; v0: number; t0: number; resume: boolean } | null = null;
  private listeners = new Set<() => void>();

  constructor(readonly length: number, readonly circular: boolean, opts: { centre: number; pxPerBp: number; pxPerAng: number; speed: number }) {
    this.motion = { anchor: opts.centre, anchorMs: performance.now(), speed: opts.speed, playing: true };
    this.pxPerBp = opts.pxPerBp;
    this.pxPerAng = opts.pxPerAng;
  }

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
  private changed(): void {
    for (const fn of this.listeners) fn();
  }

  /** Magnify by `factor` about window point (x, y), which stays where it is. Never below 1:1,
   * and never so that the picture leaves a gap at the window's edge. */
  magnifyAbout(factor: number, x: number, y: number): void {
    const to = clamp(this.mag * factor, 1, MAX_MAG);
    const ux = (x - this.magX) / this.mag;
    const uy = (y - this.magY) / this.mag;
    this.mag = to < 1.004 ? 1 : to;
    this.magX = clamp(x - ux * this.mag, this.width * (1 - this.mag), 0);
    this.magY = clamp(y - uy * this.mag, this.height * (1 - this.mag), 0);
    this.changed();
  }
  /** Fly: move the viewer (dx, dy) px right and down, so the picture moves the other way. Not
   * beyond a window and a half sideways, or a window and a fifth up or down. */
  flyBy(dx: number, dy: number): void {
    this.panX = this.withinX(this.panX - dx);
    this.panY = this.withinY(this.panY - dy);
    this.changed();
  }
  /** Fly nearer (factor above 1) or farther: the viewer moves, toward what is in the middle of
   * the window or back from it, and the picture is drawn larger or smaller as it is. Nothing
   * about what is drawn changes: not the width zoom, the level of detail, or how far the
   * molecule is bent into a wheel (the owner, 29 Dec 2026: W and S fly; they do not zoom). */
  flyNear(factor: number, farthest = MOST_AWAY, nearest = MOST_NEAR): void {
    // (`farthest`: how far back there is anything to see from; never nearer than where the viewer is.
    // `nearest`: how near they may come; never farther than where they are.)
    const to = clamp(this.away / factor, Math.min(nearest, this.away), Math.max(farthest, this.away));
    if (to === this.away) return;
    // (What is in the middle of the window stays there: the picture is drawn `away` times
    // smaller about the middle, then moved by the pan.)
    const k = this.away / to;
    this.away = to;
    this.panX = this.withinX(this.panX * k);
    this.panY = this.withinY(this.panY * k);
    this.changed();
  }
  /** The viewer is put back out to `nearest` if they are nearer than that: a share of the way
   * each call, so that pressing in against it gives a little and letting go comes back out
   * (the owner, 30 Dec 2026: one could fly up to the circle and into it). True while still on the way. */
  bounceOut(nearest: number, dt: number): boolean {
    if (this.away >= nearest) return false;
    const to = nearest + (this.away - nearest) * Math.exp(-dt / 0.14);
    const next = nearest - to < 0.002 ? nearest : to;
    const k = this.away / next;
    this.away = next;
    this.panX = this.withinX(this.panX * k);
    this.panY = this.withinY(this.panY * k);
    this.changed();
    return next < nearest;
  }
  /** How far the picture may be moved aside: a window and a half sideways, a window and a fifth
   * up or down, and as many times more as it is drawn larger. */
  private withinX(x: number): number {
    const most = 1.5 * this.width * Math.max(1, 1 / this.away);
    return clamp(x, Math.max(-most, this.panBox?.minX ?? -most), Math.min(most, this.panBox?.maxX ?? most));
  }
  private withinY(y: number): number {
    const most = 1.2 * this.height * Math.max(1, 1 / this.away);
    return clamp(y, Math.max(-most, this.panBox?.minY ?? -most), Math.min(most, this.panBox?.maxY ?? most));
  }
  /** How far the picture may be moved, as the last frame drawn reckoned it (render.ts): it is
   * never moved right out of the window. Given each frame; a picture found outside is brought back in. */
  panBox: { minX: number; maxX: number; minY: number; maxY: number } | null = null;
  keepInWindow(box: { minX: number; maxX: number; minY: number; maxY: number }): void {
    this.panBox = box;
    if (this.poseTw) return; // (a flight to a place is on its way: it lands where it was sent)
    this.panX = clamp(this.panX, box.minX, box.maxX);
    this.panY = clamp(this.panY, box.minY, box.maxY);
  }
  magnifyReset(): void {
    this.mag = 1;
    this.magX = 0;
    this.magY = 0;
    this.changed();
  }
  /** The place in the picture as drawn at 1:1 that is under window point (x, y). */
  toPicture(x: number, y: number): [number, number] {
    // (The picture is drawn `fit` times its size, into a window that many times smaller; backed
    // away, it is drawn `away` times smaller about the middle of that window.)
    return [
      this.width / 2 + ((x / this.fit - this.magX) / this.mag - this.panX - this.width / 2) * this.away,
      this.height / 2 + ((y / this.fit - this.magY) / this.mag - this.panY - this.height / 2) * this.away,
    ];
  }

  /** The widest view: the whole sequence as a wheel standing in the window. */
  get minPx(): number {
    return this.wheelRadius !== null ? (2 * Math.PI * this.wheelRadius) / Math.max(1, this.length) : wheelPxPerBp(this.length, this.visibleWidth, this.height);
  }

  /** The camera now, advancing any flight or tween. */
  camera(now = performance.now()): Camera {
    let centre: number;
    if (this.fl) {
      const t = (now - this.fl.t0) / this.fl.dur;
      if (t >= 1) {
        this.pxPerBp = this.fl.toPx;
        centre = this.fl.toCentre;
        this.motion = reanchor(this.motion, now, centre);
        this.fl = null;
        this.changed();
      } else {
        const v = this.fl.f.at(ease(t));
        centre = v.centre;
        this.pxPerBp = this.width / v.span;
      }
    } else if (this.spin) {
      // Spinning down: a function of the time since it was let go.
      const s = spinAt(this.spin.c0, this.spin.v0, (now - this.spin.t0) / 1000);
      centre = clampCentre(s.centre, this.length, this.circular);
      if (Math.abs(s.speed) * this.pxPerBp < 6 || centre !== s.centre) {
        this.motion = reanchor(this.motion, now, centre, { playing: this.spin.resume });
        this.spin = null;
        this.changed();
      }
    } else {
      const st = centreAt(this.motion, now, this.length, this.circular);
      centre = st.centre;
      if (st.ended) {
        this.motion = reanchor(this.motion, now, centre, { playing: false });
        this.changed();
      }
    }
    if (this.poseTw) {
      const t = (now - this.poseTw.t0) / this.poseTw.dur;
      const v = t >= 1 ? this.poseTw.to : blendPose(this.poseTw.from, this.poseTw.to, ease(t));
      this.pxPerAng = v.pxPerAng;
      this.roll = v.roll;
      this.yaw = v.yaw;
      this.panX = v.panX;
      this.panY = v.panY;
      this.away = v.away;
      if (t >= 1) {
        this.poseTw = null;
        this.changed();
      }
    }
    this.pxPerAng = this.step(this.heightTw, now, this.pxPerAng, () => (this.heightTw = null));
    this.roll = this.step(this.rollTw, now, this.roll, () => (this.rollTw = null));
    this.yaw = this.step(this.yawTw, now, this.yaw, () => (this.yawTw = null));
    return { centre, pxPerBp: this.pxPerBp, pxPerAng: this.pxPerAng, roll: this.roll, yaw: this.yaw };
  }

  private step(tw: Tween | null, now: number, value: number, done: () => void): number {
    if (!tw) return value;
    const t = (now - tw.t0) / tw.dur;
    if (t >= 1) {
      done();
      return tw.to;
    }
    return tw.from + (tw.to - tw.from) * ease(t);
  }

  centreNow(): number {
    return this.camera().centre;
  }

  /** Stops any flight where it is (a touch takes over). */
  private land(): number {
    const c = this.camera();
    this.poseTw = null; // (a path's flight stops where it is, with the rest of it)
    if (this.fl) {
      this.fl = null;
      this.motion = reanchor(this.motion, performance.now(), c.centre);
    }
    if (this.spin) {
      this.motion = reanchor(this.motion, performance.now(), c.centre, { playing: this.spin.resume });
      this.spin = null;
    }
    return c.centre;
  }

  setCentre(centre: number): void {
    this.land();
    this.motion = reanchor(this.motion, performance.now(), clampCentre(centre, this.length, this.circular));
    this.changed();
  }

  panBy(dbp: number): void {
    this.setCentre(this.land() + dbp);
  }

  zoomWidthAbout(factor: number, x: number): void {
    // Past the widest view there is no more to zoom out to: the viewer backs away, and the
    // whole picture grows smaller (as far as MOST_AWAY times). Coming back, that is undone first.
    if (factor < 1 && this.pxPerBp <= this.minPx * 1.0001) {
      this.away = clamp(this.away / factor, Math.min(this.away, 1), MOST_AWAY);
      this.changed();
      return;
    }
    if (factor > 1 && this.away > 1) {
      const still = this.away / factor;
      this.away = Math.max(1, still);
      if (still >= 1) {
        this.changed();
        return;
      }
      factor = 1 / still;
    }
    // Once the circle has closed it is still larger than the window, its lower part out of
    // it: from there to the widest view, where it stands whole in the middle, the zoom goes
    // CLOSING_FAST times as fast, so the closed circle comes into the middle at once and is not
    // left cut off (the owner, 30 Dec 2026). The same coming back in.
    const closed = this.minPx * CLOSED_AT;
    if (factor < 1 ? this.pxPerBp <= closed * 1.0001 : this.pxPerBp < closed) factor = Math.pow(factor, CLOSING_FAST);
    const c = this.land();
    const anchor = c + (x - this.width / 2) / this.pxPerBp;
    this.pxPerBp = clamp(this.pxPerBp * factor, this.minPx, this.maxPx);
    this.setCentre(anchor - (x - this.width / 2) / this.pxPerBp);
  }

  zoomHeight(factor: number): void {
    this.heightTw = null;
    // (On the wheel the rim has a greatest thickness: start from it, and stop at it.)
    const most = Math.min(MAX_PX_PER_ANG, this.heightCap);
    this.pxPerAng = clamp(Math.min(this.pxPerAng, most) * factor, MIN_PX_PER_ANG, most);
    this.changed();
  }

  heightTo(pxPerAng: number): void {
    const to = clamp(pxPerAng, MIN_PX_PER_ANG, MAX_PX_PER_ANG);
    this.heightTw = reducedMotion() ? null : { from: this.pxPerAng, to, t0: performance.now(), dur: 500 };
    if (!this.heightTw) this.pxPerAng = to;
    this.changed();
  }

  trueShape(): void {
    this.heightTo(trueShapePxPerAng(this.camera(), this.height));
  }

  rollBy(d: number, animate = false): void {
    const from = this.camera().roll;
    // Presses during a turn add to where it is heading.
    const base = this.rollTw ? this.rollTw.to : from;
    if (animate && !reducedMotion()) this.rollTw = { from, to: base + d, t0: performance.now(), dur: 450 };
    else {
      this.rollTw = null;
      this.roll = from + d;
    }
    this.changed();
  }

  /** Swing about the upright axis: round and round, with no stop. */
  yawBy(d: number, animate = false): void {
    const from = this.camera().yaw ?? 0;
    const base = this.yawTw ? this.yawTw.to : from;
    if (animate && !reducedMotion()) this.yawTw = { from, to: base + d, t0: performance.now(), dur: 450 };
    else {
      this.yawTw = null;
      this.yaw = from + d;
    }
    this.changed();
  }
  /** Swing to the nearest view at this angle (radians, within one turn): 0 side-on, ±π/2 end-on. */
  yawTo(angle: number): void {
    const y = this.yawTw ? this.yawTw.to : this.camera().yaw ?? 0;
    const turn = 2 * Math.PI;
    this.yawBy(angle + Math.round((y - angle) / turn) * turn - y, true);
  }

  /** Whether the view is turned at all from side-on and level (face-on, for the wheel). */
  get turned(): boolean {
    return this.yaw !== 0 || this.roll !== 0 || this.yawTw !== null || this.rollTw !== null;
  }

  /** Level, side-on and face-on again (each the short way round). */
  resetRoll(): void {
    const y0 = this.camera().yaw ?? 0;
    const y = y0 - Math.round(y0 / (2 * Math.PI)) * 2 * Math.PI;
    this.yaw = y;
    this.yawTw = reducedMotion() || y === 0 ? null : { from: y, to: 0, t0: performance.now(), dur: 450 };
    if (!this.yawTw) this.yaw = 0;
    const r = this.camera().roll;
    // Back to 0 the short way round.
    const target = r - Math.round(r / (2 * Math.PI)) * 2 * Math.PI;
    this.roll = target;
    this.rollTw = reducedMotion() ? null : { from: target, to: 0, t0: performance.now(), dur: 450 };
    if (!this.rollTw) this.roll = 0;
    this.changed();
  }

  /** Fly to a base pair (and optionally a width zoom), zooming out on the way if it is far. */
  /** Let the wheel go at `v` base pairs a second: it turns on, slowing, and stops (wheel.ts). */
  fling(v: number): void {
    const c = this.land();
    const now = performance.now();
    const resume = this.motion.playing;
    this.motion = reanchor(this.motion, now, c, { playing: false });
    this.spin = reducedMotion() ? null : { c0: c, v0: v, t0: now, resume };
    if (!this.spin) this.motion = reanchor(this.motion, now, c, { playing: resume });
    this.changed();
  }
  get spinning(): boolean {
    return this.spin !== null;
  }

  flyTo(centre: number, pxPerBp = this.pxPerBp): void {
    this.away = 1; // (a flight to a place or a scale starts from the widest view at the farthest)
    this.land();
    const cam = this.camera();
    const toPx = clamp(pxPerBp, this.minPx, this.maxPx);
    const toCentre = clampCentre(centre, this.length, this.circular);
    if (reducedMotion()) {
      this.fl = null;
      this.pxPerBp = toPx;
      this.motion = reanchor(this.motion, performance.now(), toCentre);
      this.changed();
      return;
    }
    const f = flight({ centre: cam.centre, span: this.width / cam.pxPerBp }, { centre: toCentre, span: this.width / toPx });
    this.fl = { f, t0: performance.now(), dur: flightSeconds(f) * 1000, toPx, toCentre };
    this.changed();
  }

  /** Fly to an index of the sequence itself (0 … length − 1): on a circle, the nearest way round. */
  flyToIndex(index: number, pxPerBp = this.pxPerBp): void {
    const c = this.camera().centre;
    this.flyTo(this.circular ? index + Math.round((c - index) / this.length) * this.length : index, pxPerBp);
  }
  /** Position 1 (on a circle, the nearest way round). */
  flyToStart(pxPerBp = this.pxPerBp): void {
    const c = this.camera().centre;
    this.flyTo(this.circular ? Math.round(c / this.length) * this.length : 0, pxPerBp);
  }
  /** Home: the opening screen, at once. Position 1, the given width in its true shape, level, in the
   * middle of the window, moving 5′→3′ at 2 bp/s. (The owner, 31 Dec 2026: it used to travel
   * back from wherever the view was; now it is simply there.) */
  home(pxPerBp: number, at?: HomeView): void {
    this.fl = null;
    this.poseTw = null;
    this.heightTw = null;
    this.rollTw = null;
    this.yawTw = null;
    this.spin = null;
    this.mag = 1;
    this.magX = 0;
    this.magY = 0;
    this.away = 1;
    this.panX = 0;
    this.panY = 0;
    this.pxPerBp = clamp(pxPerBp, this.minPx, this.maxPx);
    this.pxPerAng = clamp(trueShapePxPerAng({ centre: 0, pxPerBp: this.pxPerBp, pxPerAng: 1, roll: 0 }, this.height), MIN_PX_PER_ANG, MAX_PX_PER_ANG);
    this.roll = 0;
    this.yaw = 0;
    this.motion = reanchor({ ...this.motion, speed: 2, playing: true }, performance.now(), 0);
    // (Or the view that was set as Home, ☰ More › Go to…: just as it was, moving or held.)
    if (at) {
      this.pxPerBp = clamp(at.pxPerBp, this.minPx, this.maxPx);
      this.pxPerAng = clamp(at.pxPerAng, MIN_PX_PER_ANG, MAX_PX_PER_ANG);
      this.roll = at.roll;
      this.yaw = at.yaw;
      this.panX = at.panX;
      this.panY = at.panY;
      this.away = at.away;
      this.motion = reanchor({ ...this.motion, speed: at.speed, playing: at.playing }, performance.now(), clampCentre(at.centre, this.length, this.circular));
    }
    this.changed();
  }
  /** Width zoom to a preset about the middle (and, if given, a matching height). */
  zoomTo(pxPerBp: number, pxPerAng?: number): void {
    this.flyTo(this.camera().centre + (this.motion.playing ? this.motion.speed * 0.6 : 0), pxPerBp);
    if (pxPerAng !== undefined) this.heightTo(pxPerAng);
  }

  /** The width zoom that shows the whole sequence once across the visible window. */
  get wholePx(): number {
    return this.minPx;
  }

  setSpeed(speed: number): void {
    const c = this.land();
    this.motion = reanchor(this.motion, performance.now(), c, { speed });
    this.changed();
  }

  /** Move toward 5′ (−1) or 3′ (+1) at the current pace. */
  go(direction: 1 | -1): void {
    const c = this.land();
    const pace = Math.abs(this.motion.speed) || 2;
    let anchor = c;
    // A linear sequence at its end starts again from the other end.
    if (!this.circular && direction > 0 && c >= this.length - 1) anchor = 0;
    if (!this.circular && direction < 0 && c <= 0) anchor = this.length - 1;
    this.motion = reanchor(this.motion, performance.now(), anchor, { speed: direction * pace, playing: true });
    this.changed();
  }

  setPlaying(playing: boolean): void {
    const c = this.land();
    this.motion = reanchor(this.motion, performance.now(), c, { playing });
    this.changed();
  }

  get flying(): boolean {
    return this.fl !== null || this.poseTw !== null;
  }

  /** The view as a path's point keeps it: the place as an index of the sequence itself, the zooms, the turn, the viewer's place, the pace. */
  snapshot(): HomeView {
    const c = this.camera();
    const centre = this.circular ? ((c.centre % this.length) + this.length) % this.length : c.centre;
    return { centre, pxPerBp: c.pxPerBp, pxPerAng: c.pxPerAng, roll: c.roll, yaw: c.yaw ?? 0, panX: this.panX, panY: this.panY, away: this.away, speed: this.motion.speed, playing: this.motion.playing };
  }

  /** Fly to a path's point (the nearest way round a circle, turning the shorter way), everything
   * arriving together; held still on the way. `seconds`: how long it takes (otherwise by how far
   * it is, and not under a second and a half). `jump`, or reduced motion: there at once.
   * Returns how long the flight takes, ms. */
  flyToView(p: { centre: number; pxPerBp: number; pxPerAng: number; roll: number; yaw: number; panX: number; panY: number; away: number }, seconds?: number, jump = false): number {
    this.land();
    this.heightTw = null;
    this.rollTw = null;
    this.yawTw = null;
    this.magnifyReset();
    const now = performance.now();
    const cam = this.camera(now);
    const toCentre = clampCentre(nearestLap(cam.centre, p.centre, this.length, this.circular), this.length, this.circular);
    const toPx = clamp(p.pxPerBp, this.minPx, this.maxPx);
    const awayTo = clamp(p.away, MOST_NEAR, MOST_AWAY);
    const aside = Math.max(1, 1 / awayTo);
    const to: Pose = {
      pxPerAng: clamp(p.pxPerAng, MIN_PX_PER_ANG, MAX_PX_PER_ANG), roll: p.roll, yaw: p.yaw,
      panX: clamp(p.panX, -1.5 * this.width * aside, 1.5 * this.width * aside), panY: clamp(p.panY, -1.2 * this.height * aside, 1.2 * this.height * aside),
      away: awayTo,
    };
    this.motion = reanchor(this.motion, now, cam.centre, { playing: false });
    if (jump || reducedMotion()) {
      this.fl = null;
      this.poseTw = null;
      this.pxPerBp = toPx;
      this.pxPerAng = to.pxPerAng;
      this.roll = to.roll;
      this.yaw = to.yaw;
      this.panX = to.panX;
      this.panY = to.panY;
      this.away = to.away;
      this.motion = reanchor(this.motion, now, toCentre);
      this.changed();
      return 0;
    }
    const f = flight({ centre: cam.centre, span: this.width / cam.pxPerBp }, { centre: toCentre, span: this.width / toPx });
    const dur = (seconds ?? Math.max(1.5, flightSeconds(f))) * 1000;
    this.fl = { f, t0: now, dur, toPx, toCentre };
    this.poseTw = { from: { pxPerAng: this.pxPerAng, roll: this.roll, yaw: this.yaw, panX: this.panX, panY: this.panY, away: this.away }, to, t0: now, dur };
    this.changed();
    return dur;
  }

  /** The pace and whether it is moving, set together (a path's point, on arriving). */
  setPace(speed: number, playing: boolean): void {
    const c = this.land();
    this.motion = reanchor(this.motion, performance.now(), c, { speed, playing });
    this.changed();
  }
}
