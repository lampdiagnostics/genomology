// Reading annotation: GenBank flat files (.gbk, .gb: sequence and features together) and
// GFF3 (.gff: features, with or without the sequence after a ##FASTA line). What is kept is
// what the viewer draws: for each coding sequence or RNA gene, its name, product, strand
// and place. One pass over the lines; a 12 MB GenBank file takes a fraction of a second.

import type { Gene } from './sequence';

export interface AnnotatedRecord {
  readonly name: string;
  readonly description: string;
  /** What the file says; null when it does not say. */
  readonly circular: boolean | null;
  readonly bases: string;
  readonly genes: readonly Gene[];
}

/** The features drawn as genes. A file with none of these falls back to its `gene` features. */
const WANTED = new Set(['CDS', 'rRNA', 'tRNA', 'ncRNA', 'tmRNA', 'misc_RNA']);

export type FileKind = 'GenBank' | 'GFF' | 'sequence';

/** What kind of file this is, from how it starts (not from its name). */
export function fileKind(head: string): FileKind {
  const t = head.replace(/^﻿/, '').trimStart();
  if (t.startsWith('LOCUS')) return 'GenBank';
  if (t.startsWith('##gff-version')) return 'GFF';
  // A GFF without its first line: nine tab-separated columns with numbers in the fourth and fifth.
  const line = t.split('\n').find((l) => l.length > 0 && !l.startsWith('#'));
  if (line) {
    const c = line.split('\t');
    if (c.length >= 9 && /^\d+$/.test(c[3]!) && /^\d+$/.test(c[4]!)) return 'GFF';
  }
  return 'sequence';
}

function makeGene(type: string, strand: 1 | -1, pieces: [number, number][], length: number, q: { gene?: string; locus_tag?: string; product?: string; name?: string; id?: string }): Gene | null {
  if (pieces.length === 0) return null;
  // A piece that starts before the one ahead of it has crossed the origin of a circle: keep
  // the two runs. Any other join (rare in bacteria) is drawn as one span from end to end.
  let segments: [number, number][];
  const wraps = pieces.some((p, k) => k > 0 && p[0] < pieces[k - 1]![0]);
  if (wraps && length > 0) {
    const turn = pieces.findIndex((p, k) => k > 0 && p[0] < pieces[k - 1]![0]);
    segments = [
      [Math.min(...pieces.slice(0, turn).map((p) => p[0])), length],
      [1, Math.max(...pieces.slice(turn).map((p) => p[1]))],
    ];
  } else {
    segments = [[Math.min(...pieces.map((p) => p[0])), Math.max(...pieces.map((p) => p[1]))]];
  }
  const name = q.gene || q.name || q.locus_tag || q.id || type;
  return { name, product: q.product || (type === 'CDS' || type === 'gene' ? '' : type), strand, segments };
}

/** `complement(join(12..40,<50..>80))` → strand and 1-based inclusive pieces. */
export function parseLocation(loc: string): { strand: 1 | -1; pieces: [number, number][] } {
  const strand = loc.includes('complement') ? -1 : 1;
  const pieces: [number, number][] = [];
  const re = /[<>]?(\d+)(?:\.\.[<>]?(\d+))?/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(loc))) {
    const a = Number(m[1]);
    const b = m[2] === undefined ? a : Number(m[2]);
    pieces.push([Math.min(a, b), Math.max(a, b)]);
  }
  return { strand, pieces };
}

export function parseGenBank(text: string): AnnotatedRecord[] {
  const records: AnnotatedRecord[] = [];
  const n = text.length;
  let i = 0;
  let name = '';
  let description = '';
  let circular: boolean | null = null;
  let declared = 0;
  let wanted: Gene[] = [];
  let fallback: Gene[] = [];
  let mode: 'head' | 'features' | 'origin' = 'head';
  let bases = new Uint8Array(0);
  let o = 0;
  // The feature being read.
  let type = '';
  let loc = '';
  let q: Record<string, string> = {};
  let open = ''; // a qualifier whose quoted value runs on
  let inDefinition = false;
  const decoder = new TextDecoder('latin1');

  const endFeature = (): void => {
    if (type && (WANTED.has(type) || type === 'gene')) {
      const { strand, pieces } = parseLocation(loc);
      const g = makeGene(type, strand, pieces, declared, q);
      if (g) (type === 'gene' ? fallback : wanted).push(g);
    }
    type = '';
    loc = '';
    q = {};
    open = '';
  };
  const endRecord = (): void => {
    endFeature();
    if (o > 0 || wanted.length > 0 || fallback.length > 0) {
      records.push({
        name: name || `sequence ${records.length + 1}`,
        description: description.replace(/\s+/g, ' ').replace(/\.$/, '').trim(),
        circular,
        bases: decoder.decode(bases.subarray(0, o)),
        genes: wanted.length > 0 ? wanted : fallback,
      });
    }
    name = '';
    description = '';
    circular = null;
    declared = 0;
    wanted = [];
    fallback = [];
    mode = 'head';
    bases = new Uint8Array(0);
    o = 0;
    inDefinition = false;
  };

  while (i < n) {
    let e = text.indexOf('\n', i);
    if (e < 0) e = n;
    const c0 = text.charCodeAt(i);
    if (mode === 'origin') {
      if (c0 === 47 /* / */ && text.charCodeAt(i + 1) === 47) endRecord();
      else {
        if (o + (e - i) > bases.length) {
          const bigger = new Uint8Array(Math.max(bases.length * 2, o + (e - i), 1 << 16));
          bigger.set(bases.subarray(0, o));
          bases = bigger;
        }
        for (let k = i; k < e; k++) {
          const c = text.charCodeAt(k) & 0xdf; // upper case
          if (c < 65 || c > 90) continue;
          bases[o++] = c === 65 || c === 67 || c === 71 || c === 84 ? c : 78;
        }
      }
    } else if (c0 !== 32 /* a keyword at the start of the line */) {
      const line = text.slice(i, text.charCodeAt(e - 1) === 13 ? e - 1 : e);
      inDefinition = false;
      if (line.startsWith('LOCUS')) {
        endRecord();
        const t = line.split(/\s+/);
        name = t[1] ?? '';
        declared = Number(t[2]) || 0;
        circular = /\bcircular\b/i.test(line) ? true : /\blinear\b/i.test(line) ? false : null;
        if (declared > 0) bases = new Uint8Array(declared);
      } else if (line.startsWith('DEFINITION')) {
        description = line.slice(12);
        inDefinition = true;
      } else if (line.startsWith('FEATURES')) mode = 'features';
      else if (line.startsWith('ORIGIN')) {
        endFeature();
        mode = 'origin';
      } else if (line.startsWith('//')) endRecord();
      else if (mode === 'features') endFeature(); // CONTIG, BASE COUNT …
    } else if (mode === 'head') {
      if (inDefinition) description += ' ' + text.slice(i, e).trim();
    } else {
      // In the features table: a key in column 6, or a location or qualifier in column 22.
      if (text.charCodeAt(i + 5) !== 32) {
        endFeature();
        const line = text.slice(i, e).trim();
        const sp = line.search(/\s/);
        type = sp < 0 ? line : line.slice(0, sp);
        loc = sp < 0 ? '' : line.slice(sp).trim();
      } else if (type && (WANTED.has(type) || type === 'gene')) {
        const line = text.slice(i, e).trim();
        if (open) {
          if (open === 'product' || open === 'gene' || open === 'locus_tag') q[open] += ' ' + line.replace(/"$/, '');
          if (line.endsWith('"')) open = '';
        } else if (line.charCodeAt(0) === 47) {
          const eq = line.indexOf('=');
          const key = eq < 0 ? line.slice(1) : line.slice(1, eq);
          let value = eq < 0 ? '' : line.slice(eq + 1);
          const quoted = value.startsWith('"');
          const closed = !quoted || (value.length > 1 && value.endsWith('"'));
          if (quoted) value = value.slice(1, closed ? -1 : undefined);
          if (key === 'product' || key === 'gene' || key === 'locus_tag') q[key] = value;
          if (!closed) open = key;
        } else if (Object.keys(q).length === 0) loc += line; // a location that runs on
      }
    }
    i = e + 1;
  }
  endRecord();
  return records;
}

export interface GffFile {
  /** Genes by the name of the sequence they are on, in that sequence's own positions. */
  readonly genes: Map<string, Gene[]>;
  /** Where the sequence starts (after a ##FASTA line), or −1 if the file has none. */
  readonly fastaAt: number;
}

const unescape = (s: string): string => {
  if (!s.includes('%')) return s;
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
};

export function parseGff(text: string): GffFile {
  const wanted = new Map<string, Gene[]>();
  const fallback = new Map<string, Gene[]>();
  const n = text.length;
  let i = 0;
  let fastaAt = -1;
  while (i < n) {
    let e = text.indexOf('\n', i);
    if (e < 0) e = n;
    const c0 = text.charCodeAt(i);
    if (c0 === 35 /* # */) {
      if (text.startsWith('##FASTA', i)) {
        fastaAt = Math.min(n, e + 1);
        break;
      }
    } else if (c0 === 62 /* > : a FASTA section without its ##FASTA line */) {
      fastaAt = i;
      break;
    } else if (e > i) {
      const c = text.slice(i, text.charCodeAt(e - 1) === 13 ? e - 1 : e).split('\t');
      const type = c[2];
      if (c.length >= 9 && type && (WANTED.has(type) || type === 'gene')) {
        const a = Number(c[3]);
        const b = Number(c[4]);
        if (a > 0 && b >= a) {
          const q: Record<string, string> = {};
          for (const kv of c[8]!.split(';')) {
            const eq = kv.indexOf('=');
            if (eq > 0) q[kv.slice(0, eq).trim().toLowerCase()] = unescape(kv.slice(eq + 1).trim());
          }
          const g = makeGene(type, c[6] === '-' ? -1 : 1, [[a, b]], 0, {
            ...(q.gene ? { gene: q.gene } : {}),
            ...(q.name ? { name: q.name } : {}),
            ...(q.locus_tag ? { locus_tag: q.locus_tag } : {}),
            ...(q.id ? { id: q.id } : {}),
            ...(q.product ? { product: q.product } : {}),
          });
          const seqid = unescape(c[0]!);
          const into = type === 'gene' ? fallback : wanted;
          if (g) {
            const list = into.get(seqid);
            if (list) list.push(g);
            else into.set(seqid, [g]);
          }
        }
      }
    }
    i = e + 1;
  }
  // A sequence with no coding or RNA features gets its `gene` features instead.
  for (const [seqid, list] of fallback) if (!wanted.has(seqid)) wanted.set(seqid, list);
  return { genes: wanted, fastaAt };
}
