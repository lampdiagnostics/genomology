# ADR 0004: Sequences as data

**Status**: accepted, 0.1.0. **Date**: 2026-11-03.

## Decision

- A sequence is a JSON file in `content/sequences/` (`schema`, `name`, `title`, `description`, `source`, `circular`, `genes` with 1-based GenBank-style segments and strand, `bases`), validated by `parseSequence`, built by a script from named sources (`scripts/build_phix.py`) with credits in `content/sequences/CREDITS.md`.
- In code, positions are 0-based base-pair indices, unwrapped: a circular sequence repeats both ways for ever, so the camera's centre keeps counting as it goes round and motion never jumps at the origin. They are wrapped and shown 1-based on screen.
- A gene that joins across the origin (PhiX174's A, A*, B) is one continuous span ending beyond the length; overlapping genes go on separate lanes.
- The default is PhiX174 as Illumina's control reference, because that is what the owner asked for and what a sequencing run actually contains.

## Consequences

- Opening other sequences (FASTA, GenBank) only needs a parser producing the same `Sequence`; the viewer does not change.
- Very long sequences (Mb) will need the bases loaded lazily and the composition tiled; the prefix-sum design already gives O(1) ranges.
