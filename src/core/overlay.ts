// Overlays: anything laid on a sequence as marked stretches with names. The genes of a
// GenBank or GFF file are the standard overlay (Sequence.genes). Any other labelling scheme
// (regions from a BED file, bands, a set of calls from an analysis) is an Overlay: it is
// drawn as a ring of its own, outside the genes, and named in the same way.
//
// To accept a new labelling format: write a function from its text to features by sequence
// name, as parseBed is, and add it to the formats in app/files.ts.

export interface Feature {
  readonly name: string;
  /** Where it lies on the sequence it is laid on: 0-based, end not included. */
  readonly start: number;
  readonly end: number;
  /** The strand it is on, where the scheme says (0: it does not). */
  readonly strand: 1 | -1 | 0;
}

export interface Overlay {
  readonly name: string;
  /** The labelling scheme or file format it came from (for the list of what is shown). */
  readonly scheme: string;
  readonly features: readonly Feature[];
  /** Its colour (CSS); absent: one is given from the theme. */
  readonly colour?: string;
}

/** Whether the start of a file looks like BED: lines of tab-separated columns, at least
 * three, the second and third whole numbers. (A GFF has nine columns and is asked first.) */
export function looksLikeBed(head: string): boolean {
  const lines = head.split('\n').filter((l) => l.trim().length > 0 && !/^(#|track\b|browser\b)/.test(l));
  if (lines.length === 0) return false;
  return lines.slice(0, 5).every((l) => {
    const c = l.split('\t');
    return c.length >= 3 && /^\d+$/.test(c[1]!) && /^\d+$/.test(c[2]!.trim());
  });
}

/** BED: sequence name, start (0-based), end, and optionally a name, a score and a strand.
 * Gives the features by sequence name, in true base pairs. */
export function parseBed(text: string): Map<string, Feature[]> {
  const by = new Map<string, Feature[]>();
  for (const line of text.split('\n')) {
    if (line.trim().length === 0 || /^(#|track\b|browser\b)/.test(line)) continue;
    const c = line.replace(/\r$/, '').split('\t');
    const start = Number(c[1]);
    const end = Number(c[2]);
    if (c.length < 3 || !Number.isInteger(start) || !Number.isInteger(end) || end <= start) continue;
    const list = by.get(c[0]!) ?? [];
    list.push({ name: c[3] && c[3] !== '.' ? c[3] : '', start, end, strand: c[5] === '+' ? 1 : c[5] === '-' ? -1 : 0 });
    by.set(c[0]!, list);
  }
  return by;
}
