// Sequences: bases, genes, circular wrap-around and fast composition counts.
// Positions inside the code are 0-based base-pair indices (any integer; a circular
// sequence repeats forever both ways). On screen they are shown 1-based.

export type Base = 'A' | 'C' | 'G' | 'T' | 'N';
export const BASES: readonly Base[] = ['A', 'C', 'G', 'T', 'N'];

export interface Gene {
  readonly name: string;
  readonly product: string;
  /** +1: read 5'→3' along the sequence as given (strand I); −1: on the complement. */
  readonly strand: 1 | -1;
  /** 1-based inclusive segments, as in GenBank (a join across the origin has two). */
  readonly segments: readonly (readonly [number, number])[];
}

export interface Sequence {
  readonly name: string;
  readonly title: string;
  readonly description: string;
  readonly source: string;
  readonly circular: boolean;
  readonly bases: string;
  readonly genes: readonly Gene[];
  /** A file of several sequences (contigs, a chromosome and its plasmids) laid end to end
   * as one: where each begins and how long it is. Absent for a single sequence. Bases and
   * genes are in the joined positions. */
  readonly parts?: readonly Part[];
}

export interface Part {
  readonly name: string;
  readonly description: string;
  /** Index of its first base in the joined sequence (0-based). */
  readonly start: number;
  readonly length: number;
  /** Whether it is itself a circle (so its file says, or by default). Laid end to end, the
   * parts go round together as one wheel. */
  readonly circular: boolean;
}

/** Which part holds index i (−1: none, or the sequence has no parts). Round a circle, any index. */
export function partIndexAt(seq: Sequence, at: number): number {
  const parts = seq.parts;
  const n = seq.bases.length;
  if (!parts || n === 0) return -1;
  const i = seq.circular ? wrapIndex(Math.floor(at), n) : at;
  if (i < 0 || i >= n) return -1;
  let lo = 0;
  let hi = parts.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (parts[mid]!.start <= i) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

/** A span in base-pair indices, 0-based, half-open [start, end). end may exceed the
 * length for a circular feature that runs across the origin. */
export interface Span {
  readonly start: number;
  readonly end: number;
}

const COMPLEMENT: Record<Base, Base> = { A: 'T', T: 'A', C: 'G', G: 'C', N: 'N' };

export function complement(b: Base): Base {
  return COMPLEMENT[b];
}

export function toBase(ch: string): Base {
  const u = ch.toUpperCase();
  return u === 'A' || u === 'C' || u === 'G' || u === 'T' ? u : 'N';
}

/** Mathematical modulo: always in [0, n). */
export function wrapIndex(i: number, n: number): number {
  return ((i % n) + n) % n;
}

/** The base at index i of strand I, or null beyond the ends of a linear sequence. */
export function baseAt(seq: Sequence, i: number): Base | null {
  const n = seq.bases.length;
  if (n === 0) return null;
  if (!seq.circular && (i < 0 || i >= n)) return null;
  return toBase(seq.bases.charAt(wrapIndex(i, n)));
}

/** Every segment of a gene as one continuous span (joins across the origin are merged). */
export function geneSpan(gene: Gene, length: number): Span {
  const segs = gene.segments;
  const first = segs[0];
  if (!first) return { start: 0, end: 0 };
  const start = first[0] - 1;
  let end = first[1];
  let offset = 0;
  let prevStart = first[0];
  for (let k = 1; k < segs.length; k++) {
    const s = segs[k];
    if (!s) continue;
    // A later segment that starts before the previous one has crossed the origin.
    if (s[0] < prevStart) offset += length;
    prevStart = s[0];
    end = Math.max(end, s[1] + offset);
  }
  return { start, end };
}

/** Genes covering index i (wrapped for circular sequences). */
export function genesAt(seq: Sequence, i: number): Gene[] {
  const n = seq.bases.length;
  if (n === 0) return [];
  if (!seq.circular && (i < 0 || i >= n)) return [];
  const w = wrapIndex(i, n);
  return seq.genes.filter((g) => {
    const s = geneSpan(g, n);
    return (w >= s.start && w < s.end) || (w + n >= s.start && w + n < s.end);
  });
}

/** A stretch of the sequence and the genes that lie over it (indices into seq.genes). */
export interface Cover {
  readonly start: number;
  readonly end: number;
  readonly genes: readonly number[];
}

/** The genes as one row: the stretches each covered by the same genes, in order, none
 * overlapping another, within [0, length). Where two genes overlap, the stretch they share is
 * one piece listing both. A gene across the origin of a circular sequence is in two pieces. */
export function geneCover(seq: Sequence): Cover[] {
  const n = seq.bases.length;
  const edges: { at: number; gene: number; on: boolean }[] = [];
  const add = (start: number, end: number, gene: number): void => {
    const a = Math.max(0, start);
    const b = Math.min(n, end);
    if (b <= a) return;
    edges.push({ at: a, gene, on: true }, { at: b, gene, on: false });
  };
  seq.genes.forEach((g, k) => {
    const sp = geneSpan(g, n);
    add(sp.start, sp.end, k);
    if (seq.circular && sp.end > n) add(0, Math.min(sp.end - n, sp.start), k);
  });
  edges.sort((u, v) => u.at - v.at || Number(u.on) - Number(v.on));
  const cover: Cover[] = [];
  const active: number[] = [];
  let at = 0;
  for (const e of edges) {
    if (e.at > at && active.length > 0) cover.push({ start: at, end: e.at, genes: [...active].sort((u, v) => u - v) });
    at = e.at;
    if (e.on) active.push(e.gene);
    else active.splice(active.indexOf(e.gene), 1);
  }
  return cover;
}

/** Counts of A, C, G, T, N along strand I, kept at every STRIDE-th index, so the composition
 * of any range costs two short scans whatever the sequence's length (a 10 Mb genome keeps
 * about 3 MB of counts, where a full prefix table would need 200 MB). */
export interface Composition {
  readonly length: number;
  readonly circular: boolean;
  readonly bases: string;
  /** marks[k·5 + b] = count of base b in [0, k·STRIDE). */
  readonly marks: Uint32Array;
}

export const STRIDE = 64;

/** Index into BASES for a character code (anything but A, C, G, T in either case is N). */
const CODE = new Uint8Array(256).fill(4);
for (const [ch, k] of [['A', 0], ['C', 1], ['G', 2], ['T', 3]] as const) {
  CODE[ch.charCodeAt(0)] = k;
  CODE[ch.toLowerCase().charCodeAt(0)] = k;
}

export function buildComposition(seq: Sequence): Composition {
  const bases = seq.bases;
  const n = bases.length;
  const marks = new Uint32Array((Math.floor(n / STRIDE) + 1) * 5);
  const run = [0, 0, 0, 0, 0];
  for (let i = 0; i < n; i++) {
    if (i % STRIDE === 0) marks.set(run, (i / STRIDE) * 5);
    run[CODE[bases.charCodeAt(i) & 255]!]!++;
  }
  if (n % STRIDE === 0) marks.set(run, (n / STRIDE) * 5);
  return { length: n, circular: seq.circular, bases, marks };
}

/** Counts in [0, i) for 0 ≤ i ≤ length, written into out. */
function prefixAt(c: Composition, i: number, out: number[]): void {
  const k = Math.floor(i / STRIDE);
  for (let b = 0; b < 5; b++) out[b] = c.marks[k * 5 + b]!;
  for (let j = k * STRIDE; j < i; j++) out[CODE[c.bases.charCodeAt(j) & 255]!]!++;
}

/** Counts [A, C, G, T, N] in [start, end) of strand I. Circular sequences wrap
 * (a range longer than the sequence counts it more than once); linear ones are cut at the ends. */
export function countRange(c: Composition, start: number, end: number): number[] {
  const n = c.length;
  const out = [0, 0, 0, 0, 0];
  if (n === 0 || end <= start) return out;
  const lo = [0, 0, 0, 0, 0];
  const hi = [0, 0, 0, 0, 0];
  if (!c.circular) {
    prefixAt(c, Math.max(0, Math.min(n, start)), lo);
    prefixAt(c, Math.max(0, Math.min(n, end)), hi);
    for (let k = 0; k < 5; k++) out[k] = hi[k]! - lo[k]!;
    return out;
  }
  // Circular: whole laps plus a remainder.
  const total = [0, 0, 0, 0, 0];
  prefixAt(c, n, total);
  const lapsLo = Math.floor(start / n);
  const lapsHi = Math.floor(end / n);
  prefixAt(c, start - lapsLo * n, lo);
  prefixAt(c, end - lapsHi * n, hi);
  for (let k = 0; k < 5; k++) out[k] = (lapsHi - lapsLo) * total[k]! + hi[k]! - lo[k]!;
  return out;
}

/** Validate a sequence file (content/sequences/*.json). Throws a plain-language error. */
export function parseSequence(json: unknown): Sequence {
  if (typeof json !== 'object' || json === null) throw new Error('A sequence file must be a JSON object.');
  const o = json as Record<string, unknown>;
  const str = (k: string): string => {
    const v = o[k];
    if (typeof v !== 'string') throw new Error(`The sequence file needs "${k}" as text.`);
    return v;
  };
  const bases = str('bases').replace(/\s+/g, '').toUpperCase();
  if (bases.length === 0) throw new Error('The sequence has no bases.');
  if (/[^ACGTN]/.test(bases)) throw new Error('Bases must be A, C, G, T or N.');
  const genesRaw = Array.isArray(o.genes) ? o.genes : [];
  const genes: Gene[] = genesRaw.map((g, k) => {
    const r = g as Record<string, unknown>;
    const segs = Array.isArray(r.segments) ? r.segments : [];
    const segments = segs.map((s) => {
      if (!Array.isArray(s) || s.length !== 2 || !s.every((v) => Number.isInteger(v) && v >= 1 && v <= bases.length))
        throw new Error(`Gene ${k + 1} has a segment outside the sequence.`);
      return [s[0] as number, s[1] as number] as const;
    });
    if (segments.length === 0) throw new Error(`Gene ${k + 1} has no segments.`);
    return {
      name: typeof r.name === 'string' ? r.name : `gene ${k + 1}`,
      product: typeof r.product === 'string' ? r.product : '',
      strand: r.strand === -1 ? -1 : 1,
      segments,
    };
  });
  return {
    name: str('name'),
    title: typeof o.title === 'string' ? o.title : str('name'),
    description: typeof o.description === 'string' ? o.description : '',
    source: typeof o.source === 'string' ? o.source : '',
    circular: o.circular === true,
    bases,
    genes,
  };
}
