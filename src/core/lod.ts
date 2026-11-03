// Levels of detail. The width zoom (pixels per base pair) decides what is drawn, and
// neighbouring levels cross-fade so zooming never jumps:
//   Atoms       every atom of every nucleotide, ball and stick        (≳ 13 px/bp)
//   Base pairs  the two backbones and a coloured rung per base pair   (≈ 2.6–7 px/bp)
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

export function levels(pxPerBp: number): Levels {
  const atoms = smoothstep(7, 13, pxPerBp);
  const ladderIn = smoothstep(1.2, 2.6, pxPerBp);
  return {
    atoms,
    ladder: ladderIn * (1 - atoms),
    blocks: 1 - ladderIn,
    genes: 1 - smoothstep(2, 4, pxPerBp),
    letters: smoothstep(8, 11, pxPerBp),
  };
}

export type LevelName = 'Atoms' | 'Base pairs' | 'Sequence' | 'Genes';

export function levelName(pxPerBp: number): LevelName {
  if (pxPerBp >= 10) return 'Atoms';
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
  return (windowHeight * 0.05) / OUTER_RADIUS;
}
