import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { RISE } from './helix';
import { levelName, levels } from './lod';
import { END_ON_DEPTH, ballScale, barWidths, clearOfRows, outline, pairVisibility, rowsBelowOpening } from './render';

describe('the bar of parts', () => {
  it('fills its width, keeps longer parts no narrower than shorter ones, and none under the least when there is room', () => {
    fc.assert(
      fc.property(fc.array(fc.integer({ min: 1, max: 10_000_000 }), { minLength: 2, maxLength: 40 }), (lengths) => {
        const w = barWidths(lengths, 1000, 14);
        expect(w.reduce((a, b) => a + b, 0)).toBeCloseTo(1000, 6);
        for (const x of w) expect(x).toBeGreaterThanOrEqual(14 - 1e-9);
        lengths.forEach((a, i) => lengths.forEach((b, j) => {
          if (a >= b) expect(w[i]!).toBeGreaterThanOrEqual(w[j]! - 1e-9);
        }));
      }),
    );
  });
  it('still fills its width when there are too many parts for the least', () => {
    const w = barWidths(new Array(500).fill(150), 1000, 14);
    expect(w.reduce((a, b) => a + b, 0)).toBeCloseTo(1000, 6);
  });
});

describe('the shading outline', () => {
  it('is convex, turns one way, and leaves room round every point', () => {
    const pts = fc.array(fc.tuple(fc.double({ min: -500, max: 500, noNaN: true }), fc.double({ min: -500, max: 500, noNaN: true })), { minLength: 1, maxLength: 12 });
    fc.assert(
      fc.property(pts, fc.double({ min: 1, max: 30, noNaN: true }), (list, room) => {
        const o = outline(list.flat(), room);
        const n = o.length / 2;
        expect(n).toBeGreaterThanOrEqual(3);
        const at = (k: number): [number, number] => [o[(k % n) * 2]!, o[(k % n) * 2 + 1]!];
        for (let k = 0; k < n; k++) {
          const [a, b, c] = [at(k), at(k + 1), at(k + 2)];
          expect((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])).toBeGreaterThan(-1e-6);
          // Every point is inside, at least most of `room` from this side (a hexagon's flat is 0.866 of its corner).
          const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
          if (len < 1e-9) continue;
          for (const [x, y] of list) {
            const d = ((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0])) / len;
            expect(d).toBeGreaterThan(room * 0.86 - 1e-6);
          }
        }
      }),
    );
  });
});

describe('levels of detail', () => {
  it('fades the atoms and the ladder into each other between 8 and 12 px a base pair, and always draws something', () => {
    fc.assert(
      fc.property(fc.double({ min: 0.0001, max: 160, noNaN: true }), (px) => {
        const lv = levels(px);
        // Outside the fade it is one or the other; inside it the two add up to the whole.
        if (px <= 8) expect(lv.atoms).toBe(0);
        if (px >= 12) expect(lv.atoms).toBe(1);
        if (px >= 2.6) expect(lv.atoms + lv.ladder).toBeCloseTo(1, 9);
        // The level's name changes at the middle of the fade.
        expect(lv.atoms >= 0.5).toBe(levelName(px) === 'Atoms');
        expect(lv.letters).toBe(lv.atoms);
        expect(lv.atoms + lv.ladder + lv.blocks).toBeGreaterThan(0.99);
      }),
    );
  });
});

describe('the molecule swung round', () => {
  const END = Math.PI / 2;
  it('side-on, and up to 30° of swing, every base pair across the window is drawn in full', () => {
    fc.assert(
      fc.property(fc.double({ min: -30, max: 30, noNaN: true }), fc.double({ min: -Math.PI / 6, max: Math.PI / 6, noNaN: true }), (ahead, yaw) => {
        expect(pairVisibility(ahead, yaw)).toBe(1);
      }),
    );
  });
  it('side-on from behind (half a turn) everything is drawn again', () => {
    for (const ahead of [-30, -3, 0, 3, 30]) expect(pairVisibility(ahead * Math.sin(Math.PI), Math.PI)).toBe(1);
    expect(pairVisibility(0, 3 * Math.PI)).toBe(1);
  });
  it('end-on, the pair in the middle is the nearest one drawn, and pairs come and go one at a time', () => {
    for (const yaw of [END, -END]) {
      expect(pairVisibility(0, yaw)).toBe(1);
      expect(pairVisibility(-RISE, yaw)).toBe(1); // the next one in
      expect(pairVisibility(1.5 * RISE, yaw)).toBe(0); // the one that has passed
      expect(pairVisibility(RISE, yaw)).toBeGreaterThan(0); // the one passing
      expect(pairVisibility(RISE, yaw)).toBeLessThan(1);
    }
  });
  it('end-on, nearer pairs are never drawn more than farther ones up to the middle, and the far end fades out', () => {
    fc.assert(
      fc.property(fc.double({ min: 0, max: 20, noNaN: true }), fc.double({ min: 0, max: 20, noNaN: true }), (a, b) => {
        const [near, far] = a > b ? [a, b] : [b, a];
        expect(pairVisibility(near, END)).toBeLessThanOrEqual(pairVisibility(far, END));
      }),
    );
    expect(pairVisibility(-END_ON_DEPTH, END)).toBe(0);
    expect(pairVisibility(-END_ON_DEPTH * 0.5, END)).toBe(1);
  });
});

describe('atom balls', () => {
  it('are round and never larger than in the true shape, however the skeleton is stretched', () => {
    fc.assert(
      fc.property(fc.double({ min: 0.01, max: 60, noNaN: true }), fc.double({ min: 0.01, max: 60, noNaN: true }), (along, across) => {
        const k = ballScale(along, across);
        expect(k).toBeLessThanOrEqual(along);
        expect(k).toBeLessThanOrEqual(across);
        expect(ballScale(along, along)).toBe(along); // true shape: unchanged
      }),
    );
  });
});

describe('standing clear of the amino acids\' rows', () => {
  it('is whole while the rows are there (from 4.2 px a base pair in), nothing far out, and nothing without the rows', () => {
    for (const p of [4.2, 5, 8, 12, 40]) expect(clearOfRows(p, true)).toBe(1);
    for (const p of [2.5, 0.9, 0.5, 0.01, 0]) expect(clearOfRows(p, true)).toBe(0);
    // (The genes come down as the rows go, between 4 and 3: most of the way by the time they have gone.)
    expect(clearOfRows(3, true)).toBeLessThan(0.4);
    expect(clearOfRows(4, true)).toBeGreaterThan(0.9);
    expect(clearOfRows(5, false)).toBe(0);
    expect(clearOfRows(5, undefined)).toBe(0);
  });
  it('never falls as the view closes in, and has no sudden step: a hundredth of a zoom moves it by under three hundredths', () => {
    fc.assert(fc.property(fc.double({ min: 0.05, max: 20, noNaN: true }), (p) => {
      const a = clearOfRows(p, true);
      const b = clearOfRows(p * 1.01, true);
      expect(b).toBeGreaterThanOrEqual(a);
      expect(b - a).toBeLessThan(0.03);
    }));
  });
});

describe('the amino acids\' rows and the opening view', () => {
  it('are not there at the opening width zoom, are all there a little below it, and never step', () => {
    expect(rowsBelowOpening(34, 34)).toBe(0);
    expect(rowsBelowOpening(40, 34)).toBe(0);
    expect(rowsBelowOpening(34 * 0.78, 34)).toBe(1);
    expect(rowsBelowOpening(5, 34)).toBe(1);
    expect(rowsBelowOpening(34, undefined)).toBe(1);
    expect(clearOfRows(34, true, 34)).toBe(0);
    expect(clearOfRows(20, true, 34)).toBe(1);
    fc.assert(fc.property(fc.double({ min: 20, max: 40, noNaN: true }), (p) => {
      expect(Math.abs(rowsBelowOpening(p * 1.01, 34) - rowsBelowOpening(p, 34))).toBeLessThan(0.12);
    }));
  });
});
