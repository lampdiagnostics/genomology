import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { ballScale, stackShare } from './render';

describe('the stack of sequences', () => {
  it('draws the longest at full width, shorter ones shorter, and none longer', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 10_000_000 }), fc.integer({ min: 1, max: 10_000_000 }), (a, b) => {
        const longest = Math.max(a, b);
        expect(stackShare(longest, longest)).toBe(1);
        expect(stackShare(Math.min(a, b), longest)).toBeLessThanOrEqual(1);
        expect(stackShare(a, longest) >= stackShare(b, longest)).toBe(a >= b);
      }),
    );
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
