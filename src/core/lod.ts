// Levels of detail. The width zoom (pixels per base pair) decides what is drawn.
// Base pairs, Sequence and Genes cross-fade into each other. Atoms and Base pairs do not:
// the atom view can be turned and swung end-on while the ladder cannot, so two pictures of
// the same molecule would lie across each other. One or the other is drawn, never both.
//   Atoms       every atom of every nucleotide, ball and stick        (≥ 10 px/bp)
//   Base pairs  the two backbones and a coloured rung per base pair   (≈ 2.6–10 px/bp)
//   Sequence    a band of colour blocks (composition of 1, 10, 100 … bp)
//   Genes       the genes as labelled arrows under the band           (≲ 2 px/bp)

import { trueShapePxPerAng } from './camera';
import { smoothstep } from './colour';
import { OUTER_RADIUS } from './helix';

export interface Levels {
  readonly atoms: number;
  readonly ladder: number;
  readonly blocks: number;
  readonly genes: number;
  /** The sequence written out in letters above and below the molecule. */
  readonly letters: number;
}

/** The width, px per base pair, at which the atom view takes over from the ladder (and back). */
export const ATOMS_FROM = 10;

export function levels(pxPerBp: number): Levels {
  const atoms = pxPerBp >= ATOMS_FROM ? 1 : 0;
  const ladderIn = smoothstep(1.2, 2.6, pxPerBp);
  return {
    atoms,
    ladder: ladderIn * (1 - atoms),
    blocks: 1 - ladderIn,
    genes: 1 - smoothstep(2, 4, pxPerBp),
    letters: atoms,
  };
}

export type LevelName = 'Atoms' | 'Base pairs' | 'Sequence' | 'Genes';

export function levelName(pxPerBp: number): LevelName {
  if (pxPerBp >= ATOMS_FROM) return 'Atoms';
  if (pxPerBp >= 1.9) return 'Base pairs';
  if (pxPerBp >= 0.35) return 'Sequence';
  return 'Genes';
}

/** Width-zoom presets (pixels per base pair); "Whole" is computed from the window. */
export const WIDTH_PRESETS: readonly { readonly name: LevelName; readonly pxPerBp: number }[] = [
  { name: 'Atoms', pxPerBp: 34 },
  { name: 'Base pairs', pxPerBp: 6.5 },
  { name: 'Sequence', pxPerBp: 1 },
  { name: 'Genes', pxPerBp: 0.2 },
];

/** The height a Width button sets with it (scroll, pinch and the Height buttons change
 * each on its own): true shape for atoms, a readable helix for base pairs, a slim band below. */
export function presetPxPerAng(name: LevelName | 'Whole', pxPerBp: number, windowHeight: number): number {
  if (name === 'Atoms') return trueShapePxPerAng({ centre: 0, pxPerBp, pxPerAng: 1, roll: 0 }, windowHeight);
  if (name === 'Base pairs') return (windowHeight * 0.085) / OUTER_RADIUS;
  return (windowHeight * 0.026) / OUTER_RADIUS;
}
