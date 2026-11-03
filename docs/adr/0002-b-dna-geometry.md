# ADR 0002: B-DNA geometry from the Arnott fiber model

**Status**: accepted, 0.1.0. **Date**: 2026-11-03.

## Context

The owner asked for "a DNA strand with helix and accurate geometry", zoomable to "the shape of the molecules and their constituent atoms". Options: (a) a parametric cartoon helix; (b) build nucleotides from bond lengths and torsions (NeRF); (c) a crystal structure (e.g. the Dickerson dodecamer); (d) a published fiber model in cylindrical coordinates.

## Decision

(d): the B-DNA fiber model of Arnott & Hukins (1972), one nucleotide per base in cylindrical coordinates (r, φ, z) relative to the base pair, as tabulated for `abdna` in Amber NAB's `fd_helix.nab` (transcribed in David O'Connor's `mol_defs`). `scripts/build_fiber.py` writes `src/core/fiber.ts`.

- Base pair i is the template turned by −36°·i and moved −3.38 Å·i along z; strand II is strand I's template turned about the dyad: (r, φ, z) → (r, −φ, −z).
- On screen, s = −z runs left to right (5′→3′ along strand I); (s, y, depth) is right-handed; y = r sin(φ − 36°·i + roll), depth = r cos(…).
- Covalent bonds are found once per template by distance (< 1.75 Å); the bond between nucleotides is O3′(i) → P(i+1) on strand I and O3′(i) → P(i−1) on strand II.

Checked in `helix.test.ts`: every bond 1.2–1.65 Å; O3′–P 1.60 Å; Watson–Crick hydrogen bonds 2.80–2.90 Å; C1′–C1′ 10.7 Å; bond counts match the rings; right-handed; period 10 bp.

## Consequences

- Exact, closed, small (≈ 2 KB of numbers), and any base pair is computed directly from its index (no accumulation), so frames stay pure functions.
- It is the fiber's 10 bp a turn, not solution DNA's ~10.5, and every pair is ideal; How to says so. Sequence-dependent geometry is on the roadmap.
- No hydrogens: the model has none.
