// Sequences: bases, genes, circular wrap-around and fast composition counts.
// Positions inside the code are 0-based base-pair indices (any integer; a circular
// sequence repeats forever both ways). On screen they are shown 1-based.

import type { Overlay } from './overlay';
export type Base = 'A' | 'C' | 'G' | 'T' | 'N';
export const BASES: readonly Base[] = ['A', 'C', 'G', 'T', 'N'];

/** The letters of a sequence, as far as drawing needs them. A string is one; so is `Unknown`. */
export interface Bases {
  readonly length: number;
  charAt(i: number): string;
  charCodeAt(i: number): number;
}

/** A sequence of a known length whose letters are not held: every base reads N. It costs no
 * memory, so a model of a whole genome can be as long as the genome is (3,100,000,000 for the
 * human) and be zoomed into like any other, down to its grey N pairs. */
export class Unknown implements Bases {
  constructor(readonly length: number) {}
  charAt(): string { return 'N'; }
  charCodeAt(): number { return 78; }
}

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
  /** It has two ends in reality, and is closed into a circle only for viewing (see `asCircle`):
   * the place where its end meets its start is marked. */
  readonly linear?: true;
  readonly bases: Bases;
  readonly genes: readonly Gene[];
  /** A file of several sequences (contigs, a chromosome and its plasmids) laid end to end
   * as one: where each begins and how long it is. Absent for a single sequence. Bases and
   * genes are in the joined positions. */
  readonly parts?: readonly Part[];
  /** The parts are chromosomes: at the widest view they are shown in their condensed shape, side by side. */
  readonly karyotype?: boolean;
  /** This sequence is one chromosome: its condensed shape is drawn beside it, with the place in view marked on it. */
  readonly chromosome?: { readonly centromere?: number };
  /** The catalogue entry it is a model of (app/references.ts), and which of that entry's parts, if one alone. */
  readonly reference?: { readonly id: string; readonly part?: number };
  /** Its linear parts are chromosomes of a cell with a nucleus: in their condensed shape each is drawn as two sister chromatids. */
  readonly paired?: true;
  /** Other labelling laid on it besides its genes, each drawn as a ring of its own (core/overlay.ts). */
  readonly overlays?: readonly Overlay[];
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
  /** Where its centromere is, counted from its start (for a chromosome drawn in its condensed shape). */
  readonly centromere?: number;
  /** Its true length in base pairs, where a position of the sequence stands for more than one. */
  readonly bp?: number;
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

/** Levels, so that genes which overlap do not sit on each other: one level number for each
 * gene, 0 the nearest the molecule. Genes read along the sequence as given and genes on the
 * complement are levelled apart, each among their own, because they are shown on opposite
 * sides of the molecule. */
export function geneLanes(seq: Sequence, apart = true): number[] {
  const lanes = new Array<number>(seq.genes.length).fill(0);
  // (Not apart: all the genes are shown on one side, and are levelled together.)
  for (const strand of apart ? [1, -1] as const : [0] as const) {
    const which = seq.genes.map((g, k) => (strand === 0 || g.strand === strand ? k : -1)).filter((k) => k >= 0);
    const own = lanesAmong(which.map((k) => geneSpan(seq.genes[k]!, seq.bases.length)), seq.bases.length, seq.circular);
    which.forEach((k, j) => (lanes[k] = own[j]!));
  }
  return lanes;
}

function lanesAmong(spans: readonly Span[], n: number, circular: boolean): number[] {
  const order = spans.map((_, k) => k).sort((a, b) => spans[a]!.start - spans[b]!.start || spans[b]!.end - spans[a]!.end);
  const laneEnds: Span[][] = [];
  const lanes = new Array<number>(spans.length).fill(0);
  const overlaps = (a: Span, b: Span): boolean => {
    const shifts = circular ? [-n, 0, n] : [0];
    return shifts.some((d) => a.start < b.end + d && b.start + d < a.end);
  };
  if (!circular) {
    // Linear, in order of start: a lane is free once the last gene on it has ended.
    const ends: number[] = [];
    for (const k of order) {
      const sp = spans[k]!;
      let lane = 0;
      while (lane < ends.length && ends[lane]! > sp.start) lane++;
      ends[lane] = sp.end;
      lanes[k] = lane;
    }
    return lanes;
  }
  if (spans.length > 300) {
    // A genome's worth, round a circle: as if linear, then lift onto lanes of their own the few
    // genes that run across the origin and so meet the genes at the start.
    const ends: number[] = [];
    for (const k of order) {
      const sp = spans[k]!;
      let lane = 0;
      while (lane < ends.length && ends[lane]! > sp.start) lane++;
      ends[lane] = sp.end;
      lanes[k] = lane;
    }
    let top = ends.length;
    for (const k of order) {
      const sp = spans[k]!;
      if (sp.end <= n) continue;
      if (order.some((j) => j !== k && lanes[j] === lanes[k] && spans[j]!.start < sp.end - n)) lanes[k] = top++;
    }
    return lanes;
  }
  for (const k of order) {
    const s = spans[k]!;
    let lane = 0;
    while (laneEnds[lane]?.some((t) => overlaps(s, t))) lane++;
    (laneEnds[lane] ??= []).push(s);
    lanes[k] = lane;
  }
  return lanes;
}

/** Counts of A, C, G, T, N along strand I, kept at every STRIDE-th index, so the composition
 * of any range costs two short scans whatever the sequence's length (a 10 Mb genome keeps
 * about 3 MB of counts, where a full prefix table would need 200 MB). */
export interface Composition {
  readonly length: number;
  readonly circular: boolean;
  readonly bases: Bases;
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
  // (Nothing to count where every base is N: see prefixAt.)
  if (bases instanceof Unknown) return { length: n, circular: seq.circular, bases, marks: new Uint32Array(0) };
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
  if (c.marks.length === 0) {
    out[0] = out[1] = out[2] = out[3] = 0;
    out[4] = i;
    return;
  }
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

/** Every molecule is viewed as a circle. One that has two ends in reality is closed for
 * viewing, end to start, and keeps the fact (`linear`), so that the join can be marked and
 * the words can say so. */
export function asCircle(seq: Sequence): Sequence {
  return seq.circular ? seq : { ...seq, circular: true, linear: true };
}
