// Reading sequence files: FASTA (one or many records), FASTQ (each record's bases; the
// qualities are skipped) and plain text. One pass over the file's bytes, no regular
// expressions and no per-line strings, so a 10 MB genome opens in a few tens of milliseconds.
// Bases come out as upper-case A, C, G, T; every other letter (IUPAC codes, U) becomes N.

import type { Sequence } from './sequence';

export interface SequenceRecord {
  /** The first word of the header line. */
  readonly name: string;
  /** The rest of the header line. */
  readonly description: string;
  readonly bases: string;
}

export interface ParsedFile {
  readonly format: 'FASTA' | 'FASTQ' | 'plain text';
  readonly records: readonly SequenceRecord[];
  /** Records left out because the file has more than the limit. */
  readonly skipped: number;
  /** Letters that are not A, C, G, T or N, shown as N. */
  readonly otherLetters: number;
}

const GT = 62; // >
const AT = 64; // @
const PLUS = 43;
const NL = 10;

/** What each byte becomes: 0 = skipped (white space, digits, gaps), otherwise an ASCII base. */
const MAP = new Uint8Array(256);
for (let c = 65; c <= 90; c++) MAP[c] = MAP[c + 32] = 78; // every letter is N …
for (const ch of 'ACGT') MAP[ch.charCodeAt(0)] = MAP[ch.toLowerCase().charCodeAt(0)] = ch.charCodeAt(0); // … but these

export function parseSequenceFile(bytes: Uint8Array, maxRecords = 5000): ParsedFile {
  const n = bytes.length;
  let i = 0;
  if (n >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) i = 3; // byte-order mark
  while (i < n && bytes[i]! <= 32) i++;
  if (i >= n) throw new Error('This file is empty.');
  const first = bytes[i]!;
  const format: ParsedFile['format'] = first === GT ? 'FASTA' : first === AT ? 'FASTQ' : 'plain text';
  if (format === 'plain text' && MAP[first] === 0) throw new Error('This does not look like a FASTA or FASTQ file.');

  const out = new Uint8Array(n);
  const text = new TextDecoder('utf-8');
  const ascii = new TextDecoder('latin1');
  const records: SequenceRecord[] = [];
  let skipped = 0;
  let other = 0;
  let o = 0;
  let header = '';
  let start = 0;

  const lineEnd = (from: number): number => {
    const e = bytes.indexOf(NL, from);
    return e < 0 ? n : e;
  };
  const copyLine = (from: number, to: number): void => {
    for (let k = from; k < to; k++) {
      const b = bytes[k]!;
      const m = MAP[b]!;
      if (m === 0) continue;
      if (m === 78 && b !== 78 && b !== 110) other++;
      out[o++] = m;
    }
  };
  const finish = (): void => {
    if (o > start) {
      if (records.length < maxRecords) {
        const h = header.trim();
        const sp = h.search(/\s/);
        records.push({
          name: (sp < 0 ? h : h.slice(0, sp)) || `sequence ${records.length + 1}`,
          description: sp < 0 ? '' : h.slice(sp + 1).trim(),
          bases: ascii.decode(out.subarray(start, o)),
        });
      } else skipped++;
    }
    start = o;
  };

  if (format === 'FASTQ') {
    while (i < n) {
      while (i < n && bytes[i]! <= 32) i++;
      if (i >= n) break;
      if (bytes[i] !== AT) throw new Error('This FASTQ file is not in the usual four-line form.');
      let e = lineEnd(i);
      header = text.decode(bytes.subarray(i + 1, e));
      i = e + 1;
      // Bases, on one or more lines, up to the line that starts with +.
      while (i < n && bytes[i] !== PLUS) {
        e = lineEnd(i);
        copyLine(i, e);
        i = e + 1;
      }
      const length = o - start;
      i = lineEnd(i) + 1; // the + line
      // Qualities: as many characters as there are bases (they may contain @ and +).
      let q = 0;
      while (i < n && q < length) {
        e = lineEnd(i);
        for (let k = i; k < e; k++) if (bytes[k]! > 32) q++;
        i = e + 1;
      }
      finish();
    }
  } else {
    while (i < n) {
      const e = lineEnd(i);
      if (bytes[i] === GT) {
        finish();
        header = text.decode(bytes.subarray(i + 1, e));
      } else if (bytes[i] !== 59) copyLine(i, e); // ; starts a comment line in old FASTA files
      i = e + 1;
    }
    finish();
  }
  if (records.length === 0) throw new Error('This file has no sequence in it.');
  return { format, records, skipped, otherLetters: other };
}

/** Whether a header line says the molecule is a circle (as Unicycler, Flye and GenBank write it). */
export function saysCircular(header: string): boolean {
  return /circular\s*=\s*(true|yes|1)\b|topology\s*=\s*circular|\bcircular\b(?!\s*=\s*(false|no|0))/i.test(header);
}

/** Whether a header line says the molecule is linear. */
export function saysLinear(header: string): boolean {
  return /circular\s*=\s*(false|no|0)\b|topology\s*=\s*linear|\blinear\b/i.test(header);
}

/** A record as a sequence the viewer can show: a circle, unless its header says it is linear
 * (the molecules this is for, bacterial chromosomes and plasmids, almost all are). A file does
 * not say where the genes are. */
export function recordToSequence(r: SequenceRecord, fileName: string): Sequence {
  return {
    name: r.name,
    title: r.name,
    description: r.description,
    source: fileName,
    circular: !saysLinear(r.description),
    bases: r.bases,
    genes: [],
  };
}
