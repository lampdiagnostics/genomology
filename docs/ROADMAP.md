# Roadmap

To-do lists by version. Everything not done is here.

## 0.2.0: your own sequences

- Open or paste a sequence: FASTA, GenBank (genes from CDS/gene features), plain text; linear or circular. A Sequence menu in the bottom-left box (sp4cetime's SPACE corner). Validated like themes; kept in the browser (IndexedDB) and as files.
- A few bundled examples: pUC19 (circular plasmid), lambda (linear, 48.5 kb), a human gene (e.g. HBB with its exons and introns), the E. coli genome (4.6 Mb: needs tiled composition and lazy loading).
- Search for a short sequence (and its reverse complement); jump between hits.

## 0.3.0: reading it

- Codons and reading frames: the three frames on each strand as amino-acid letters under the genes; start and stop codons marked.
- Proteins under their genes; features other than genes (promoters, origins, repeats).
- GC content and skew as a line along the band.

## 0.4.0: capture and paths (from sp4cetime)

- Capture: P screenshot, G GIF, V video, watermarked.
- Paths: Return to set START, POINT 1 …, flights between points; `.sp4ce.json` points with a sequence position (the same file format family).
- A live link for screen savers (`?live`).

## Later

- Truer geometry: sequence-dependent step parameters (twist, roll, slide) from a published table; A-DNA and Z-DNA; bending and supercoiling for circular DNA; hydrogens.
- Space-filling (van der Waals) and element (CPK) colouring as Elements toggles.
- **Fly mode** (3D, Three.js, lazy-loaded) along and around the molecule, as in sp4cetime: only if the owner sees a point.
- Genomology as sp4cetime's **Cellular** mode on the shared spheres model (sp4cetime docs/SPHERES.md).
