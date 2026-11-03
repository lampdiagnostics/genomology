import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { formatBp, niceStep, ticks } from './ticks';

describe('ruler', () => {
  it('chooses 1, 2 or 5 × a power of ten, at least the minimum spacing', () => {
    fc.assert(
      fc.property(fc.double({ min: 0.0001, max: 200, noNaN: true }), (px) => {
        const s = niceStep(px, 90);
        expect(s * px).toBeGreaterThanOrEqual(90 - 1e-9);
        const mant = s / Math.pow(10, Math.floor(Math.log10(s) + 1e-9));
        expect([1, 2, 5]).toContain(Math.round(mant));
        // Not needlessly coarse: the next smaller step would be too close.
        if (s > 1) expect((s / 2.5) * px).toBeLessThan(90);
      }),
    );
  });

  it('labels circular positions 1-based, wrapping, with the origin marked', () => {
    const t = ticks(5370, 5420, 10, 5386, true);
    const labels = t.map((x) => x.label);
    expect(labels).toContain(1);
    expect(t.find((x) => x.origin)?.index).toBe(5386);
    expect(labels).toContain(5380);
    expect(labels).toContain(10);
    expect(t.find((x) => x.label === 10)?.index).toBe(5386 + 9);
  });

  it('linear sequences have no marks beyond their ends', () => {
    const t = ticks(-100, 1000, 100, 450, false);
    expect(t.map((x) => x.label)).toEqual([1, 100, 200, 300, 400]);
  });

  it('formats lengths', () => {
    expect(formatBp(5386)).toBe('5.39 kb');
    expect(formatBp(120)).toBe('120 bp');
    expect(formatBp(4_600_000)).toBe('4.6 Mb');
  });
});
