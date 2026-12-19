import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import phix from '../../content/sequences/phix-illumina.json';
import { aminoOf, codingPieces, codonAt, frameNumber } from './translate';
import { complement, parseSequence, toBase, type Sequence } from './sequence';

const of = (codon: string): string => aminoOf(codon.charCodeAt(0), codon.charCodeAt(1), codon.charCodeAt(2));
const dna = fc.array(fc.constantFrom('A', 'C', 'G', 'T'), { minLength: 3, maxLength: 60 }).map((a) => a.join(''));
const revcomp = (s: string): string => Array.from(s).reverse().map((c) => complement(toBase(c))).join('');

describe('the standard genetic code', () => {
  it('reads known codons', () => {
    expect(of('ATG')).toBe('M');
    expect(of('TGG')).toBe('W');
    expect(['TAA', 'TAG', 'TGA'].map(of)).toEqual(['*', '*', '*']);
    expect(['GCT', 'GCC', 'GCA', 'GCG'].map(of).join('')).toBe('AAAA');
    expect(of('AAA') + of('GAT') + of('TTT') + of('CCC') + of('GGG') + of('CAT')).toBe('KDFPGH');
    expect(of('atg')).toBe('M');
  });
  it('has 61 codons for twenty amino acids and three stops', () => {
    const all = ['T', 'C', 'A', 'G'].flatMap((a) => ['T', 'C', 'A', 'G'].flatMap((b) => ['T', 'C', 'A', 'G'].map((c) => of(a + b + c))));
    expect(all.filter((x) => x === '*').length).toBe(3);
    expect(new Set(all.filter((x) => x !== '*')).size).toBe(20);
  });
  it('a codon with an unknown base is X', () => {
    expect(of('ANG')).toBe('X');
  });
});

const circle = (bases: string): Sequence => ({ name: 's', title: 's', description: '', source: '', circular: true, bases, genes: [] });
const line = (bases: string): Sequence => ({ ...circle(bases), linear: true });

describe('codons along a sequence', () => {
  it('the reverse strand reads as the reverse complement does forward', () => {
    fc.assert(fc.property(dna, (s) => {
      const n = s.length;
      for (const make of [circle, line]) {
        const fwd = make(revcomp(s));
        const rev = make(s);
        for (let i = 0; i < n; i++) expect(codonAt(rev, i, -1)).toEqual(codonAt(fwd, n - 1 - i, 1));
      }
    }));
  });
  it('a sequence with two ends is read from each end, and codons cut short are not read', () => {
    const s = line('ATGAA');
    expect(codonAt(s, 3, 1)).toBeNull();
    expect(codonAt(s, 2, 1)).toEqual({ aa: 'E', row: 2 });
    expect(codonAt(s, 1, -1)).toBeNull();
    expect(codonAt(s, 2, -1)).toEqual({ aa: 'H', row: 2 });
    expect(codonAt(s, 5, 1)).toEqual({ aa: 'M', row: 0 }); // (round the circle it is shown as: its base 1 again)
  });
  it('a circle is read on through its join, each row unbroken', () => {
    const s = circle('ATGAA'); // …ATGAAATGAA…
    expect(codonAt(s, 3, 1)?.aa).toBe('K'); // A A | A
    expect(codonAt(s, 4, 1)?.aa).toBe('N'); // A | A T
    fc.assert(fc.property(dna, fc.integer({ min: -200, max: 200 }), (t, i) => {
      const c = circle(t);
      for (const strand of [1, -1] as const) expect(codonAt(c, i + 3, strand)?.row).toBe(codonAt(c, i, strand)?.row);
    }));
  });
  it('rows are numbered from the ends; round a circle the numbers shift each lap by the length mod 3', () => {
    const c = circle('ATGAA');
    expect([0, 1, 2].map((i) => frameNumber(c, i, 1, codonAt(c, i, 1)!.row))).toEqual([1, 2, 3]);
    expect([4, 3, 2].map((i) => frameNumber(c, i, -1, codonAt(c, i, -1)!.row))).toEqual([1, 2, 3]);
    expect([5, 6, 7].map((i) => frameNumber(c, i, 1, codonAt(c, i, 1)!.row))).toEqual([1, 2, 3]);
    expect(codonAt(c, 5, 1)!.row).toBe(2); // base 1 of the next lap is in the third row
  });
  it('each sequence of a file laid end to end is read on its own', () => {
    const s: Sequence = { ...circle('ATGAAATGG'), parts: [
      { name: 'a', description: '', start: 0, length: 5, circular: false }, { name: 'b', description: '', start: 5, length: 4, circular: false }] };
    expect(codonAt(s, 3, 1)).toBeNull(); // would run from a into b
    expect(codonAt(s, 5, 1)).toEqual({ aa: 'M', row: 0 });
    expect(codonAt(s, 6, 1)).toEqual({ aa: 'W', row: 1 });
    expect(codonAt(s, 6, -1)).toBeNull();
  });
  it('every gene of PhiX174 reads M first and a stop last, in one row, through the origin', () => {
    const seq = parseSequence(phix);
    const n = seq.bases.length;
    for (const g of seq.genes) {
      const pieces = codingPieces(g, n);
      expect(pieces.length).toBe(1);
      const pc = pieces[0]!;
      expect(pc.first).toBe(pc.start);
      expect((pc.end - pc.start) % 3).toBe(0);
      const codons = Array.from({ length: (pc.end - pc.start) / 3 }, (_, k) => codonAt(seq, pc.first + 3 * k, 1)!);
      const protein = codons.map((c) => c.aa).join('');
      expect(protein.startsWith('M')).toBe(true);
      expect(protein.endsWith('*')).toBe(true);
      expect(new Set(codons.map((c) => c.row)).size).toBe(1);
    }
  });
  it('the segments of a join keep step with what was read before them', () => {
    const fwd = codingPieces({ name: 'x', product: '', strand: 1, segments: [[1, 4], [10, 14]] }, 100);
    expect(fwd).toEqual([{ start: 0, end: 4, first: 0 }, { start: 9, end: 14, first: 11 }]);
    const rev = codingPieces({ name: 'x', product: '', strand: -1, segments: [[1, 4], [10, 14]] }, 100);
    expect(rev).toEqual([{ start: 9, end: 14, first: 13 }, { start: 0, end: 4, first: 2 }]);
  });
});
