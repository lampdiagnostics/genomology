# 0005 — Opening files, and sequences of millions of bases

*12 December 2026. Status: accepted (owner's request of the same day).*

## Context

0.1.0 shows one built-in sequence of 5,386 bases. The owner asked for FASTA and FASTQ files of typical prokaryotic genomes to be dropped on the app: "simple and fast, not slowed down by genomes up to 10MB", with several contigs "stacked, with the central one to be large and central and the others small and selectable or scrollable".

Two things in 0.1.0 would not survive a genome: `parseSequence` checks the bases with regular expressions, and `buildComposition` kept five prefix tables as long as the sequence (20 bytes a base: 200 MB for 10 Mb).

## Decision

- **Parsing** (`src/core/fasta.ts`) works on the file's bytes in one pass through a 256-entry table: no regular expressions, no string per line. Headers start records; every letter but A, C, G, T becomes N (counted, and said on opening); gaps, digits and white space are skipped. FASTQ records give their bases; qualities are skipped by length, so a quality line starting with @ or + is safe. A file with no header is one sequence. More than 5,000 records are cut to the first 5,000 (a file of reads is not a genome).
- **Bases stay a string**, one per sequence, as before. Browsers keep ASCII strings at a byte a character.
- **Composition** keeps counts of A, C, G, T, N at every 64th base (`STRIDE`). A range's composition is two lookups and at most 126 character reads. It is built for the sequence in the middle only.
- **The stack.** A file's sequences keep the file's order. The one chosen is drawn as always; up to four before it are small strips above and up to four after it below, each with its name and length, its colours from a 64-slice profile made the first time it is shown. Strip lengths are on a square-root scale (a chromosome and a 5 kb plasmid differ a thousand times). A click on a strip, Page Up and Page Down, or the list in ☰ More choose; the change slides in.
- **Circular or linear.** Linear unless the header says circular (`circular=true`, `topology=circular`, the word "circular"). The user can change it. We do not guess from "complete genome".
- **Privacy.** The file is read with `File.arrayBuffer()` in the page and is never uploaded; nothing is stored. .gz is opened with the browser's `DecompressionStream`. No new dependency.

## Consequences

- Measured in Chrome on a two-core machine without a GPU: a 10 MB FASTA opens in about 170 ms; frames at every level stay at the display's rate except Atoms in the solid look (about 22 ms there; faster on a laptop).
- An opened sequence has no genes. GenBank and annotation files are for later (roadmap 0.3.0).
- A whole genome at the Sequence level is nearly one colour; that is what its composition is.
- Rule 12 in CLAUDE.md and the 10 MB test in `fasta.test.ts` keep this from regressing.
