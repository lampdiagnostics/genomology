import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { centreAt, flight, PACES, stepPace, type Motion } from './motion';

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

describe('the paces', () => {
  /** Where a state is on the ladder: 0 held, +k the k-th pace toward 3′, −k toward 5′. */
  const rung = (s: { speed: number; playing: boolean }): number => (s.playing ? Math.sign(s.speed) * (PACES.indexOf(Math.abs(s.speed)) + 1) : 0);

  it('▶▶ from the fastest toward 5′ slows to a hold and then speeds up toward 3′, a pace a press; ◀◀ back again', () => {
    let s = { speed: -PACES[PACES.length - 1]!, playing: true };
    const up: number[] = [rung(s)];
    for (let k = 0; k < 2 * PACES.length; k++) up.push(rung((s = stepPace(s.speed, s.playing, 1))));
    expect(up).toEqual(Array.from({ length: 2 * PACES.length + 1 }, (_, k) => k - PACES.length));
    const down: number[] = [rung(s)];
    for (let k = 0; k < 2 * PACES.length; k++) down.push(rung((s = stepPace(s.speed, s.playing, -1))));
    expect(down).toEqual(up.slice().reverse());
  });

  it('stops at the fastest, and from a hold starts at the slowest whatever it was doing before', () => {
    const top = PACES[PACES.length - 1]!;
    expect(stepPace(top, true, 1)).toEqual({ speed: top, playing: true });
    expect(stepPace(-top, true, -1)).toEqual({ speed: -top, playing: true });
    expect(stepPace(-500, false, 1)).toEqual({ speed: PACES[0], playing: true });
    expect(stepPace(500, false, -1)).toEqual({ speed: -PACES[0]!, playing: true });
  });

  it('a press one way and a press the other bring it back (property)', () => {
    fc.assert(fc.property(fc.integer({ min: -PACES.length + 1, max: PACES.length - 1 }), fc.constantFrom<1 | -1>(1, -1), (r, d) => {
      const s = r === 0 ? { speed: PACES[0]!, playing: false } : { speed: Math.sign(r) * PACES[Math.abs(r) - 1]!, playing: true };
      const there = stepPace(s.speed, s.playing, d);
      const back = stepPace(there.speed, there.playing, d === 1 ? -1 : 1);
      expect(rung(back)).toBe(rung(s));
    }));
  });
});
