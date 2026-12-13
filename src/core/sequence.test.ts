import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import phixJson from '../../content/sequences/phix-illumina.json';
import {
  baseAt, buildComposition, complement, countRange, geneCover, geneSpan, genesAt, parseSequence, wrapIndex,
  type Sequence,
} from './sequence';

const phix = parseSequence(phixJson);
const seq = (bases: string, circular: boolean): Sequence => parseSequence({ name: 't', bases, circular });

describe('sequences', () => {
  it('complements are pairs', () => {
    for (const b of ['A', 'C', 'G', 'T', 'N'] as const) expect(complement(complement(b))).toBe(b);
    expect(complement('A')).toBe('T');
    expect(complement('G')).toBe('C');
  });

  it('wraps indices into [0, n)', () => {
    fc.assert(
      fc.property(fc.integer({ min: -1e9, max: 1e9 }), fc.integer({ min: 1, max: 1e6 }), (i, n) => {
        const w = wrapIndex(i, n);
        expect(w).toBeGreaterThanOrEqual(0);
        expect(w).toBeLessThan(n);
        expect(Math.abs((i - w) % n)).toBe(0);
      }),
    );
  });

  it('a circular sequence repeats for ever; a linear one stops at its ends', () => {
    const c = seq('ACGT', true);
    const l = seq('ACGT', false);
    expect(baseAt(c, -1)).toBe('T');
    expect(baseAt(c, 4)).toBe('A');
    expect(baseAt(c, 4001)).toBe('C');
    expect(baseAt(l, -1)).toBeNull();
    expect(baseAt(l, 4)).toBeNull();
    expect(baseAt(l, 3)).toBe('T');
  });

  it('counts any range by prefix sums, matching a direct count (wrapping on circles)', () => {
    fc.assert(
      fc.property(
        fc.string({ unit: fc.constantFrom('A', 'C', 'G', 'T', 'N'), minLength: 1, maxLength: 60 }),
        fc.boolean(),
        fc.integer({ min: -200, max: 200 }),
        fc.integer({ min: 0, max: 250 }),
        (bases, circular, start, len) => {
          const s = seq(bases, circular);
          const got = countRange(buildComposition(s), start, start + len);
          const want = [0, 0, 0, 0, 0];
          for (let i = start; i < start + len; i++) {
            const b = baseAt(s, i);
            if (b) want['ACGTN'.indexOf(b)]!++;
          }
          expect(got).toEqual(want);
        },
      ),
    );
  });

  it('rejects files that are not sequences, in plain words', () => {
    expect(() => parseSequence({ name: 'x', bases: 'ACGU' })).toThrow(/A, C, G, T or N/);
    expect(() => parseSequence({ name: 'x', bases: '' })).toThrow(/no bases/);
    expect(() => parseSequence({ name: 'x', bases: 'ACGT', genes: [{ segments: [[1, 9]] }] })).toThrow(/outside/);
  });
});

describe('PhiX174 (the default sequence)', () => {
  it('is the 5,386-base circular genome with 44.7% GC', () => {
    expect(phix.bases.length).toBe(5386);
    expect(phix.circular).toBe(true);
    const gc = (phix.bases.match(/[GC]/g)?.length ?? 0) / phix.bases.length;
    expect(gc).toBeCloseTo(0.447, 2);
  });

  it('has its eleven genes, each a whole number of codons from a start codon to a stop codon', () => {
    expect(phix.genes.map((g) => g.name)).toEqual(['A', 'A*', 'B', 'K', 'C', 'D', 'E', 'J', 'F', 'G', 'H']);
    const n = phix.bases.length;
    for (const g of phix.genes) {
      const s = geneSpan(g, n);
      const cds = Array.from({ length: s.end - s.start }, (_, k) => baseAt(phix, s.start + k)).join('');
      expect(cds.length % 3, g.name).toBe(0);
      expect(['ATG', 'GTG', 'TTG'], g.name).toContain(cds.slice(0, 3));
      expect(['TAA', 'TAG', 'TGA'], g.name).toContain(cds.slice(-3));
    }
  });

  it('runs genes A and B across the origin, and puts overlapping genes on separate lanes', () => {
    const n = phix.bases.length;
    const a = phix.genes.find((g) => g.name === 'A')!;
    expect(geneSpan(a, n)).toEqual({ start: 3980, end: n + 136 });
    expect(genesAt(phix, 0).map((g) => g.name)).toEqual(['A', 'A*', 'B']);
    expect(genesAt(phix, 600).map((g) => g.name)).toEqual(['D', 'E']);
    expect(genesAt(phix, 980)).toEqual([]);
  });

  it('lays the genes in one row, the stretches two share listed once with both', () => {
    const cover = geneCover(phix);
    const names = (c: { genes: readonly number[] }): string => c.genes.map((k) => phix.genes[k]!.name).join('+');
    // No piece overlaps the next, and each lists the genes genesAt finds in its middle.
    cover.forEach((c, k) => {
      expect(c.end).toBeGreaterThan(c.start);
      if (k > 0) expect(c.start).toBeGreaterThanOrEqual(cover[k - 1]!.end);
      expect(names(c)).toBe(genesAt(phix, Math.floor((c.start + c.end) / 2)).map((g) => g.name).join('+'));
    });
    expect(cover.some((c) => names(c) === 'D+E')).toBe(true);
    // A, A* and B cross the origin: the first piece of the row is theirs.
    expect(cover[0]!.start).toBe(0);
    expect(cover[0]!.genes.length).toBeGreaterThan(1);
    const two = parseSequence({ name: 't', bases: 'ACGT'.repeat(10), circular: false, genes: [
      { name: 'x', strand: 1, segments: [[1, 20]] }, { name: 'y', strand: -1, segments: [[11, 30]] },
    ] });
    expect(geneCover(two)).toEqual([{ start: 0, end: 10, genes: [0] }, { start: 10, end: 20, genes: [0, 1] }, { start: 20, end: 30, genes: [1] }]);
  });
});
