import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import {
  BP_PER_TURN, NEXT_ON_STRAND, P_RADIUS, RISE, TWIST, backbonePoint, distance, hydrogenBonds, place, template,
  type Nucleotide, type Strand,
} from './helix';
import { complement } from './sequence';

const NTS: Nucleotide[] = ['A', 'C', 'G', 'T'];

describe('B-DNA fiber model', () => {
  it('has the expected atoms (no hydrogens) and carbon-skeleton bonds', () => {
    // 11 backbone atoms + base atoms: A 10, G 11, C 8, T 9.
    expect(template('A', 1).atoms.length).toBe(21);
    expect(template('G', 1).atoms.length).toBe(22);
    expect(template('C', 1).atoms.length).toBe(19);
    expect(template('T', 1).atoms.length).toBe(20);
    // A tree plus one ring closure per ring: sugar (1) and the base's rings (purine 2, pyrimidine 1).
    for (const nt of NTS) {
      const t = template(nt, 1);
      const rings = 1 + (nt === 'A' || nt === 'G' ? 2 : 1);
      expect(t.bonds.length).toBe(t.atoms.length - 1 + rings);
    }
  });

  it('bond lengths are chemical (1.2 to 1.65 Å) on both strands', () => {
    for (const nt of NTS)
      for (const s of [1, 2] as Strand[]) {
        const t = template(nt, s);
        for (const [a, b] of t.bonds) {
          const d = distance(t.atoms[a]!, 0, t.atoms[b]!, 0);
          expect(d).toBeGreaterThan(1.2);
          expect(d).toBeLessThan(1.65);
        }
      }
  });

  it("joins neighbours O3'→P at 1.60 Å, 5'→3' left to right on strand I and right to left on strand II", () => {
    for (const s of [1, 2] as Strand[]) {
      const t = template('A', s);
      const o3 = t.atoms[t.index["O3'"]!]!;
      const p = t.atoms[t.index.P!]!;
      expect(distance(o3, 7, p, 7 + NEXT_ON_STRAND[s])).toBeCloseTo(1.6, 2);
      expect(distance(o3, 7, p, 7 - NEXT_ON_STRAND[s])).toBeGreaterThan(5);
    }
  });

  it('pairs Watson–Crick with hydrogen bonds of 2.8–2.95 Å', () => {
    for (const nt of NTS) {
      const t1 = template(nt, 1);
      const t2 = template(complement(nt) as Nucleotide, 2);
      const bonds = hydrogenBonds(nt);
      expect(bonds.length).toBe(nt === 'G' || nt === 'C' ? 3 : 2);
      for (const [a, b] of bonds) {
        const d = distance(t1.atoms[t1.index[a]!]!, 3, t2.atoms[t2.index[b]!]!, 3);
        expect(d).toBeGreaterThan(2.75);
        expect(d).toBeLessThan(2.95);
      }
    }
  });

  it("puts the C1' atoms 10.7 Å apart and the phosphorus on its radius", () => {
    const c1 = (s: Strand) => template('A', s).atoms[template('A', s).index["C1'"]!]!;
    expect(distance(c1(1), 0, c1(2), 0)).toBeCloseTo(10.7, 1);
    const p = backbonePoint(1, 0.37, 1.1);
    expect(Math.hypot(p.y, p.depth)).toBeCloseTo(P_RADIUS, 6);
  });

  it('repeats every 10 base pairs (one turn) and rises 3.38 Å a pair', () => {
    fc.assert(
      fc.property(fc.integer({ min: -1_000_000, max: 1_000_000 }), fc.double({ min: -10, max: 10, noNaN: true }), (i, roll) => {
        const a = template('G', 2).atoms[5]!;
        const p = place(a, i, roll);
        const q = place(a, i + BP_PER_TURN, roll);
        expect(q.s - p.s).toBeCloseTo(RISE * BP_PER_TURN, 6);
        expect(q.y).toBeCloseTo(p.y, 6);
        expect(q.depth).toBeCloseTo(p.depth, 6);
      }),
    );
    expect(TWIST * BP_PER_TURN).toBeCloseTo(2 * Math.PI, 12);
  });

  it('is right-handed: moving along +s, each backbone turns positively about +s', () => {
    // (s, y, depth) is a right-handed frame (right, up, toward the viewer). The turn about +s
    // is (r × v)·ŝ = y·d(depth) − depth·dy; a right-handed screw advancing along +s turns positively.
    fc.assert(
      fc.property(fc.double({ min: -50, max: 50, noNaN: true }), fc.double({ min: -7, max: 7, noNaN: true }), fc.constantFrom<Strand>(1, 2), (t, roll, s) => {
        const a = backbonePoint(s, t, roll);
        const b = backbonePoint(s, t + 0.01, roll);
        expect(a.y * (b.depth - a.depth) - a.depth * (b.y - a.y)).toBeGreaterThan(0);
      }),
    );
  });

  it('rolling turns the whole molecule rigidly', () => {
    fc.assert(
      fc.property(fc.double({ min: -7, max: 7, noNaN: true }), (roll) => {
        const t = template('T', 1);
        const d0 = distance(t.atoms[0]!, 0, t.atoms[15]!, 0);
        const p = place(t.atoms[0]!, 4, roll);
        const q = place(t.atoms[15]!, 4, roll);
        expect(Math.hypot(p.s - q.s, p.y - q.y, p.depth - q.depth)).toBeCloseTo(d0, 9);
      }),
    );
  });
});
