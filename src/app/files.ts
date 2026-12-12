// Opening a sequence file dropped on the window or chosen from the disk. Everything
// happens in the browser: the file is read, parsed and shown here, and is sent nowhere.

import { parseSequenceFile, recordToSequence } from '../core/fasta';
import type { Sequence } from '../core/sequence';
import { formatBp, formatInt } from '../core/ticks';

export interface OpenedFile {
  readonly fileName: string;
  readonly contigs: readonly Sequence[];
  readonly longest: number;
  /** One line about what was opened, for the top of the window. */
  readonly note: string;
}

/** Above this the app says no instead of freezing: far beyond any prokaryote's genome. */
const MAX_BYTES = 80 * 1024 * 1024;

async function gunzip(bytes: Uint8Array<ArrayBuffer>): Promise<Uint8Array> {
  if (typeof DecompressionStream === 'undefined') throw new Error('This browser cannot open .gz files. Unzip the file first.');
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export async function openSequenceFile(file: File): Promise<OpenedFile> {
  const t0 = performance.now();
  if (file.size > MAX_BYTES) throw new Error(`${file.name} is ${formatBp(file.size).replace('b', 'B')}: too large to open here (the limit is 80 MB).`);
  let bytes: Uint8Array = new Uint8Array(await file.arrayBuffer());
  if (bytes[0] === 0x1f && bytes[1] === 0x8b) bytes = await gunzip(bytes as Uint8Array<ArrayBuffer>);
  const parsed = parseSequenceFile(bytes);
  if (parsed.format === 'plain text') {
    // Text that is mostly other letters is prose, not a sequence.
    const letters = parsed.records.reduce((sum, r) => sum + r.bases.length, 0);
    if (parsed.otherLetters > letters * 0.2) throw new Error(`${file.name} does not look like a FASTA or FASTQ file.`);
  }
  const contigs = parsed.records.map((r) => recordToSequence(r, file.name));
  let total = 0;
  let longest = 0;
  for (const c of contigs) {
    total += c.bases.length;
    longest = Math.max(longest, c.bases.length);
  }
  const parts = [
    file.name,
    contigs.length === 1 ? formatBp(total) : `${formatInt(contigs.length)} sequences, ${formatBp(total)}`,
  ];
  if (parsed.skipped > 0) parts.push(`the first ${formatInt(contigs.length)} of ${formatInt(contigs.length + parsed.skipped)} shown`);
  if (parsed.otherLetters > 0) parts.push(`${formatInt(parsed.otherLetters)} other letters shown as N`);
  parts.push(`opened in ${Math.max(1, Math.round(performance.now() - t0))} ms`);
  return { fileName: file.name, contigs, longest, note: parts.join(' · ') };
}
