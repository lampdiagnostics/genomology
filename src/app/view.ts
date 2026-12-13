// The view's controller: where the window is on the sequence, its zooms and roll, motion,
// and the flights and tweens between views. The canvas asks it for a camera every frame;
// the boxes call its methods.

import { clamp, clampCentre, trueShapePxPerAng, MAX_PX_PER_ANG, MAX_PX_PER_BP, MIN_PX_PER_ANG, type Camera } from '../core/camera';
import { centreAt, ease, flight, flightSeconds, reanchor, type Flight, type Motion } from '../core/motion';
import { spinAt, wheelPxPerBp } from '../core/wheel';

interface Tween { from: number; to: number; t0: number; dur: number }

const reducedMotion = (): boolean =>
  typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export class ViewController {
  motion: Motion;
  pxPerBp: number;
  pxPerAng: number;
  roll = 0;
  width = 1000;
  height = 800;
  /** Width of the part of the window that shows the molecule (the round window's diameter). */
  visibleWidth = 1000;
  private fl: { f: Flight; t0: number; dur: number; toPx: number; toCentre: number } | null = null;
  private heightTw: Tween | null = null;
  private rollTw: Tween | null = null;
  /** Swing about the upright axis (Atoms level), any angle: 0 side-on, a quarter turn end-on, half a turn from behind. */
  yaw = 0;
  private yawTw: Tween | null = null;
  /** How the standing wheel is turned in space (wheel.ts): about its upright and level axes, any angles. */
  tilt = { yaw: 0, pitch: 0 };
  private tiltYawTw: Tween | null = null;
  private tiltPitchTw: Tween | null = null;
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

  /** The widest view: the whole sequence as a wheel standing in the window. */
  get minPx(): number {
    return wheelPxPerBp(this.length, this.visibleWidth, this.height);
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
    this.pxPerAng = this.step(this.heightTw, now, this.pxPerAng, () => (this.heightTw = null));
    this.roll = this.step(this.rollTw, now, this.roll, () => (this.rollTw = null));
    this.yaw = this.step(this.yawTw, now, this.yaw, () => (this.yawTw = null));
    const ty = this.step(this.tiltYawTw, now, this.tilt.yaw, () => (this.tiltYawTw = null));
    const tp = this.step(this.tiltPitchTw, now, this.tilt.pitch, () => (this.tiltPitchTw = null));
    if (ty !== this.tilt.yaw || tp !== this.tilt.pitch) this.tilt = { yaw: ty, pitch: tp };
    return { centre, pxPerBp: this.pxPerBp, pxPerAng: this.pxPerAng, roll: this.roll, yaw: this.yaw, tilt: this.tilt };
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
    const c = this.land();
    const anchor = c + (x - this.width / 2) / this.pxPerBp;
    this.pxPerBp = clamp(this.pxPerBp * factor, this.minPx, MAX_PX_PER_BP);
    this.setCentre(anchor - (x - this.width / 2) / this.pxPerBp);
  }

  zoomHeight(factor: number): void {
    this.heightTw = null;
    this.pxPerAng = clamp(this.pxPerAng * factor, MIN_PX_PER_ANG, MAX_PX_PER_ANG);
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

  /** Turn the standing wheel about its upright axis (yaw) and its level one (pitch): round and round, no stops. */
  tiltBy(dYaw: number, dPitch: number, animate = false): void {
    this.camera();
    const yaw = (this.tiltYawTw ? this.tiltYawTw.to : this.tilt.yaw) + dYaw;
    const pitch = (this.tiltPitchTw ? this.tiltPitchTw.to : this.tilt.pitch) + dPitch;
    if (animate && !reducedMotion()) {
      const t0 = performance.now();
      this.tiltYawTw = { from: this.tilt.yaw, to: yaw, t0, dur: 450 };
      this.tiltPitchTw = { from: this.tilt.pitch, to: pitch, t0, dur: 450 };
    } else {
      this.tiltYawTw = this.tiltPitchTw = null;
      this.tilt = { yaw: this.tilt.yaw + dYaw, pitch: this.tilt.pitch + dPitch };
    }
    this.changed();
  }
  get tilted(): boolean {
    return this.tilt.yaw !== 0 || this.tilt.pitch !== 0;
  }

  /** Level, side-on and face-on again (each the short way round). */
  resetRoll(): void {
    this.camera();
    const turn = 2 * Math.PI;
    const near = (v: number): number => v - Math.round(v / turn) * turn;
    this.tilt = { yaw: near(this.tilt.yaw), pitch: near(this.tilt.pitch) };
    const t0 = performance.now();
    this.tiltYawTw = reducedMotion() || this.tilt.yaw === 0 ? null : { from: this.tilt.yaw, to: 0, t0, dur: 450 };
    this.tiltPitchTw = reducedMotion() || this.tilt.pitch === 0 ? null : { from: this.tilt.pitch, to: 0, t0, dur: 450 };
    if (reducedMotion()) this.tilt = { yaw: 0, pitch: 0 };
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
    this.land();
    const cam = this.camera();
    const toPx = clamp(pxPerBp, this.minPx, MAX_PX_PER_BP);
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
  /** Home: the opening screen. Position 1, the given width in its true shape, level, moving 5′→3′ at 2 bp/s. */
  home(pxPerBp: number): void {
    this.motion = { ...this.motion, speed: 2, playing: true };
    this.flyToStart(pxPerBp);
    this.heightTo(trueShapePxPerAng({ centre: 0, pxPerBp, pxPerAng: 1, roll: 0 }, this.height));
    this.resetRoll();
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
    return this.fl !== null;
  }
}
