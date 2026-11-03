# ADR 0001: Built on sp4cetime's bones

**Status**: accepted, 0.1.0. **Date**: 2026-11-03.

## Context

The owner asked for "the same bones and format as the sp4cetime app", with a DNA double helix where sp4cetime draws the Sun's helix and the planets' spirals. sp4cetime is a static Vite + React + TypeScript app: a pure `src/core` with a Canvas 2D renderer (`drawFrame`), React only for the boxes, themes as validated JSON, a round window with controls in four corners, one gesture one action, every frame a pure function.

## Decision

Start a new repository with the same shape rather than a mode inside sp4cetime:

- `src/core/` pure TypeScript (sequence, helix, camera, levels, motion, ruler, colour, theme, render), tested in Node.
- `src/app/` React: `App.tsx` (page, keys, hidden state), `Pane.tsx` (the boxes in sp4cetime's corners), `DnaCanvas.tsx` (frame loop, gestures), `view.ts` (controller).
- `content/` themes (the same three: Dark, Bright, Colour, with nucleotide colours added) and sequences.
- No Three.js, no astronomy-engine: the helix is drawn in Canvas 2D with an orthographic projection; a 3D Fly mode can come later as a lazy chunk, as in sp4cetime.

## Consequences

- The two apps share conventions and documents (CLAUDE.md, DECISIONS.md, ADRs, CHANGELOG), so either can be picked up cold.
- Code is copied in spirit, not shared as a package; if they converge (sp4cetime's Cellular mode), a shared core can be extracted then.
