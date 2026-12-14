// Opening files dropped on the window or chosen from the disk: sequences (FASTA, FASTQ),
// sequences with their annotation (GenBank; GFF3 with a ##FASTA section), and annotation
// alone (GFF3), which is laid on the sequences already open. Everything happens in the
// browser: files are read, parsed and shown here, and are sent nowhere.

import { fileKind, parseGenBank, parseGff } from '../core/annotation';
import { parseSequenceFile, saysLinear } from '../core/fasta';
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
    return { name: r.name, title: r.name, description: r.description, source: fileName, circular: r.circular, bases: r.bases, genes: r.genes };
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
  const kind = fileKind(latin1.decode(bytes.subarray(0, 4096)));
  const notes: string[] = [];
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

/** Open what was dropped. Several files at once (a FASTA and its GFF): sequences first, then annotation. */
export async function openFiles(files: readonly File[], current: OpenedFile | null): Promise<OpenedFile> {
  const rank = (f: File): number => (/\.(gff3?|gtf)(\.gz)?$/i.test(f.name) ? 1 : 0);
  let opened = current;
  let last: OpenedFile | null = null;
  for (const f of [...files].sort((a, b) => rank(a) - rank(b))) {
    last = await openOne(f, opened);
    opened = last;
  }
  if (!last) throw new Error('No file was dropped.');
  return last;
}

/** A draft model of the haploid human genome (GRCh38 lengths): the 22 autosomes, X, Y and the
 * mitochondrial chromosome, end to end, to scale with each other. It is a model of sizes, not
 * of sequence: one position stands for HUMAN_SCALE base pairs and every base is N (unknown),
 * because the sequence itself (3.1 billion letters) is not in the app. */
export const HUMAN_SCALE = 1000;
/** Name, length in base pairs, and about where the centromere is (millions of base pairs from the short arm's end). */
const HUMAN_CHROMOSOMES: readonly (readonly [string, number, number])[] = [
  ['chr1', 248_956_422, 123.4], ['chr2', 242_193_529, 93.9], ['chr3', 198_295_559, 90.9], ['chr4', 190_214_555, 50.0], ['chr5', 181_538_259, 48.8],
  ['chr6', 170_805_979, 59.8], ['chr7', 159_345_973, 60.1], ['chr8', 145_138_636, 45.2], ['chr9', 138_394_717, 43.0], ['chr10', 133_797_422, 39.8],
  ['chr11', 135_086_622, 53.4], ['chr12', 133_275_309, 35.5], ['chr13', 114_364_328, 17.7], ['chr14', 107_043_718, 17.2], ['chr15', 101_991_189, 19.0],
  ['chr16', 90_338_345, 36.8], ['chr17', 83_257_441, 25.1], ['chr18', 80_373_285, 18.5], ['chr19', 58_617_616, 26.2], ['chr20', 64_444_167, 28.1],
  ['chr21', 46_709_983, 12.0], ['chr22', 50_818_468, 15.0], ['chrX', 156_040_895, 60.6], ['chrY', 57_227_415, 10.4], ['chrM (mitochondrion)', 16_569, 0],
];
export function humanModel(): OpenedFile {
  const parts: Part[] = [];
  let start = 0;
  for (const [name, bp, cen] of HUMAN_CHROMOSOMES) {
    const length = Math.max(1, Math.round(bp / HUMAN_SCALE));
    parts.push({ name, description: `${bp.toLocaleString('en-CA')} bp`, start, length, circular: name.startsWith('chrM'), ...(cen > 0 ? { centromere: Math.round((cen * 1e6) / HUMAN_SCALE) } : {}) });
    start += length;
  }
  const title = `Human genome, haploid · draft model · 1 position = ${HUMAN_SCALE.toLocaleString('en-CA')} bp · no sequence`;
  const seq: Sequence = { name: 'Human genome (model)', title, description: title, source: 'GRCh38 chromosome lengths', circular: true, bases: 'N'.repeat(start), genes: [], parts, karyotype: true, scale: HUMAN_SCALE };
  return { fileName: 'Human genome (model)', seq, note: 'A draft model of the human genome: chromosome sizes to scale (GRCh38), 1 position for 1,000 base pairs. The sequence itself is not here: every base is N.' };
}

/** One chromosome of the human model, on its own: shown as a single circle, with its condensed
 * shape drawn beside it and the place in view marked there. */
export function humanChromosome(index: number): OpenedFile | null {
  const part = humanModel().seq.parts?.[index];
  if (!part) return null;
  const name = part.name.replace(/ .*/, '');
  const title = `Human ${part.name} · draft model · ${part.description} · 1 position = ${HUMAN_SCALE.toLocaleString('en-CA')} bp · no sequence`;
  const seq: Sequence = {
    name, title, description: title, source: 'GRCh38 chromosome length', circular: part.circular, bases: 'N'.repeat(part.length), genes: [],
    scale: HUMAN_SCALE, chromosome: part.centromere === undefined ? {} : { centromere: part.centromere },
  };
  return { fileName: `Human ${name} (model)`, seq, note: `${part.name} of the draft human model, as one circle: ${part.description}, 1 position for 1,000 base pairs, no sequence. Its condensed shape shows where you are on it.` };
}
