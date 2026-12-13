import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import type { Camera } from './camera';
import { onRim, rimAngle, rimDepth, rimPoint, rimRange, rimTangent, spinAt, turnFor, turnPoint, wheelFor, wheelPxPerBp, wheelRadius } from './wheel';

const cam = (centre: number, pxPerBp: number): Camera => ({ centre, pxPerBp, pxPerAng: 2, roll: 0 });

describe('the wheel', () => {
  it('is drawn straight above 5 px a base pair, and curves in gradually below', () => {
    const bends = [5, 3, 2, 1.2, 0.8, 0.6, 0.3].map((px) => wheelFor(cam(10, px), 5386, 1400, 800, 1400, 400).bend);
    expect(bends[0]).toBe(0);
    expect(bends[5]).toBe(1);
    bends.forEach((b, k) => { if (k > 0) expect(b).toBeGreaterThanOrEqual(bends[k - 1]!); });
    // No step of zoom between brings in more than two fifths of the curve.
    bends.slice(0, 6).forEach((b, k) => { if (k > 0) expect(b - bends[k - 1]!).toBeLessThan(0.4); });
    // A sequence too short to reach 0.6 px a base pair is a whole circle at its widest view all the same.
    expect(wheelFor(cam(10, wheelPxPerBp(900, 1400, 800)), 900, 1400, 800, 1400, 400).bend).toBe(1);
    for (const px of [5, 6.5, 34, 160]) {
      const w = wheelFor(cam(10, px), 5386, 1400, 800, 1400, 400);
      expect(w.k).toBe(0);
      expect(w.axisY).toBe(400);
      // Straight and face-on, a point is where the straight camera puts it.
      expect(rimPoint(w, cam(10, px), 12, 7)).toEqual([700 + 2 * px, 393]);
    }
  });
  it('at the widest view stands whole and centred in the window, closed for a circle', () => {
    fc.assert(
      fc.property(fc.integer({ min: 200, max: 10_000_000 }), fc.integer({ min: 400, max: 2400 }), fc.integer({ min: 400, max: 1600 }), (n, W, H) => {
        const px = wheelPxPerBp(n, W, H);
        fc.pre(px < 0.6);
        const c = cam(n / 3, px);
        const w = wheelFor(c, n, W, H, W, H / 2 - 20);
        expect(w.rho).toBeCloseTo(wheelRadius(W, H), 6);
        expect(w.cx).toBeCloseTo(W / 2, 9);
        expect(w.cy).toBeCloseTo(H / 2, 6);
        expect(w.standing).toBe(1);
        // Once round the sequence is once round the wheel.
        expect(rimAngle(w, c, c.centre + n)).toBeCloseTo(2 * Math.PI, 9);
        const [x, y] = rimPoint(w, c, c.centre, 0);
        expect(x).toBeCloseTo(W / 2, 6);
        expect(y).toBeCloseTo(H / 2 - w.rho, 6);
      }),
    );
  });
  it('closes the rim for a linear sequence too, and offers all of it to be drawn', () => {
    const n = 100_000;
    const px = wheelPxPerBp(n, 1400, 800);
    const c = cam(0, px);
    const w = wheelFor(c, n, 1400, 800, 1400, 400);
    expect(rimAngle(w, c, n)).toBeCloseTo(2 * Math.PI, 9);
    expect(rimRange(w, c, n, false, 1400, 800)).toEqual([0, n]);
  });
  it('turned, keeps every point its distance from the hub, and the hub where it is', () => {
    fc.assert(
      fc.property(fc.double({ min: -7, max: 7, noNaN: true }), fc.double({ min: -7, max: 7, noNaN: true }), fc.double({ min: 0, max: 6.28, noNaN: true }), (yaw, pitch, a) => {
        const rho = 300;
        expect(Math.hypot(...turnPoint(rho * Math.sin(a), -rho * Math.cos(a), 0, yaw, pitch))).toBeCloseTo(rho, 6);
        expect(turnPoint(0, 0, 0, yaw, pitch).map((v) => Math.abs(v))).toEqual([0, 0, 0]);
      }),
    );
    // A quarter turn about the upright axis is edge-on (no width).
    expect(Math.abs(turnPoint(300, 0, 0, Math.PI / 2, 0)[0])).toBeLessThan(1e-9);
  });
  it('is seen the same way at every zoom: the camera\'s yaw and roll, never eased', () => {
    const n = 5_000_000;
    for (const px of [wheelPxPerBp(n, 1400, 800), 0.001, 0.05, 0.6, 0.9, 1.2, 6.5]) {
      const w = wheelFor({ ...cam(0, px), yaw: 1, roll: 0.5 }, n, 1400, 800, 1400, 400);
      expect(w.yaw).toBe(1);
      expect(w.pitch).toBe(0.5);
    }
  });
  it('whatever the view and the zoom, the base pair in the title stays at the top, at its own size', () => {
    fc.assert(
      fc.property(fc.double({ min: -3, max: 3, noNaN: true }), fc.double({ min: -3, max: 3, noNaN: true }), fc.constantFrom(0.01, 0.05, 0.3, 0.7, 1, 1.2, 6.5), (yaw, roll, px) => {
        const n = 5_000_000;
        const c = { ...cam(1234, px), yaw, roll };
        const w = wheelFor(c, n, 1400, 800, 1400, 400);
        const [x, y] = rimPoint(w, c, c.centre, 0);
        expect(x).toBeCloseTo(700, 3);
        expect(y).toBeCloseTo(w.axisY, 3);
        expect(rimDepth(w, c, c.centre, 0) - w.z0).toBeCloseTo(0, 3);
      }),
    );
  });
  it('standing, turns about its hub in the middle of the window', () => {
    const n = 5_000_000;
    const w = wheelFor({ ...cam(0, wheelPxPerBp(n, 1400, 800)), yaw: 1, roll: 0.5 }, n, 1400, 800, 1400, 400);
    expect(w.cx).toBeCloseTo(700, 9);
    expect(w.cy).toBeCloseTo(400, 6);
  });
  it('zoomed in a little, offers only the stretch near the top', () => {
    const n = 5_000_000;
    const c = cam(n / 2, 0.2);
    const w = wheelFor(c, n, 1400, 800, 1400, 400);
    const [a, b] = rimRange(w, c, n, true, 1400, 800);
    expect(b - a).toBeLessThan(10_000);
    expect(b - a).toBeGreaterThan(1400 / 0.2);
  });
  it('face-on, turns under a sideways push at the top and a downward one at three o\'clock, and not under a push across the rim', () => {
    const w = { ox: 700, oy: 400, pivotX: 0, pivotY: 0, rho: 240, yaw: 0, pitch: 0, eye: 1200, z0: 0 };
    const top = rimTangent(w);
    expect(top.tx).toBeCloseTo(240, 1);
    expect(Math.abs(top.ty)).toBeLessThan(1);
    expect(turnFor(top, 24, 0)).toBeCloseTo(0.1, 3);
    expect(Math.abs(turnFor(top, 0, 24))).toBeLessThan(0.001);
    const right = rimTangent(w, 940, 400);
    expect(turnFor(right, 0, 24)).toBeCloseTo(0.1, 2);
    expect(Math.abs(turnFor(right, 24, 0))).toBeLessThan(0.01);
  });
  it('seen from its edge, turns under an up or down push on the near side of the rim', () => {
    const w = { ox: 700, oy: 400, pivotX: 0, pivotY: 0, rho: 240, yaw: Math.PI / 2, pitch: 0, eye: 1200, z0: 0 };
    const t = rimTangent(w);
    expect(Math.abs(t.ty)).toBeGreaterThan(200);
    expect(Math.abs(t.tx)).toBeLessThan(30);
  });
  it('knows which stretch of rim a point is on, whichever way round it is counted', () => {
    const w = { cx: 500, cy: 400 };
    expect(onRim(w, 500, 100, -0.2, 0.2, 250, 350)).toBe(true); // the top
    expect(onRim(w, 800, 400, 1.4, 1.8, 250, 350)).toBe(true); // three o'clock
    expect(onRim(w, 800, 400, 1.4 + 2 * Math.PI, 1.8 + 2 * Math.PI, 250, 350)).toBe(true);
    expect(onRim(w, 800, 400, -0.2, 0.2, 250, 350)).toBe(false);
    expect(onRim(w, 500, 390, -0.2, 0.2, 250, 350)).toBe(false); // the hub
  });
  it('a spin slows, never reverses, and stops a known distance on', () => {
    fc.assert(
      fc.property(fc.double({ min: -1e6, max: 1e6, noNaN: true }), fc.double({ min: 0, max: 30, noNaN: true }), fc.double({ min: 0, max: 30, noNaN: true }), (v, t1, t2) => {
        const [a, b] = t1 < t2 ? [t1, t2] : [t2, t1];
        const p = spinAt(0, v, a);
        const q = spinAt(0, v, b);
        expect(Math.abs(q.speed)).toBeLessThanOrEqual(Math.abs(p.speed) + 1e-9);
        expect(Math.sign(q.centre - p.centre) * Math.sign(v)).toBeGreaterThanOrEqual(0);
        expect(Math.abs(q.centre)).toBeLessThanOrEqual(Math.abs(v) / 0.8 + 1e-6);
      }),
    );
  });
});
