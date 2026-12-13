# ADR 0003: Levels of detail and how they are drawn

**Status**: accepted, 0.1.0. **Date**: 2026-11-03.

## Context

The owner asked to zoom "from being able to see the shape of the molecules and their constituent atoms around the helix, with nucleotides in different colours, to lower resolution blocks of sequence, and gene blocks at even lower resolution", smoothly, with width and height zoomed separately.

## Decision

The width zoom p (px per base pair) sets four weights (`lod.ts`), cross-fading:

| Level | Shown | Weight |
| --- | --- | --- |
| Atoms | ball and stick, every heavy atom, H-bonds dashed | smoothstep(7, 13, p) |
| Base pairs | backbones through the P atoms, two-coloured rungs C1′–C1′ | smoothstep(1.2, 2.6, p) × (1 − atoms) |
| Sequence | band of composition blocks (1, 2, 5 × 10ⁿ bp, ≥ 3.5 px), the backbones' wave over it while it reads | 1 − smoothstep(1.2, 2.6, p) |
| Genes | arrows on lanes under the band; the molecule lifts to make room | 1 − smoothstep(2, 4, p) |

Drawing: atoms are pre-shaded ball sprites (one small canvas per colour and depth), stretched by the width and height zoom; atoms, bonds and H-bonds are sorted into 8 depth bins, bonds stroked as one path per bin and colour, atoms sorted within a bin. Fog mixes the back toward the background. The ladder uses the same bins. Composition comes from prefix sums (any range in O(1), wrapping for circles).

Motion is an anchor plus speed × elapsed time (`motion.ts`); Width buttons and Go to fly along a van Wijk–Nuij curve (zoom out, glide, zoom in), as sp4cetime's paths fly through time. The canvas lowers its resolution while frames are slow.

## Consequences

- The busiest frames (the start of the Atoms level on a wide window: ~10,000 atoms and as many bonds) were checked for looks in headless Chromium, not for speed; frame rate on real devices still needs checking.
- The band shows composition, not the helix: honest at that scale, explained in How to.

## Amendment, 12 December 2026

Atoms and Base pairs no longer cross-fade. With the atom view able to turn and swing end-on (ADR 0006), the fading ladder lay unturned across it. The owner asked for the change to be abrupt, "so that only one view is present on screen at a time". `levels()` now gives atoms 0 or 1, switching at `ATOMS_FROM` (10 px a base pair, where the level's name already changed); the letters appear with the atoms. Base pairs, Sequence and Genes still cross-fade. A test holds that atoms and ladder are never both drawn.
