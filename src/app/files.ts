// Opening files dropped on the window or chosen from the disk: sequences (FASTA, FASTQ),
// sequences with their annotation (GenBank; GFF3 with a ##FASTA section), and annotation
// alone (GFF3), which is laid on the sequences already open. Everything happens in the
// browser: files are read, parsed and shown here, and are sent nowhere.

import { fileKind, parseGenBank, parseGff } from '../core/annotation';
import { parseSequenceFile, saysLinear } from '../core/fasta';
import { looksLikeBed, parseBed, type Feature, type Overlay } from '../core/overlay';
import { asCircle } from '../core/sequence';
import type { Gene, Part, Sequence } from '../core/sequence';
import { formatBp, formatInt } from '../core/ticks';

export interface OpenedFile {
  readonly fileName: string;
  /** One sequence, or several laid end to end as one (seq.parts). */
  readonly seq: Sequence;
  /** One line about what was opened, for the top of the window. */
  readonly note: string;
}

interface Rec {
  readonly name: string;
  readonly description: string;
  readonly bases: string;
  readonly circular: boolean;
  readonly genes: readonly Gene[];
}

/** Above this the app says no instead of freezing: far beyond any prokaryote's genome. */
const MAX_BYTES = 80 * 1024 * 1024;

async function gunzip(bytes: Uint8Array<ArrayBuffer>): Promise<Uint8Array> {
  if (typeof DecompressionStream === 'undefined') throw new Error('This browser cannot open .gz files. Unzip the file first.');
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

const shift = (g: Gene, by: number): Gene =>
  by === 0 ? g : { ...g, segments: g.segments.map(([a, b]) => [a + by, b + by] as const) };

/** One sequence as it is; several laid end to end, in the file's order, as one. */
function assemble(fileName: string, recs: readonly Rec[]): Sequence {
  if (recs.length === 1) {
    const r = recs[0]!;
    return asCircle({ name: r.name, title: r.name, description: r.description, source: fileName, circular: r.circular, bases: r.bases, genes: r.genes });
  }
  const parts: Part[] = [];
  const genes: Gene[] = [];
  let start = 0;
  for (const r of recs) {
    parts.push({ name: r.name, description: r.description, start, length: r.bases.length, circular: r.circular });
    for (const g of r.genes) {
      // A gene that ran across a circle's origin cannot when the circle is laid out straight: keep its first run.
      genes.push(shift(g.segments.length > 1 ? { ...g, segments: [g.segments[0]!] } : g, start));
    }
    start += r.bases.length;
  }
  // End to end, they go round together as one wheel.
  return { name: fileName, title: fileName, description: '', source: fileName, circular: true, bases: recs.map((r) => r.bases).join(''), genes, parts };
}

/** Lay a GFF's genes on the sequences that are open, by name. */
function annotate(current: Sequence, byName: Map<string, Gene[]>, fileName: string): { seq: Sequence; placed: number; missed: number } {
  const genes: Gene[] = [];
  let missed = 0;
  const parts = current.parts;
  const starts = new Map<string, number>();
  if (parts) for (const p of parts) starts.set(p.name, p.start);
  else starts.set(current.name, 0);
  for (const [seqid, list] of byName) {
    // A file about one sequence, laid on the one sequence open, need not agree on its name.
    const at = starts.get(seqid) ?? (!parts && byName.size === 1 ? 0 : undefined);
    if (at === undefined) {
      missed += list.length;
      continue;
    }
    const length = parts ? parts.find((p) => p.name === seqid)!.length : current.bases.length;
    for (const g of list) if (g.segments.every(([a, b]) => a >= 1 && b <= length)) genes.push(shift(g, at));
      else missed++;
  }
  if (genes.length === 0) {
    const names = (parts ? parts.map((p) => p.name) : [current.name]).slice(0, 3).join(', ');
    throw new Error(`${fileName} does not match the sequence that is open (${names}${parts && parts.length > 3 ? ', …' : ''}). Open its FASTA first, then drop the annotation.`);
  }
  genes.sort((a, b) => a.segments[0]![0] - b.segments[0]![0]);
  return { seq: { ...current, genes }, placed: genes.length, missed };
}

async function openOne(file: File, current: OpenedFile | null): Promise<OpenedFile> {
  const t0 = performance.now();
  if (file.size > MAX_BYTES) throw new Error(`${file.name} is ${formatBp(file.size).replace('b', 'B')}: too large to open here (the limit is 80 MB).`);
  let bytes: Uint8Array = new Uint8Array(await file.arrayBuffer());
  if (bytes[0] === 0x1f && bytes[1] === 0x8b) bytes = await gunzip(bytes as Uint8Array<ArrayBuffer>);
  const latin1 = new TextDecoder('latin1');
  const head4k = latin1.decode(bytes.subarray(0, 4096));
  const kind = fileKind(head4k);
  const notes: string[] = [];

  // Labelling schemes other than genes: laid on what is open as an overlay, a ring of its own.
  // (To accept another: a test of the file's start and a reader to features, as here.)
  for (const scheme of OVERLAY_FORMATS) {
    if (kind !== 'sequence' || !scheme.looksLike(head4k)) continue;
    if (!current) throw new Error(`${file.name} is ${scheme.name} labelling without a sequence. Open the sequence (or a reference genome) first, then drop this file.`);
    const done = layOver(current.seq, scheme.read(latin1.decode(bytes)), file.name, scheme.name);
    notes.push(`${current.fileName} + ${file.name}`, `${formatInt(done.placed)} ${scheme.name} features as a ring`);
    if (done.missed > 0) notes.push(`${formatInt(done.missed)} did not fit a sequence that is open`);
    return { fileName: current.fileName, seq: done.seq, note: notes.join(' · ') };
  }
  let recs: Rec[] = [];

  if (kind === 'GenBank') {
    recs = parseGenBank(latin1.decode(bytes))
      .filter((r) => r.bases.length > 0)
      .map((r) => ({ name: r.name, description: r.description, bases: r.bases, circular: r.circular ?? true, genes: r.genes }));
    if (recs.length === 0) throw new Error(`${file.name} has features but no sequence (no ORIGIN section).`);
  } else if (kind === 'GFF') {
    const text = latin1.decode(bytes);
    const gff = parseGff(text);
    if (gff.fastaAt < 0) {
      // Annotation alone: for the sequence already open.
      if (!current) throw new Error(`${file.name} is annotation without a sequence. Open its FASTA first, then drop this file.`);
      const done = annotate(current.seq, gff.genes, file.name);
      notes.push(`${current.fileName} + ${file.name}`, `${formatInt(done.placed)} genes`);
      if (done.missed > 0) notes.push(`${formatInt(done.missed)} did not fit a sequence that is open`);
      notes.push(`opened in ${Math.max(1, Math.round(performance.now() - t0))} ms`);
      return { fileName: current.fileName, seq: done.seq, note: notes.join(' · ') };
    }
    const parsed = parseSequenceFile(bytes.subarray(gff.fastaAt));
    recs = parsed.records.map((r) => ({
      name: r.name, description: r.description, bases: r.bases, circular: !saysLinear(r.description),
      genes: (gff.genes.get(r.name) ?? []).filter((g) => g.segments.every(([, b]) => b <= r.bases.length)),
    }));
  } else {
    const parsed = parseSequenceFile(bytes);
    if (parsed.format === 'plain text') {
      // Text that is mostly other letters is prose, not a sequence.
      const letters = parsed.records.reduce((sum, r) => sum + r.bases.length, 0);
      if (parsed.otherLetters > letters * 0.2) throw new Error(`${file.name} does not look like a FASTA, FASTQ, GenBank or GFF file.`);
    }
    recs = parsed.records.map((r) => ({ name: r.name, description: r.description, bases: r.bases, circular: !saysLinear(r.description), genes: [] }));
    if (parsed.skipped > 0) notes.push(`the first ${formatInt(recs.length)} of ${formatInt(recs.length + parsed.skipped)} shown`);
    if (parsed.otherLetters > 0) notes.push(`${formatInt(parsed.otherLetters)} other letters shown as N`);
  }

  const seq = assemble(file.name, recs);
  const head = [file.name, recs.length === 1 ? formatBp(seq.bases.length) : `${formatInt(recs.length)} sequences end to end, ${formatBp(seq.bases.length)}`];
  if (seq.genes.length > 0) head.push(`${formatInt(seq.genes.length)} genes`);
  return { fileName: file.name, seq, note: [...head, ...notes, `opened in ${Math.max(1, Math.round(performance.now() - t0))} ms`].join(' · ') };
}

/** The labelling formats accepted besides GenBank and GFF genes: each a name, a test of a
 * file's first lines, and a reader from its text to features by sequence name (true base pairs). */
const OVERLAY_FORMATS: readonly { name: string; looksLike: (head: string) => boolean; read: (text: string) => Map<string, Feature[]> }[] = [
  { name: 'BED', looksLike: looksLikeBed, read: parseBed },
];

/** Lays features on the open sequence as one more overlay: by sequence name where it has
 * several (or by the name of the one), shifted to where that sequence lies, and brought to
 * the model's positions where one position stands for many base pairs. */
function layOver(current: Sequence, byName: Map<string, Feature[]>, fileName: string, scheme: string): { seq: Sequence; placed: number; missed: number } {
  const scale = current.scale ?? 1;
  const where = new Map<string, { start: number; length: number }>();
  if (current.parts) for (const p of current.parts) where.set(p.name, { start: p.start, length: p.length });
  else where.set(current.name, { start: 0, length: current.bases.length });
  const features: Feature[] = [];
  let missed = 0;
  for (const [name, list] of byName) {
    const at = where.get(name) ?? (!current.parts && byName.size === 1 ? { start: 0, length: current.bases.length } : undefined);
    for (const f of list) {
      const start = Math.floor(f.start / scale);
      const end = Math.max(start + 1, Math.ceil(f.end / scale));
      if (!at || end > at.length) missed++;
      else features.push({ ...f, start: at.start + start, end: at.start + end });
    }
  }
  if (features.length === 0) throw new Error(`${fileName} does not match what is open (${[...where.keys()].slice(0, 3).join(', ')}${where.size > 3 ? ', …' : ''}).`);
  features.sort((a, b) => a.start - b.start);
  const overlay: Overlay = { name: fileName, scheme, features };
  return { seq: { ...current, overlays: [...(current.overlays ?? []), overlay] }, placed: features.length, missed };
}

/** Open what was dropped. Several files at once (a FASTA and its GFF): sequences first, then annotation. */
export async function openFiles(files: readonly File[], current: OpenedFile | null): Promise<OpenedFile> {
  const rank = (f: File): number => (/\.(gff3?|gtf|bed)(\.gz)?$/i.test(f.name) ? 1 : 0);
  let opened = current;
  let last: OpenedFile | null = null;
  for (const f of [...files].sort((a, b) => rank(a) - rank(b))) {
    last = await openOne(f, opened);
    opened = last;
  }
  if (!last) throw new Error('No file was dropped.');
  return last;
}
