import { describe, expect, it } from 'vitest';
import { looksLikeBed, parseBed } from './overlay';

describe('BED, a labelling scheme laid on as an overlay', () => {
  const bed = 'track name=test\nchr1\t100\t250\tfirst\t0\t+\nchr1\t300\t310\t.\t0\t-\nchr2\t5\t9\n# a comment\nchr2\t9\t5\tbackwards\n';
  it('is told from other files by its columns', () => {
    expect(looksLikeBed(bed)).toBe(true);
    expect(looksLikeBed('>seq\nACGT\n')).toBe(false);
    expect(looksLikeBed('ACGTACGT\n')).toBe(false);
  });
  it('gives its features by sequence, 0-based, and leaves out lines that are not features', () => {
    const by = parseBed(bed);
    expect(by.get('chr1')).toEqual([{ name: 'first', start: 100, end: 250, strand: 1 }, { name: '', start: 300, end: 310, strand: -1 }]);
    expect(by.get('chr2')).toEqual([{ name: '', start: 5, end: 9, strand: 0 }]);
  });
});
