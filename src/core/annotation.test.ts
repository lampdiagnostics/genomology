import { describe, expect, it } from 'vitest';
import { fileKind, parseGenBank, parseGff, parseLocation } from './annotation';

const GBK = `LOCUS       pTEST                     60 bp    DNA     circular BCT 01-JAN-2026
DEFINITION  Escherichia coli plasmid pTEST, complete
            sequence.
ACCESSION   pTEST
FEATURES             Location/Qualifiers
     source          1..60
                     /organism="Escherichia coli"
     gene            3..20
                     /gene="repA"
                     /locus_tag="T_0001"
     CDS             3..20
                     /gene="repA"
                     /locus_tag="T_0001"
                     /product="replication initiation
                     protein RepA"
                     /translation="MKLLL
                     LLLLL"
     CDS             complement(25..40)
                     /locus_tag="T_0002"
                     /product="hypothetical protein"
     tRNA            complement(join(55..60,1..2))
                     /product="tRNA-Ala"
ORIGIN
        1 gatcacaggt ctatcaccct attaaccact cacgggagct ctccatgcat ttggtatttt
//
LOCUS       chr2                      10 bp    DNA     linear   BCT 01-JAN-2026
FEATURES             Location/Qualifiers
     gene            <1..>10
                     /locus_tag="T_0003"
ORIGIN
        1 acgtnnryac
//
`;

describe('GenBank files', () => {
  const recs = parseGenBank(GBK);
  it('reads each record: name, description, topology and sequence', () => {
    expect(recs.map((r) => [r.name, r.circular, r.bases.length])).toEqual([['pTEST', true, 60], ['chr2', false, 10]]);
    expect(recs[0]!.description).toBe('Escherichia coli plasmid pTEST, complete sequence');
    expect(recs[0]!.bases.startsWith('GATCACAGGT')).toBe(true);
    expect(recs[1]!.bases).toBe('ACGTNNNNAC');
  });
  it('keeps coding and RNA features, with names, products that run over lines, and strands', () => {
    expect(recs[0]!.genes).toEqual([
      { name: 'repA', product: 'replication initiation protein RepA', strand: 1, segments: [[3, 20]] },
      { name: 'T_0002', product: 'hypothetical protein', strand: -1, segments: [[25, 40]] },
      { name: 'tRNA', product: 'tRNA-Ala', strand: -1, segments: [[55, 60], [1, 2]] },
    ]);
  });
  it('falls back to gene features when a record has nothing else', () => {
    expect(recs[1]!.genes).toEqual([{ name: 'T_0003', product: '', strand: 1, segments: [[1, 10]] }]);
  });
  it('reads Windows line ends the same', () => {
    expect(parseGenBank(GBK.replace(/\n/g, '\r\n'))).toEqual(recs);
  });
});

describe('locations', () => {
  it('reads spans, single bases, partial ends and complements', () => {
    expect(parseLocation('12..40')).toEqual({ strand: 1, pieces: [[12, 40]] });
    expect(parseLocation('complement(<12..>40)')).toEqual({ strand: -1, pieces: [[12, 40]] });
    expect(parseLocation('join(1..5,9..12)')).toEqual({ strand: 1, pieces: [[1, 5], [9, 12]] });
    expect(parseLocation('77')).toEqual({ strand: 1, pieces: [[77, 77]] });
  });
});

describe('GFF files', () => {
  const GFF = `##gff-version 3
##sequence-region chr1 1 100
chr1\tProdigal\tgene\t5\t40\t.\t+\t.\tID=g1;locus_tag=X_1
chr1\tProdigal\tCDS\t5\t40\t.\t+\t0\tID=cds1;Name=NP_1.1;gene=dnaA;product=chromosomal replication initiator%2C DnaA;locus_tag=X_1
chr1\tAragorn\ttRNA\t60\t90\t.\t-\t.\tID=t1;product=tRNA-Gly
p1\tProdigal\tgene\t1\t9\t.\t-\t.\tID=g9;Name=orfX
chr1\tx\tregion\t1\t100\t.\t+\t.\tID=r
##FASTA
>chr1
ACGT
`;
  const f = parseGff(GFF);
  it('keeps coding and RNA features by sequence, preferring the gene name, and unescapes', () => {
    expect(f.genes.get('chr1')).toEqual([
      { name: 'dnaA', product: 'chromosomal replication initiator, DnaA', strand: 1, segments: [[5, 40]] },
      { name: 't1', product: 'tRNA-Gly', strand: -1, segments: [[60, 90]] },
    ]);
    expect(f.genes.get('p1')).toEqual([{ name: 'orfX', product: '', strand: -1, segments: [[1, 9]] }]);
  });
  it('finds the sequence after ##FASTA', () => {
    expect(GFF.slice(f.fastaAt)).toBe('>chr1\nACGT\n');
    expect(parseGff('chr1\tx\tCDS\t1\t9\t.\t+\t0\tID=a\n').fastaAt).toBe(-1);
  });
});

describe('telling files apart', () => {
  it('goes by how the file starts', () => {
    expect(fileKind('LOCUS       x 10 bp')).toBe('GenBank');
    expect(fileKind('##gff-version 3\n')).toBe('GFF');
    expect(fileKind('chr1\tx\tCDS\t1\t9\t.\t+\t0\tID=a\n')).toBe('GFF');
    expect(fileKind('>chr1\nACGT')).toBe('sequence');
    expect(fileKind('@read\nACGT\n+\nIIII')).toBe('sequence');
  });
});
