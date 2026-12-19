// Themes are data (content/themes/*.json). A theme changes how things look, never where they are.

import type { Base } from './sequence';
import { AMINO_LETTERS } from './translate';

export interface Theme {
  readonly id: string;
  readonly name: string;
  readonly background: string;
  /** Around the round window. */
  readonly outside: string;
  readonly ink: string;
  readonly muted: string;
  readonly grid: string;
  readonly gridLabel: string;
  readonly origin: string;
  readonly panel: string;
  readonly panelBorder: string;
  readonly accent: string;
  readonly nucleotides: Readonly<Record<Base, string>>;
  /** Sugar–phosphate backbone, mixed with each nucleotide's colour. */
  readonly backbone: string;
  readonly hbond: string;
  /** How far the back of the molecule fades toward the background (0–1). */
  readonly fog: number;
  /** How much N, O and P atoms are lightened (+) or darkened (−) from their nucleotide's colour. */
  readonly elementShift: number;
  readonly genes: readonly string[];
  /** A colour for each amino acid by its one-letter name, for a stop (*) and for an unknown (X). */
  readonly aminoAcids: Readonly<Record<string, string>>;
}

const COLOUR = /^(#[0-9a-fA-F]{6}|rgba?\([^)]*\))$/;

export function parseTheme(json: unknown): Theme {
  if (typeof json !== 'object' || json === null) throw new Error('A theme must be a JSON object.');
  const o = json as Record<string, unknown>;
  const colour = (v: unknown, k: string): string => {
    if (typeof v !== 'string' || !COLOUR.test(v)) throw new Error(`Theme colour "${k}" must be #rrggbb or rgb()/rgba().`);
    return v;
  };
  const num = (k: string, lo: number, hi: number): number => {
    const v = o[k];
    if (typeof v !== 'number' || v < lo || v > hi) throw new Error(`Theme "${k}" must be a number from ${lo} to ${hi}.`);
    return v;
  };
  const nt = o.nucleotides as Record<string, unknown> | undefined;
  if (!nt) throw new Error('Theme needs "nucleotides" colours.');
  const genes = Array.isArray(o.genes) ? o.genes.map((g, k) => colour(g, `genes[${k}]`)) : [];
  if (genes.length === 0) throw new Error('Theme needs at least one gene colour.');
  const aa = o.aminoAcids as Record<string, unknown> | undefined;
  if (!aa) throw new Error('Theme needs "aminoAcids" colours.');
  const aminoAcids: Record<string, string> = {};
  for (const ch of AMINO_LETTERS) aminoAcids[ch] = colour(aa[ch], `aminoAcids.${ch}`);
  const str = (k: string): string => {
    const v = o[k];
    if (typeof v !== 'string') throw new Error(`Theme needs "${k}".`);
    return v;
  };
  return {
    id: str('id'),
    name: str('name'),
    background: colour(o.background, 'background'),
    outside: colour(o.outside, 'outside'),
    ink: colour(o.ink, 'ink'),
    muted: colour(o.muted, 'muted'),
    grid: colour(o.grid, 'grid'),
    gridLabel: colour(o.gridLabel, 'gridLabel'),
    origin: colour(o.origin, 'origin'),
    panel: colour(o.panel, 'panel'),
    panelBorder: colour(o.panelBorder, 'panelBorder'),
    accent: colour(o.accent, 'accent'),
    nucleotides: {
      A: colour(nt.A, 'nucleotides.A'),
      C: colour(nt.C, 'nucleotides.C'),
      G: colour(nt.G, 'nucleotides.G'),
      T: colour(nt.T, 'nucleotides.T'),
      N: colour(nt.N, 'nucleotides.N'),
    },
    backbone: colour(o.backbone, 'backbone'),
    hbond: colour(o.hbond, 'hbond'),
    fog: num('fog', 0, 1),
    elementShift: num('elementShift', -1, 1),
    genes,
    aminoAcids,
  };
}
