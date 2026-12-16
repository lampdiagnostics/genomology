import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import phixJson from '../../content/sequences/phix-illumina.json';
import {
  baseAt, buildComposition, complement, countRange, geneLanes, geneSpan, genesAt, parseSequence, Unknown, wrapIndex,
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
    const gc = (String(phix.bases).match(/[GC]/g)?.length ?? 0) / phix.bases.length;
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

  it('levels overlapping genes apart, each strand among its own', () => {
    const lanes = geneLanes(phix);
    const byName = Object.fromEntries(phix.genes.map((g, k) => [g.name, lanes[k]]));
    expect(byName.D).not.toBe(byName.E);
    expect(new Set([byName.A, byName['A*'], byName.B]).size).toBe(3);
    // Two genes that overlap on opposite strands are on opposite sides: both stay nearest the molecule.
    const two = parseSequence({ name: 't', bases: 'ACGT'.repeat(10), circular: false, genes: [
      { name: 'x', strand: 1, segments: [[1, 20]] }, { name: 'y', strand: -1, segments: [[11, 30]] }, { name: 'z', strand: 1, segments: [[15, 25]] },
    ] });
    expect(geneLanes(two)).toEqual([0, 0, 1]);
    // All on one side, they are levelled together.
    expect(geneLanes(two, false)).toEqual([0, 1, 2]);
  });
});

describe('a sequence of unknown letters', () => {
  const human: Sequence = { ...seq('A', true), bases: new Unknown(3_117_292_070) };
  it('is as long as it says, reads N everywhere, and holds nothing', () => {
    expect(human.bases.length).toBe(3_117_292_070);
    expect(baseAt(human, 0)).toBe('N');
    expect(baseAt(human, 3_000_000_000)).toBe('N');
    expect(buildComposition(human).marks.length).toBe(0);
  });
  it('counts as all N over any stretch', () => {
    const c = buildComposition(human);
    expect(countRange(c, 1_000_000_000, 3_000_000_000)).toEqual([0, 0, 0, 0, 2_000_000_000]);
    expect(countRange(c, 5, 5)).toEqual([0, 0, 0, 0, 0]);
  });
});
