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

/** Lanes so overlapping genes sit on separate rows. Returns one lane number per gene. */
export function geneLanes(seq: Sequence): number[] {
  const n = seq.bases.length;
  const spans = seq.genes.map((g) => geneSpan(g, n));
  const order = spans.map((_, k) => k).sort((a, b) => spans[a]!.start - spans[b]!.start || spans[b]!.end - spans[a]!.end);
  const laneEnds: Span[][] = [];
  const lanes = new Array<number>(spans.length).fill(0);
  const overlaps = (a: Span, b: Span): boolean => {
    const shifts = seq.circular ? [-n, 0, n] : [0];
    return shifts.some((d) => a.start < b.end + d && b.start + d < a.end);
  };
  for (const k of order) {
    const s = spans[k]!;
    let lane = 0;
    while (laneEnds[lane]?.some((t) => overlaps(s, t))) lane++;
    (laneEnds[lane] ??= []).push(s);
    lanes[k] = lane;
  }
  return lanes;
}

/** Prefix counts of A, C, G, T, N along strand I, for composition of any range in O(1). */
export interface Composition {
  readonly length: number;
  readonly circular: boolean;
  /** prefix[b][i] = count of base b in [0, i). */
  readonly prefix: readonly Uint32Array[];
}

export function buildComposition(seq: Sequence): Composition {
  const n = seq.bases.length;
  const prefix = BASES.map(() => new Uint32Array(n + 1));
  for (let i = 0; i < n; i++) {
    const b = BASES.indexOf(toBase(seq.bases.charAt(i)));
    for (let k = 0; k < BASES.length; k++) prefix[k]![i + 1] = prefix[k]![i]! + (k === b ? 1 : 0);
  }
  return { length: n, circular: seq.circular, prefix };
}

/** Counts [A, C, G, T, N] in [start, end) of strand I. Circular sequences wrap
 * (a range longer than the sequence counts it more than once); linear ones are cut at the ends. */
export function countRange(c: Composition, start: number, end: number): number[] {
  const n = c.length;
  const out = [0, 0, 0, 0, 0];
  if (n === 0 || end <= start) return out;
  if (!c.circular) {
    const a = Math.max(0, Math.min(n, start));
    const b = Math.max(0, Math.min(n, end));
    for (let k = 0; k < 5; k++) out[k] = c.prefix[k]![b]! - c.prefix[k]![a]!;
    return out;
  }
  // Circular: whole laps plus a remainder.
  const at = (k: number, i: number): number => {
    const laps = Math.floor(i / n);
    return laps * c.prefix[k]![n]! + c.prefix[k]![i - laps * n]!;
  };
  for (let k = 0; k < 5; k++) out[k] = at(k, end) - at(k, start);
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
