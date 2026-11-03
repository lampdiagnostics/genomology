import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { ballScale } from './render';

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
