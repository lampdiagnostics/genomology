import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { bpToX, clampCentre, minPxPerBp, stretch, trueShapePxPerAng, xToBp, zoomWidthAbout, type Camera } from './camera';
import { RISE } from './helix';

const cam = (c: Partial<Camera> = {}): Camera => ({ centre: 0, pxPerBp: 10, pxPerAng: 3, roll: 0, ...c });

describe('camera', () => {
  it('converts between base pairs and screen x both ways', () => {
    fc.assert(
      fc.property(fc.double({ min: -1e7, max: 1e7, noNaN: true }), fc.double({ min: 0.001, max: 160, noNaN: true }), fc.double({ min: 0, max: 3000, noNaN: true }), (centre, px, x) => {
        const c = cam({ centre, pxPerBp: px });
        expect(bpToX(c, xToBp(c, x, 1200), 1200)).toBeCloseTo(x, 3);
      }),
    );
  });

  it('zooms about the cursor: the base pair under it stays put', () => {
    fc.assert(
      fc.property(fc.double({ min: -1e5, max: 1e5, noNaN: true }), fc.double({ min: 0.5, max: 2, noNaN: true }), fc.double({ min: 0, max: 1200, noNaN: true }), (centre, f, x) => {
        const c = cam({ centre, pxPerBp: 5 });
        const before = xToBp(c, x, 1200);
        const z = zoomWidthAbout(c, f, x, 1200, 0.01);
        expect(xToBp(z, x, 1200)).toBeCloseTo(before, 6);
      }),
    );
  });

  it('true shape: an Å across is as long as an Å along', () => {
    const c = cam({ pxPerBp: 6.76 });
    const pa = trueShapePxPerAng(c, 10_000);
    expect(pa).toBeCloseTo(6.76 / RISE, 9);
    expect(stretch({ ...c, pxPerAng: pa })).toBeCloseTo(1, 9);
  });

  it('fits a linear sequence once and shows a circular one three times at the widest', () => {
    expect(minPxPerBp(1000, false, 900) * 1000).toBeCloseTo(810, 6);
    expect(minPxPerBp(1000, true, 900) * 1000).toBeCloseTo(300, 6);
    expect(clampCentre(-5, 100, false)).toBe(0);
    expect(clampCentre(500, 100, false)).toBe(99);
    expect(clampCentre(500, 100, true)).toBe(500);
  });
});
