// Translation: what three bases would make, read as a codon. The standard genetic code
// (NCBI translation table 1; table 11, for bacteria, archaea and their viruses, gives the same
// amino acids). Nothing is kept per base: a codon's three letters are looked up as they are drawn.

import { partIndexAt, wrapIndex, type Gene, type Sequence } from './sequence';

/** The twenty amino acids by their one-letter names, then a stop (*) and an unknown (X: a codon with an N in it). */
export const AMINO_LETTERS = 'ACDEFGHIKLMNPQRSTVWY*X';

// Codons in the order T C A G at each of the three places.
const CODE = 'FFLLSSSSYY**CC*WLLLLPPPPHHQQRRRRIIIMTTTTNNKKSSRRVVVVAAAADDEEGGGG';
/** T C A G → 0 1 2 3 (either case); anything else −1. */
const place = (code: number): number => {
  switch (code & ~32) {
    case 84: return 0;
    case 67: return 1;
    case 65: return 2;
    case 71: return 3;
    default: return -1;
  }
};

/** The amino acid of a codon given as three letters' codes, 5′→3′. */
export function aminoOf(a: number, b: number, c: number): string {
  const i = place(a), j = place(b), k = place(c);
  return i < 0 || j < 0 || k < 0 ? 'X' : CODE.charAt(i * 16 + j * 4 + k);
}

/** The complement of a base, as a letter's code: T→A, C→G, A→T, G→C; anything else N. */
const comp = (code: number): number => {
  const q = place(code);
  return q < 0 ? 78 : q === 0 ? 65 : q === 1 ? 71 : q === 2 ? 84 : 67;
};

/** A codon in place: what it makes, and which of its strand's three rows it is written in (0, 1, 2). */
export interface Codon {
  readonly aa: string;
  readonly row: 0 | 1 | 2;
}

/** The codon that begins at base i (0-based; any integer, round and round a circle).
 * strand 1: read along the sequence as given, so it is i, i + 1, i + 2. strand −1: read along
 * the complement the other way, so it is the complements of i, i − 1, i − 2.
 *
 * A sequence that is a circle in reality is read on through the join of its end and its start:
 * its three rows run unbroken round and round, and a gene across the origin is read whole. (When
 * its length is not a multiple of three, a row's frame number, counted from base 1, is therefore
 * a different one on the far side of the origin: frameNumber.) A sequence with two ends, and each
 * sequence of a file laid end to end, is read from its own first base (or back from its own last)
 * and a codon cut short by an end is not read: null. */
export function codonAt(seq: Sequence, i: number, strand: 1 | -1): Codon | null {
  const n = seq.bases.length;
  if (n < 3) return null;
  i = Math.floor(i);
  const b = seq.bases;
  if (seq.circular && !seq.linear && !seq.parts) {
    const at = (j: number): number => b.charCodeAt(wrapIndex(j, n));
    return strand === 1
      ? { aa: aminoOf(at(i), at(i + 1), at(i + 2)), row: wrapIndex(i, 3) as 0 | 1 | 2 }
      : { aa: aminoOf(comp(at(i)), comp(at(i - 1)), comp(at(i - 2))), row: wrapIndex(n - 1 - i, 3) as 0 | 1 | 2 };
  }
  if (!seq.circular && (i < 0 || i >= n)) return null;
  const w = wrapIndex(i, n);
  // The stretch read as one: the whole sequence, or the one of a file's sequences that base is in.
  const part = seq.parts?.[partIndexAt(seq, w)];
  const start = part ? part.start : 0;
  const length = part ? part.length : n;
  if (strand === 1) {
    const off = w - start;
    if (off + 3 > length) return null;
    return { aa: aminoOf(b.charCodeAt(w), b.charCodeAt(w + 1), b.charCodeAt(w + 2)), row: (off % 3) as 0 | 1 | 2 };
  }
  const off = start + length - 1 - w;
  if (off + 3 > length) return null;
  return { aa: aminoOf(comp(b.charCodeAt(w)), comp(b.charCodeAt(w - 1)), comp(b.charCodeAt(w - 2))), row: (off % 3) as 0 | 1 | 2 };
}

/** The frame number (1, 2, 3) of a row where base i is, counted from the ends of the sequence
 * (or of the one of a file's sequences that base is in): +1 begins at its first base, −1 at its last. */
export function frameNumber(seq: Sequence, i: number, strand: 1 | -1, row: 0 | 1 | 2): 1 | 2 | 3 {
  const n = seq.bases.length;
  if (!(seq.circular && !seq.linear && !seq.parts)) return (row + 1) as 1 | 2 | 3;
  // Read on through the join: the rows keep their places, and their numbers shift by the length mod 3 each lap.
  const lap = Math.floor(Math.floor(i) / n);
  return (wrapIndex(strand === 1 ? row - lap * n : row + lap * n, 3) + 1) as 1 | 2 | 3;
}

/** A stretch of a gene that is read without a break, and where its codons begin: 0-based,
 * half-open, in the same unwrapped positions as geneSpan (past the length where the gene runs
 * across the origin). Forward, codons begin at first, first + 3, …; reverse, at first, first − 3, … */
export interface CodingPiece {
  readonly start: number;
  readonly end: number;
  readonly first: number;
}

/** The pieces of a gene, each with its codons' places: one piece for a gene in one stretch
 * (running across the origin or not), one for each segment of a join, in step with the bases
 * already read before it. */
export function codingPieces(gene: Gene, length: number): CodingPiece[] {
  const spans: { start: number; end: number }[] = [];
  let offset = 0;
  let prev = -Infinity;
  for (const [a, b] of gene.segments) {
    if (a < prev) offset += length;
    prev = a;
    const last = spans[spans.length - 1];
    if (last && last.end === a - 1 + offset) last.end = b + offset;
    else spans.push({ start: a - 1 + offset, end: b + offset });
  }
  const out: CodingPiece[] = [];
  let read = 0;
  for (const sp of gene.strand === 1 ? spans : [...spans].reverse()) {
    const skip = (3 - (read % 3)) % 3;
    out.push({ start: sp.start, end: sp.end, first: gene.strand === 1 ? sp.start + skip : sp.end - 1 - skip });
    read += sp.end - sp.start;
  }
  return out;
}
