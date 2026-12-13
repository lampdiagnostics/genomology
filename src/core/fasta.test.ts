import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { parseSequenceFile, recordToSequence, saysCircular } from './fasta';
import { buildComposition, countRange } from './sequence';

const enc = (s: string): Uint8Array => new TextEncoder().encode(s);

describe('sequence files', () => {
  it('reads FASTA with several records, wrapped lines, lower case and Windows line ends', () => {
    const f = parseSequenceFile(enc('>chr1 Escherichia coli [topology=circular]\r\nACGT\r\nacgt\r\n>p1\r\nGGNN\r\n\r\n'));
    expect(f.format).toBe('FASTA');
    expect(f.records.map((r) => [r.name, r.bases])).toEqual([['chr1', 'ACGTACGT'], ['p1', 'GGNN']]);
    expect(f.records[0]!.description).toBe('Escherichia coli [topology=circular]');
    expect(recordToSequence(f.records[0]!, 'x.fasta').circular).toBe(true);
    // A circle unless the header says linear.
    expect(recordToSequence(f.records[1]!, 'x.fasta').circular).toBe(true);
    expect(recordToSequence({ name: 'c', description: 'length=9 circular=false', bases: 'ACGTACGTA' }, 'x.fasta').circular).toBe(false);
    expect(recordToSequence({ name: 'c', description: 'linear plasmid', bases: 'ACGTACGTA' }, 'x.fasta').circular).toBe(false);
  });

  it('turns every other letter into N and counts them; skips gaps and digits', () => {
    const f = parseSequenceFile(enc('>a\nACRYU-*12 3\nTT'));
    expect(f.records[0]!.bases).toBe('ACNNNTT');
    expect(f.otherLetters).toBe(3);
  });

  it('reads FASTQ, keeping the bases and skipping qualities (even ones that start with @ or +)', () => {
    const f = parseSequenceFile(enc('@r1 first\nACGT\n+\n@+II\n@r2\nGG\nCC\n+r2\nII\nII\n'));
    expect(f.format).toBe('FASTQ');
    expect(f.records.map((r) => [r.name, r.bases])).toEqual([['r1', 'ACGT'], ['r2', 'GGCC']]);
  });

  it('reads plain text as one sequence, and says so when there is nothing to read', () => {
    expect(parseSequenceFile(enc('acgt\nacgt')).records[0]!.bases).toBe('ACGTACGT');
    expect(() => parseSequenceFile(enc('  \n'))).toThrow(/empty/);
    expect(() => parseSequenceFile(enc('>only a header\n'))).toThrow(/no sequence/);
    expect(() => parseSequenceFile(enc('12345'))).toThrow(/FASTA or FASTQ/);
  });

  it('keeps the first records and counts the rest when there are too many', () => {
    const f = parseSequenceFile(enc('>a\nA\n>b\nC\n>c\nG\n'), 2);
    expect(f.records.length).toBe(2);
    expect(f.skipped).toBe(1);
  });

  it('round-trips any sequences written as FASTA at any line width', () => {
    const seqs = fc.array(fc.stringMatching(/^[ACGTN]{1,200}$/), { minLength: 1, maxLength: 6 });
    fc.assert(
      fc.property(seqs, fc.integer({ min: 1, max: 80 }), (list, width) => {
        const text = list.map((s, k) => `>s${k}\n${s.match(new RegExp(`.{1,${width}}`, 'g'))!.join('\n')}\n`).join('');
        expect(parseSequenceFile(enc(text)).records.map((r) => r.bases)).toEqual(list);
      }),
    );
  });

  it('knows a circle when the header says so', () => {
    expect(saysCircular('length=4641652 depth=1.00x circular=true')).toBe(true);
    expect(saysCircular('plasmid pX, complete sequence, circular')).toBe(true);
    expect(saysCircular('length=1200 circular=false')).toBe(false);
    expect(saysCircular('contig_12')).toBe(false);
  });

  it('opens a 10 MB genome quickly and counts its composition without a full table', () => {
    const line = 'ACGTTGCAAGGCTTAACCGGATATCGCGATTACGGCATGCAATGCCGGTTAACGTAGCTAGCTAGGCTAACGTTAGCAT\n';
    const text = '>big circular=true\n' + line.repeat(Math.ceil(10_000_000 / (line.length - 1)));
    const bytes = enc(text);
    const t0 = performance.now();
    const f = parseSequenceFile(bytes);
    const seq = recordToSequence(f.records[0]!, 'big.fasta');
    const comp = buildComposition(seq);
    const ms = performance.now() - t0;
    expect(seq.bases.length).toBeGreaterThanOrEqual(10_000_000);
    expect(comp.marks.byteLength).toBeLessThan(seq.bases.length / 2);
    const all = countRange(comp, 0, seq.bases.length);
    expect(all.reduce((a, b) => a + b, 0)).toBe(seq.bases.length);
    expect(ms).toBeLessThan(3000); // a slow test machine; a laptop takes about a tenth of a second
  });
});
