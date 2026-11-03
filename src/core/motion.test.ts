import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { centreAt, flight, type Motion } from './motion';

describe('motion', () => {
  const m: Motion = { anchor: 100, anchorMs: 0, speed: 20, playing: true };

  it('moves at its speed, and not at all when paused', () => {
    expect(centreAt(m, 1500, 5386, true).centre).toBeCloseTo(130, 9);
    expect(centreAt({ ...m, playing: false }, 1500, 5386, true).centre).toBe(100);
  });

  it('runs round a circle for ever but stops at the end of a line', () => {
    expect(centreAt(m, 1e6, 5386, true).centre).toBeCloseTo(100 + 20_000, 6);
    const end = centreAt(m, 1e6, 500, false);
    expect(end).toEqual({ centre: 499, ended: true });
    const back = centreAt({ ...m, speed: -20 }, 1e6, 500, false);
    expect(back).toEqual({ centre: 0, ended: true });
  });
});

describe('flights (van Wijk–Nuij)', () => {
  it('start and end exactly where asked, and zoom out on long journeys', () => {
    fc.assert(
      fc.property(
        fc.double({ min: -1e6, max: 1e6, noNaN: true }), fc.double({ min: -1e6, max: 1e6, noNaN: true }),
        fc.double({ min: 1, max: 1e5, noNaN: true }), fc.double({ min: 1, max: 1e5, noNaN: true }),
        (c0, c1, w0, w1) => {
          const f = flight({ centre: c0, span: w0 }, { centre: c1, span: w1 });
          const a = f.at(0);
          const b = f.at(1);
          expect(a.centre).toBeCloseTo(c0, 3);
          expect(a.span / w0).toBeCloseTo(1, 6);
          expect(b.centre).toBeCloseTo(c1, 3);
          expect(b.span / w1).toBeCloseTo(1, 6);
          for (let t = 0; t <= 1; t += 0.125) expect(Number.isFinite(f.at(t).centre)).toBe(true);
        },
      ),
    );
    const far = flight({ centre: 0, span: 50 }, { centre: 5000, span: 50 });
    expect(far.at(0.5).span).toBeGreaterThan(500);
  });
});
