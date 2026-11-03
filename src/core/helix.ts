// The double helix: B-DNA built from the Arnott & Hukins (1972) fiber model (fiber.ts).
//
// Frames. The helix axis is horizontal on screen. `s` is the distance along the axis in Å,
// increasing left to right, which is 5'→3' along strand I (the sequence as given).
// Across the axis, `y` points up and `depth` toward the viewer, so (s, y, depth) is a
// right-handed frame; `roll` turns the molecule about its own axis.
// Base pair i sits at s = RISE·i, turned −TWIST·i about the axis: a right-handed helix.
// Strand II is strand I turned 180° about the dyad (the x axis of the fiber frame):
// (r, φ, z) → (r, −φ, −z).

import { BACKBONE, BASE_ATOMS, type FiberAtom } from './fiber';
import type { Base } from './sequence';

/** Axial rise per base pair in the fiber model, Å (solution B-DNA: 3.3–3.4). */
export const RISE = 3.38;
/** Twist per base pair, radians (fiber model: 36°, 10 bp a turn; solution: ~34.3°, 10.5 bp). */
export const TWIST = (36 * Math.PI) / 180;
export const BP_PER_TURN = 10;
/** Radius of the phosphorus atoms, Å. */
export const P_RADIUS = 8.973;
/** Outer radius of the molecule (the phosphate oxygens), Å. */
export const OUTER_RADIUS = 10.3;

export type Element = 'C' | 'N' | 'O' | 'P';
export type Part = 'base' | 'sugar' | 'phosphate';
export type Strand = 1 | 2;
export type Nucleotide = Exclude<Base, 'N'>;

export interface TemplateAtom {
  readonly name: string;
  readonly element: Element;
  readonly part: Part;
  /** Distance from the axis, Å. */
  readonly r: number;
  /** Angle about the axis in the base pair's own frame, radians. */
  readonly phi: number;
  /** Position along the axis relative to the base pair's centre, Å. */
  readonly s: number;
}

export interface Template {
  readonly atoms: readonly TemplateAtom[];
  /** Covalent bonds inside the nucleotide, as index pairs into atoms. */
  readonly bonds: readonly (readonly [number, number])[];
  readonly index: Readonly<Record<string, number>>;
}

function elementOf(name: string): Element {
  const c = name.charAt(0);
  return c === 'N' || c === 'O' || c === 'P' ? c : 'C';
}

function partOf(name: string): Part {
  if (name === 'P' || name === 'OP1' || name === 'OP2') return 'phosphate';
  return name.endsWith("'") ? 'sugar' : 'base';
}

/** Longest covalent bond in the model (P–O5' is 1.60 Å, C5–C7 1.50 Å). */
const BOND_MAX = 1.75;

function build(base: Nucleotide, strand: Strand): Template {
  const rows: FiberAtom[] = [...BACKBONE, ...BASE_ATOMS[base]];
  const atoms = rows.map(([name, r, phiDeg, z]): TemplateAtom => {
    const phi = (phiDeg * Math.PI) / 180;
    return strand === 1
      ? { name, element: elementOf(name), part: partOf(name), r, phi, s: -z }
      : { name, element: elementOf(name), part: partOf(name), r, phi: -phi, s: z };
  });
  const bonds: [number, number][] = [];
  for (let a = 0; a < atoms.length; a++)
    for (let b = a + 1; b < atoms.length; b++)
      if (distance(atoms[a]!, 0, atoms[b]!, 0) < BOND_MAX) bonds.push([a, b]);
  const index: Record<string, number> = {};
  atoms.forEach((t, k) => (index[t.name] = k));
  return { atoms, bonds, index };
}

const TEMPLATES: Record<Strand, Record<Nucleotide, Template>> = {
  1: { A: build('A', 1), C: build('C', 1), G: build('G', 1), T: build('T', 1) },
  2: { A: build('A', 2), C: build('C', 2), G: build('G', 2), T: build('T', 2) },
};

export function template(base: Nucleotide, strand: Strand): Template {
  return TEMPLATES[strand][base];
}

export interface Placed {
  /** Along the axis, Å (s = RISE·i at base pair i's centre). */
  s: number;
  /** Up, Å. */
  y: number;
  /** Toward the viewer, Å. */
  depth: number;
}

/** Where a template atom of base pair i is, with the molecule rolled by `roll` radians. */
export function place(t: TemplateAtom, i: number, roll: number, out: Placed = { s: 0, y: 0, depth: 0 }): Placed {
  const a = t.phi - TWIST * i + roll;
  out.s = t.s + RISE * i;
  out.y = t.r * Math.sin(a);
  out.depth = t.r * Math.cos(a);
  return out;
}

/** Cartesian distance between two template atoms placed at base pairs i and j (roll 0). */
export function distance(a: TemplateAtom, i: number, b: TemplateAtom, j: number): number {
  const p = place(a, i, 0);
  const q = place(b, j, 0);
  return Math.hypot(p.s - q.s, p.y - q.y, p.depth - q.depth);
}

/** The bond from one nucleotide to the next along each strand: O3' of base pair i to the
 * P of base pair i+1 on strand I (5'→3' runs left to right), and of i−1 on strand II. */
export const NEXT_ON_STRAND: Record<Strand, 1 | -1> = { 1: 1, 2: -1 };

/** Watson–Crick hydrogen bonds: [atom on the strand-I base, atom on the strand-II base]. */
export function hydrogenBonds(baseI: Nucleotide): readonly (readonly [string, string])[] {
  switch (baseI) {
    case 'A':
      return [['N6', 'O4'], ['N1', 'N3']];
    case 'T':
      return [['O4', 'N6'], ['N3', 'N1']];
    case 'G':
      return [['O6', 'N4'], ['N1', 'N3'], ['N2', 'O2']];
    case 'C':
      return [['N4', 'O6'], ['N3', 'N1'], ['O2', 'N2']];
  }
}

/** A point on a strand's backbone (through the phosphorus atoms) at fractional base pair t. */
export function backbonePoint(strand: Strand, t: number, roll: number, out: Placed = { s: 0, y: 0, depth: 0 }): Placed {
  const p = template('A', strand).atoms[0]!; // P comes first in every template
  return place(p, t, roll, out);
}
