# Decisions

What was decided, why, and where it lives. Architectural decisions have full records in [docs/adr/](docs/adr/). Status: 0.1.0 released, 3 November 2026; 0.2.0 in progress on `dev`.

## 1. Product

| Decision | Detail |
| --- | --- |
| What it is | A companion to sp4cetime: "a universal, fun DNA viewer" on the same bones. A DNA double helix with accurate geometry lies horizontally across the window, where sp4cetime draws the Sun's path and the planets' spirals. |
| Who builds it | One person, part-time, with AI help (as sp4cetime). |
| First scope (owner, 3 Nov 2026) | Controls only to move the sequence through the viewer (hold still, or move toward 5′ or 3′; start to end; round and round if circular), to zoom the width (base pairs closer or further apart) and the height (how tall), and to turn the strand about its own axis. Zoom from atoms (molecules and their atoms, nucleotides in different colours) to blocks of sequence to gene blocks. |
| Default sequence | PhiX174, Illumina's sequencing-run control, as Illumina's reference (NC_001422.1 plus five single-base differences). |
| Fly mode | Not now ("can't see the point of a Fly mode at this point, but maybe later"). On the roadmap. |
| Hosting | Owner, 3 Nov 2026: the same pathway as sp4cetime. Code in `~/genomology` on the Mac, GitHub `lampdiagnostics/genomology`, a Cloudflare Worker building from `main`, served at **genomology.org**, with genomology.com and genomology.ai redirecting to it (as sp4cetime.org). The public beta is the end of 0.2.0 (docs/ROADMAP.md "Shipping 0.2.0"). |
| Name | Genomology (the owner's project name). Same licence pattern as sp4cetime: code Apache 2.0, docs CC BY 4.0, names trademarks. |

## 2. Architecture

| # | Decision | Why | Record |
| --- | --- | --- | --- |
| A1 | sp4cetime's shape: static SPA, Vite + React + TypeScript (strict), Canvas 2D from a pure `src/core`, themes as JSON, App (page) / Pane (boxes) / canvas split. | One owner, two apps: the same bones make both easier to keep. | [0001](docs/adr/0001-sp4cetime-bones.md) |
| A2 | Geometry from the Arnott & Hukins (1972) B-DNA fiber model, generated into `fiber.ts`; strand II by the dyad (r, φ, z) → (r, −φ, −z); bonds found by distance once per template. | Published, internally consistent (bonds and pairs close exactly), small. | [0002](docs/adr/0002-b-dna-geometry.md) |
| A3 | Four levels of detail chosen by the width zoom, cross-fading; atoms drawn as shaded sprites in 8 depth bins with bonds batched per bin. | Thousands of atoms at 60 fps on Canvas 2D; smooth zoom from atoms to the whole genome. | [0003](docs/adr/0003-levels-of-detail.md) |
| A4 | Sequences as validated JSON built by scripts from named sources; positions unwrapped in code, wrapped for display. | Reproducible data; smooth motion round a circular origin. | [0004](docs/adr/0004-sequences.md) |
| A5 | Motion is an anchor and a speed; flights are van Wijk–Nuij curves; tweens for height and roll. | Every frame a pure function of the clock (sp4cetime rule). | [0003](docs/adr/0003-levels-of-detail.md) |
| A6 | Runtime dependencies: react, react-dom only. | As few as possible. | ADRs |

## 3. Science and geometry

| Decision | Value / detail |
| --- | --- |
| Helix | B-DNA fiber model: rise 3.38 Å, twist 36° (10 bp a turn), right-handed; P at 8.97 Å, outer radius ~10.3 Å (phosphate oxygens). Solution B-DNA (~10.5 bp a turn, ~34.3°) noted in How to as a known difference. |
| Axes | Screen right = 5′→3′ along strand I; (s, y, depth) right-handed; orthographic projection; roll about the helix axis. |
| Atoms | Owner, 3 Nov 2026: a wireframe skeleton (bonds, constant line width) under round balls; zoom stretches the skeleton, never the balls (ball scale = the smaller of the two px-per-Å scales, so balls stay round and are never larger than in the true shape). Heavy atoms only (no hydrogens in the model). Ball radii about a third of van der Waals: C 0.66, N 0.62, O 0.60, P 0.90 Å. |
| Colours | Nucleotides as in genome browsers: A green, C blue, G amber, T red. Base atoms full colour; sugar and phosphate mixed toward the theme's backbone colour; N, O, P lightened (darkened in Bright) relative to C. |
| H-bonds | A·T: N6–O4, N1–N3. G·C: O6–N4, N1–N3, N2–O2. Dashed. |
| Strand directions | Strand I O3′(i) → P(i+1); strand II O3′(i) → P(i−1) (antiparallel). |
| Sequence band | Upper half strand I, lower half its complement; each block's colour is the count-weighted mean of its bases' colours in linear light. |
| Genes | Spans from GenBank segments, joins across the origin merged; greedy lanes so overlapping genes separate. |

## 4. Interaction (owner's preferences carried over from sp4cetime)

- Round window with controls in the corners; ▭ Full; phones always full screen, with ☰ More.
- Same corners: title box top left; view (theme, round/full, start) top right; moving bottom left; speed and zoom bottom right; the eye bottom centre; H hides boxes → labels → nothing.
- One gesture, one action; Space plays and pauses; every transition flies or tweens, never cuts (instant with reduced motion).
- Every reload opens the same way: Dark, round, position 1, Atoms in true shape, moving 5′→3′ at 2 bp/s.
- Three looks: Dark, Bright (ink on paper), Colour.
- The Width buttons set a matching height (true shape for atoms, a slim band for genes); scroll and pinch change width and height separately. (Choice made in 0.1.0 after trying width-only presets: zooming out left a band hundreds of times too tall. Easy to reverse.)

## 5. Process

- Owner, 3 Nov 2026: **don't ship each change.** Changes collect on the `dev` branch and in the preview page; a version (next: 0.2.0) ships to genomology.org when the owner says so, by merging `dev` into `main` and tagging it. 0.1.0 includes the wireframe atoms.

- `npm run check` before every commit; property tests on the maths; screenshots of every level, theme and a phone before calling visual work done.

## 6. Known limits and open questions

- Ideal fiber B-DNA everywhere: no sequence-dependent twist, roll or bending; no A- or Z-DNA; no supercoiling (PhiX174's replicative form is supercoiled).
- The genome is shown double-stranded; the virion carries the single (+) strand.
- Only one sequence; no way yet to open another.
- No capture or paths yet (sp4cetime has both).
