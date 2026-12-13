import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import type { Camera } from './camera';
import { onRim, rimAngle, rimPoint, rimRange, spinAt, wheelFor, wheelPxPerBp, wheelRadius } from './wheel';

const cam = (centre: number, pxPerBp: number): Camera => ({ centre, pxPerBp, pxPerAng: 2, roll: 0 });

describe('the wheel', () => {
  it('is drawn straight at the Atoms and Base pairs widths', () => {
    for (const px of [1.2, 6.5, 34, 160]) {
      const w = wheelFor(cam(10, px), 5386, true, 1400, 800, 1400, 400);
      expect(w.k).toBe(0);
      expect(w.axisY).toBe(400);
    }
  });
  it('at the widest view stands whole and centred in the window, closed for a circle', () => {
    fc.assert(
      fc.property(fc.integer({ min: 200, max: 10_000_000 }), fc.integer({ min: 400, max: 2400 }), fc.integer({ min: 400, max: 1600 }), (n, W, H) => {
        const px = wheelPxPerBp(n, true, W, H);
        fc.pre(px < 0.6);
        const c = cam(n / 3, px);
        const w = wheelFor(c, n, true, W, H, W, H / 2 - 20);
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
  it('leaves a gap in the rim for a linear sequence, and offers all of it to be drawn', () => {
    const n = 100_000;
    const px = wheelPxPerBp(n, false, 1400, 800);
    const c = cam(0, px);
    const w = wheelFor(c, n, false, 1400, 800, 1400, 400);
    expect(rimAngle(w, c, n)).toBeLessThan(2 * Math.PI);
    expect(rimAngle(w, c, n)).toBeGreaterThan(2 * Math.PI * 0.95);
    expect(rimRange(w, c, n, false, 1400, 800)).toEqual([0, n]);
  });
  it('zoomed in a little, offers only the stretch near the top', () => {
    const n = 5_000_000;
    const c = cam(n / 2, 0.2);
    const w = wheelFor(c, n, true, 1400, 800, 1400, 400);
    const [a, b] = rimRange(w, c, n, true, 1400, 800);
    expect(b - a).toBeLessThan(10_000);
    expect(b - a).toBeGreaterThan(1400 / 0.2);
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
