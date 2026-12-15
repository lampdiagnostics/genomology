// The reference genomes the site knows of: for each, what it is, the assembly, its
// chromosomes and their lengths, and where its sequence will be fetched from. This is a
// catalogue, not sequence: no letters are in the build. A reference opens as a model of
// sizes (every base N, unknown) until a sequence source is attached to it (core/source.ts).
//
// To add one: add an entry below. `sequence` and `overlays` are where its files go once they
// are hosted; nothing else in the app needs to change.

import type { Part, Sequence } from '../core/sequence';
import type { SourceSpec } from '../core/source';
import type { OpenedFile } from './files';

export interface ReferencePart {
  readonly name: string;
  /** Its true length, base pairs. */
  readonly bp: number;
  readonly circular?: boolean;
  /** About where its centromere is, base pairs from its start (left out where not known here). */
  readonly centromere?: number;
  /** More to say of it (a strain's full name, say). */
  readonly note?: string;
}

export interface Reference {
  readonly id: string;
  /** As listed: the organism or the set. */
  readonly name: string;
  readonly group: 'Animals' | 'Plants' | 'Fungi' | 'Protoctists' | 'Bacteria' | 'Archaea' | 'Viruses';
  /** For a virus: the group whose cells it replicates in (it is shown on the map beside them). */
  readonly hosts?: Reference['group'];
  /** The assembly (or, for a set, what the set is). */
  readonly assembly: string;
  /** Where the lengths are from, and whether they were checked against that source when entered. */
  readonly lengthsFrom: string;
  readonly checked: boolean;
  /** How its DNA is packed, for the deepest zoom of a model without sequence. */
  /** Its parts are chromosomes of a cell with a nucleus (drawn condensed as two sister chromatids). */
  readonly paired: boolean;
  readonly parts: readonly ReferencePart[];
  /** Where its sequence is to be fetched from, a stretch at a time (none yet: not in the build). */
  readonly sequence?: SourceSpec;
  /** Annotation and other overlays to lay on it, by address (none yet). */
  readonly overlays?: readonly { readonly name: string; readonly format: string; readonly url: string }[];
}

const UCSC = 'UCSC Genome Browser, chromosome sizes';
const MEMORY = 'written from memory of the published genomes; not checked against the records';
const chr = (rows: readonly (readonly [string, number, number?])[], circular: readonly string[] = ['chrM']): ReferencePart[] =>
  rows.map(([name, bp, cen]) => ({ name, bp, ...(circular.includes(name) ? { circular: true } : {}), ...(cen ? { centromere: cen } : {}) }));
const rings = (rows: readonly (readonly [string, number, string?])[]): ReferencePart[] =>
  rows.map(([name, bp, note]) => ({ name, bp, circular: true, ...(note ? { note } : {}) }));

// Human centromere places: about where they are in GRCh38 (millions of base pairs), carried to
// T2T-CHM13 in proportion to each chromosome's length. Approximate, for the drawing only.
const HUMAN_CEN_GRCH38: Record<string, readonly [number, number]> = {
  chr1: [123.4, 248.96], chr2: [93.9, 242.19], chr3: [90.9, 198.3], chr4: [50.0, 190.21], chr5: [48.8, 181.54], chr6: [59.8, 170.81],
  chr7: [60.1, 159.35], chr8: [45.2, 145.14], chr9: [43.0, 138.39], chr10: [39.8, 133.8], chr11: [53.4, 135.09], chr12: [35.5, 133.28],
  chr13: [17.7, 114.36], chr14: [17.2, 107.04], chr15: [19.0, 101.99], chr16: [36.8, 90.34], chr17: [25.1, 83.26], chr18: [18.5, 80.37],
  chr19: [26.2, 58.62], chr20: [28.1, 64.44], chr21: [12.0, 46.71], chr22: [15.0, 50.82], chrX: [60.6, 156.04], chrY: [10.4, 57.23],
};
const human = chr([
  ['chr1', 248_387_328], ['chr2', 242_696_752], ['chr3', 201_105_948], ['chr4', 193_574_945], ['chr5', 182_045_439], ['chr6', 172_126_628],
  ['chr7', 160_567_428], ['chr8', 146_259_331], ['chr9', 150_617_247], ['chr10', 134_758_134], ['chr11', 135_127_769], ['chr12', 133_324_548],
  ['chr13', 113_566_686], ['chr14', 101_161_492], ['chr15', 99_753_195], ['chr16', 96_330_374], ['chr17', 84_276_897], ['chr18', 80_542_538],
  ['chr19', 61_707_364], ['chr20', 66_210_255], ['chr21', 45_090_682], ['chr22', 51_324_926], ['chrX', 154_259_566], ['chrY', 62_460_029], ['chrM', 16_569],
]).map((p) => {
  const c = HUMAN_CEN_GRCH38[p.name];
  return c ? { ...p, centromere: Math.round((c[0] / c[1]) * p.bp) } : { ...p, note: 'mitochondrion' };
});

export const REFERENCES: readonly Reference[] = [
  { id: 'human', name: 'Human', group: 'Animals', assembly: 'T2T-CHM13 v2.0 (hs1)', lengthsFrom: UCSC, checked: true, paired: true, parts: human },
  {
    id: 'chimp', name: 'Chimpanzee', group: 'Animals', assembly: 'Clint_PTRv2 (panTro6)', lengthsFrom: UCSC, checked: true, paired: true,
    parts: chr([
      ['chr1', 224_244_399], ['chr2A', 108_022_953], ['chr2B', 128_755_405], ['chr3', 196_562_556], ['chr4', 189_151_597], ['chr5', 159_319_378],
      ['chr6', 168_369_391], ['chr7', 156_046_543], ['chr8', 143_338_810], ['chr9', 110_513_671], ['chr10', 129_809_613], ['chr11', 130_782_606],
      ['chr12', 130_995_916], ['chr13', 95_599_650], ['chr14', 87_716_528], ['chr15', 80_519_282], ['chr16', 75_912_362], ['chr17', 76_554_115],
      ['chr18', 74_774_469], ['chr19', 56_733_099], ['chr20', 64_035_432], ['chr21', 33_232_379], ['chr22', 33_698_415], ['chrX', 151_576_176],
      ['chrY', 26_350_515], ['chrM', 16_554],
    ]),
  },
  {
    // (The mouse's chromosomes all have the centromere at one end.)
    id: 'mouse', name: 'Mouse', group: 'Animals', assembly: 'GRCm39 (mm39)', lengthsFrom: UCSC, checked: true, paired: true,
    parts: chr([
      ['chr1', 195_154_279], ['chr2', 181_755_017], ['chr3', 159_745_316], ['chr4', 156_860_686], ['chr5', 151_758_149], ['chr6', 149_588_044],
      ['chr7', 144_995_196], ['chr8', 130_127_694], ['chr9', 124_359_700], ['chr10', 130_530_862], ['chr11', 121_973_369], ['chr12', 120_092_757],
      ['chr13', 120_883_175], ['chr14', 125_139_656], ['chr15', 104_073_951], ['chr16', 98_008_968], ['chr17', 95_294_699], ['chr18', 90_720_763],
      ['chr19', 61_420_004], ['chrX', 169_476_592], ['chrY', 91_455_967], ['chrM', 16_299],
    ]).map((p) => (p.circular ? p : { ...p, centromere: 3_000_000 })),
  },
  {
    id: 'zebrafish', name: 'Zebrafish', group: 'Animals', assembly: 'GRCz11 (danRer11)', lengthsFrom: UCSC, checked: true, paired: true,
    parts: chr([
      ['chr1', 59_578_282], ['chr2', 59_640_629], ['chr3', 62_628_489], ['chr4', 78_093_715], ['chr5', 72_500_376], ['chr6', 60_270_059], ['chr7', 74_282_399],
      ['chr8', 54_304_671], ['chr9', 56_459_846], ['chr10', 45_420_867], ['chr11', 45_484_837], ['chr12', 49_182_954], ['chr13', 52_186_027], ['chr14', 52_660_232],
      ['chr15', 48_040_578], ['chr16', 55_266_484], ['chr17', 53_461_100], ['chr18', 51_023_478], ['chr19', 48_449_771], ['chr20', 55_201_332], ['chr21', 45_934_066],
      ['chr22', 39_133_080], ['chr23', 46_223_584], ['chr24', 42_172_926], ['chr25', 37_502_051], ['chrM', 16_596],
    ]),
  },
  {
    id: 'fly', name: 'Fruit fly (Drosophila melanogaster)', group: 'Animals', assembly: 'BDGP Release 6 (dm6)', lengthsFrom: UCSC, checked: true, paired: true,
    parts: chr([['chr2L', 23_513_712], ['chr2R', 25_286_936], ['chr3L', 28_110_227], ['chr3R', 32_079_331], ['chr4', 1_348_131], ['chrX', 23_542_271], ['chrY', 3_667_352], ['chrM', 19_524]]),
  },
  {
    id: 'worm', name: 'Nematode (Caenorhabditis elegans)', group: 'Animals', assembly: 'WBcel235 (ce11)', lengthsFrom: UCSC, checked: true, paired: true,
    parts: chr([['chrI', 15_072_434], ['chrII', 15_279_421], ['chrIII', 13_783_801], ['chrIV', 17_493_829], ['chrV', 20_924_180], ['chrX', 17_718_942], ['chrM', 13_794]]),
  },
  {
    id: 'yeast', name: "Baker's yeast (Saccharomyces cerevisiae)", group: 'Fungi', assembly: 'S288C R64 (sacCer3)', lengthsFrom: UCSC, checked: true, paired: true,
    parts: chr([
      ['chrI', 230_218], ['chrII', 813_184], ['chrIII', 316_620], ['chrIV', 1_531_933], ['chrV', 576_874], ['chrVI', 270_161], ['chrVII', 1_090_940], ['chrVIII', 562_643],
      ['chrIX', 439_888], ['chrX', 745_751], ['chrXI', 666_816], ['chrXII', 1_078_177], ['chrXIII', 924_431], ['chrXIV', 784_333], ['chrXV', 1_091_291], ['chrXVI', 948_066], ['chrM', 85_779],
    ]),
  },
  {
    id: 'arabidopsis', name: 'Thale cress (Arabidopsis thaliana)', group: 'Plants', assembly: 'TAIR10 (Col-0), with its mitochondrial and chloroplast genomes', lengthsFrom: MEMORY, checked: false, paired: true,
    parts: chr([['Chr1', 30_427_671], ['Chr2', 19_698_289], ['Chr3', 23_459_830], ['Chr4', 18_585_056], ['Chr5', 26_975_502], ['ChrM', 366_924], ['ChrC', 154_478]], ['ChrM', 'ChrC'])
      .map((p) => (p.name === 'ChrM' ? { ...p, note: 'mitochondrion' } : p.name === 'ChrC' ? { ...p, note: 'chloroplast' } : p)),
  },
  {
    id: 'plasmodium', name: 'Malaria parasite (Plasmodium falciparum)', group: 'Protoctists', assembly: '3D7, with its apicoplast and mitochondrial genomes', lengthsFrom: MEMORY, checked: false, paired: true,
    parts: [
      ...chr([
        ['chr1', 640_851], ['chr2', 947_102], ['chr3', 1_067_971], ['chr4', 1_200_490], ['chr5', 1_343_557], ['chr6', 1_418_242], ['chr7', 1_445_207],
        ['chr8', 1_472_805], ['chr9', 1_541_735], ['chr10', 1_687_656], ['chr11', 2_038_340], ['chr12', 2_271_494], ['chr13', 2_925_236], ['chr14', 3_291_936],
      ]),
      { name: 'API', bp: 34_250, circular: true, note: 'apicoplast' }, { name: 'MIT', bp: 5_967, note: 'mitochondrion' },
    ],
  },
  {
    id: 'dictyostelium', name: 'Social amoeba (Dictyostelium discoideum)', group: 'Protoctists', assembly: 'AX4, with its mitochondrial genome', lengthsFrom: MEMORY, checked: false, paired: true,
    parts: [
      ...chr([['chr1', 4_923_596], ['chr2', 8_484_197], ['chr3', 6_358_359], ['chr4', 5_450_249], ['chr5', 5_125_352], ['chr6', 3_602_379]]),
      { name: 'M', bp: 55_564, circular: true, note: 'mitochondrion' },
    ],
  },
  {
    // A pangenome has no one line of sequence. Until it is drawn as such, the set is shown as
    // well-known genomes of the group side by side (chromosomes only, plasmids left out).
    id: 'enterobacterales', name: 'Enterobacterales (a set of genomes)', group: 'Bacteria', assembly: 'eight well-known genomes, chromosomes only; not yet a pangenome', lengthsFrom: MEMORY, checked: false, paired: false,
    parts: rings([
      ['E. coli K-12', 4_641_652, 'Escherichia coli K-12 MG1655'], ['Salmonella LT2', 4_857_450, 'Salmonella enterica Typhimurium LT2'], ['Shigella 2a', 4_607_202, 'Shigella flexneri 2a 301'],
      ['Klebsiella', 5_333_942, 'Klebsiella pneumoniae HS11286'], ['Enterobacter', 5_314_581, 'Enterobacter cloacae ATCC 13047'], ['Yersinia CO92', 4_653_728, 'Yersinia pestis CO92'],
      ['Serratia', 5_113_802, 'Serratia marcescens Db11'], ['Proteus', 4_063_606, 'Proteus mirabilis HI4320'],
    ]),
  },
  {
    id: 'streptococcus', name: 'Streptococcus (a set of genomes)', group: 'Bacteria', assembly: 'seven well-known genomes; not yet a pangenome', lengthsFrom: MEMORY, checked: false, paired: false,
    parts: rings([
      ['S. pneumoniae TIGR4', 2_160_842], ['S. pneumoniae R6', 2_038_615], ['S. pyogenes SF370', 1_852_433], ['S. agalactiae 2603V/R', 2_160_267],
      ['S. mutans UA159', 2_032_925], ['S. thermophilus', 1_796_846, 'Streptococcus thermophilus LMG 18311'], ['S. suis P1/7', 2_007_491],
    ]),
  },
  {
    id: 'lactic', name: 'Lactic acid bacteria (a set of genomes)', group: 'Bacteria', assembly: 'eight well-known genomes, chromosomes only', lengthsFrom: MEMORY, checked: false, paired: false,
    parts: rings([
      ['L. lactis IL1403', 2_365_589, 'Lactococcus lactis IL1403'], ['L. plantarum WCFS1', 3_308_274, 'Lactiplantibacillus plantarum WCFS1'], ['L. acidophilus NCFM', 1_993_564, 'Lactobacillus acidophilus NCFM'],
      ['L. bulgaricus', 1_864_998, 'Lactobacillus delbrueckii subsp. bulgaricus ATCC 11842'], ['L. rhamnosus GG', 3_010_111, 'Lacticaseibacillus rhamnosus GG'], ['L. mesenteroides', 2_038_396, 'Leuconostoc mesenteroides ATCC 8293'],
      ['O. oeni PSU-1', 1_780_517, 'Oenococcus oeni PSU-1'], ['P. pentosaceus', 1_832_387, 'Pediococcus pentosaceus ATCC 25745'],
    ]),
  },
  {
    id: 'sulfur', name: 'Sulfur-oxidizing bacteria (a set of genomes)', group: 'Bacteria', assembly: 'six well-known genomes, chromosomes only', lengthsFrom: MEMORY, checked: false, paired: false,
    parts: rings([
      ['A. ferrooxidans', 2_982_397, 'Acidithiobacillus ferrooxidans ATCC 23270'], ['A. vinosum', 3_526_903, 'Allochromatium vinosum DSM 180'], ['T. denitrificans', 2_909_809, 'Thiobacillus denitrificans ATCC 25259'],
      ['C. tepidum TLS', 2_154_946, 'Chlorobaculum tepidum TLS'], ['S. denitrificans', 2_201_561, 'Sulfurimonas denitrificans DSM 1251'], ['H. crunogenus', 2_427_734, 'Hydrogenovibrio crunogenus XCL-2'],
    ]),
  },
  {
    id: 'intracellular', name: 'Intracellular bacteria (a set of genomes)', group: 'Bacteria', assembly: 'eight well-known genomes, chromosomes only', lengthsFrom: MEMORY, checked: false, paired: false,
    parts: rings([
      ['M. leprae TN', 3_268_203, 'Mycobacterium leprae TN'], ['L. pneumophila', 3_397_754, 'Legionella pneumophila Philadelphia 1'], ['C. burnetii', 1_995_275, 'Coxiella burnetii RSA 493'],
      ['Wolbachia wMel', 1_267_782, 'Wolbachia endosymbiont of Drosophila melanogaster'], ['R. prowazekii', 1_111_523, 'Rickettsia prowazekii Madrid E'], ['C. trachomatis', 1_042_519, 'Chlamydia trachomatis D/UW-3/CX'],
      ['Buchnera APS', 640_681, 'Buchnera aphidicola APS'], ['Carsonella', 159_662, 'Candidatus Carsonella ruddii PV'],
    ]),
  },
  {
    id: 'archaea', name: 'Archaea (a set of genomes)', group: 'Archaea', assembly: 'seven well-known genomes, main chromosomes only', lengthsFrom: MEMORY, checked: false, paired: false,
    parts: rings([
      ['M. jannaschii', 1_664_970, 'Methanocaldococcus jannaschii DSM 2661'], ['S. solfataricus P2', 2_992_245, 'Saccharolobus solfataricus P2'], ['H. salinarum NRC-1', 2_014_239, 'Halobacterium salinarum NRC-1'],
      ['H. volcanii DS2', 2_847_757, 'Haloferax volcanii DS2'], ['P. furiosus', 1_908_256, 'Pyrococcus furiosus DSM 3638'], ['T. kodakarensis', 2_088_737, 'Thermococcus kodakarensis KOD1'],
      ['N. equitans', 490_885, 'Nanoarchaeum equitans Kin4-M'],
    ]),
  },
  {
    id: 'phages', name: 'Bacteriophages (a set of genomes)', group: 'Viruses', hosts: 'Bacteria', assembly: 'eight well-known phages of bacteria (DNA genomes)', lengthsFrom: MEMORY, checked: false, paired: false,
    parts: [
      { name: 'T4', bp: 168_903 }, { name: 'Lambda', bp: 48_502 }, { name: 'P22', bp: 41_724 }, { name: 'T7', bp: 39_937 }, { name: 'Mu', bp: 36_717 },
      { name: 'phi29', bp: 19_282 }, { name: 'M13', bp: 6_407, circular: true }, { name: 'PhiX174', bp: 5_386, circular: true },
    ],
  },
];

/** How many base pairs one position of a reference's model stands for: 1 while the whole is
 * small enough to hold a position for every base pair, otherwise the smallest power of ten
 * that keeps the model under about three and a half million positions. */
export function modelScale(ref: Reference): number {
  const total = ref.parts.reduce((sum, p) => sum + p.bp, 0);
  if (total <= 12_000_000) return 1;
  let scale = 10;
  while (total / scale > 3_500_000) scale *= 10;
  return scale;
}

const bp = (n: number): string => `${n.toLocaleString('en-CA')} bp`;
const scaleNote = (scale: number): string => (scale === 1 ? '' : ` · 1 position = ${scale.toLocaleString('en-CA')} bp`);
const lengthsNote = (ref: Reference): string => (ref.checked ? `Lengths: ${ref.lengthsFrom}.` : `Lengths ${ref.lengthsFrom}.`);

/** A reference as a model of sizes: its chromosomes (or genomes) end to end, every base N. */
export function openReference(id: string): OpenedFile | null {
  const ref = REFERENCES.find((r) => r.id === id);
  if (!ref) return null;
  const scale = modelScale(ref);
  const parts: Part[] = [];
  let start = 0;
  for (const p of ref.parts) {
    const length = Math.max(1, Math.round(p.bp / scale));
    parts.push({
      name: p.name, description: [p.note, bp(p.bp)].filter(Boolean).join(' · '), start, length, circular: p.circular === true, bp: p.bp,
      ...(p.centromere === undefined ? {} : { centromere: Math.round(p.centromere / scale) }),
    });
    start += length;
  }
  const title = `${ref.name} · ${ref.assembly} · model of sizes${scaleNote(scale)} · no sequence`;
  const seq: Sequence = {
    name: ref.name, title, description: title, source: ref.lengthsFrom, circular: true, bases: 'N'.repeat(start), genes: [], parts, karyotype: true, scale,
    reference: { id: ref.id }, ...(ref.paired ? { paired: true as const } : {}),
  };
  return { fileName: `${ref.name} (model)`, seq, note: `${ref.name}, ${ref.assembly}: a model of sizes, with no sequence (every base is N). ${lengthsNote(ref)}` };
}

/** One chromosome (or genome) of a reference on its own, as a single circle. */
export function openReferencePart(id: string, index: number): OpenedFile | null {
  const ref = REFERENCES.find((r) => r.id === id);
  const p = ref?.parts[index];
  if (!ref || !p) return null;
  // A small part of a large genome (a mitochondrial chromosome) on its own is modelled more
  // finely, so that its circle has positions enough to be round.
  let scale = modelScale(ref);
  while (scale > 10 && p.bp / scale < 2000) scale /= 10;
  const title = `${ref.name} ${p.note ?? p.name} · ${ref.assembly} · ${bp(p.bp)} · model of sizes${scaleNote(scale)} · no sequence`;
  const seq: Sequence = {
    name: p.name, title, description: title, source: ref.lengthsFrom, circular: true, ...(p.circular === true ? {} : { linear: true as const }), bases: 'N'.repeat(Math.max(1, Math.round(p.bp / scale))), genes: [], scale,
    reference: { id: ref.id, part: index }, chromosome: p.centromere === undefined ? {} : { centromere: Math.round(p.centromere / scale) },
    ...(ref.paired ? { paired: true as const } : {}),
  };
  return { fileName: `${ref.name} ${p.name} (model)`, seq, note: `${p.note ?? p.name} of ${ref.name}, as one circle: ${bp(p.bp)}, no sequence. ${lengthsNote(ref)}` };
}
