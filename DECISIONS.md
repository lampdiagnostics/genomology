# Decisions

What was decided, why, and where it lives. Architectural decisions have full records in [docs/adr/](docs/adr/). Status: 0.1.0 released, 3 November 2026; 0.2.0 in progress (branch `beta-0.2.0`, off `dev`, 12 December 2026).

## 1. Product

| Decision | Detail |
| --- | --- |
| What it is | A companion to sp4cetime: "a universal, fun DNA viewer" on the same bones. A DNA double helix with accurate geometry lies horizontally across the window, where sp4cetime draws the Sun's path and the planets' spirals. |
| Who builds it | One person, part-time, with AI help (as sp4cetime). |
| First scope (owner, 3 Nov 2026) | Controls only to move the sequence through the viewer (hold still, or move toward 5′ or 3′; start to end; round and round if circular), to zoom the width (base pairs closer or further apart) and the height (how tall), and to turn the strand about its own axis. Zoom from atoms (molecules and their atoms, nucleotides in different colours) to blocks of sequence to gene blocks. |
| Default sequence | PhiX174, Illumina's sequencing-run control, as Illumina's reference (NC_001422.1 plus five single-base differences). |
| Your own sequences (owner, 12 Dec 2026) | Drag and drop a FASTA or FASTQ file for a typical prokaryotic genome: simple and fast, not slowed by genomes up to 10 MB. Read in the browser, sent nowhere. Part of the first public beta. **Annotation** (same day): "should be able to drop a .gff, .gbk so that annotation is also visible": GenBank, GFF with its sequence, or a GFF alone laid on what is open. **Several contigs** (same day, after trying them stacked above and below): "placed end to end instead of top to bottom, with all contigs visible and selectable when zoomed out": one molecule in file order, each part numbered from its own 1, a line at each break; a bar of parts above when zoomed out (square-root widths); a click, Page Up/Down or the list flies to one. Laid end to end, the parts go round together as one wheel. |
| The wheel (owner, 12 Dec 2026) | "Instead of zooming out to a straight line, zoom out to basically the shape of a water wheel or the spinning wheel on the Price is Right. Make it so that it spins like a wheel with a flick or swipe." The molecule is always the rim of the circle whose circumference is the whole sequence at the present zoom: straight when zoomed in, a standing wheel at the widest view (which is now the widest there is). Travelling turns it; a drag turns it by hand; a flick spins it down. **Circular by default, no gap** (owner, same day, on seeing it: "Looks beautiful. Make the molecule circular by default (no gap between start and end)"): the rim is always closed; an opened sequence is a circle unless its file says linear; a file of several goes round as one. **Tilt** (same note): the standing wheel turns about its upright and level axes, "so it can literally look like Bob Barker and the Price is Right contestant standing on either side of the spinning genome wheel": Option + scroll or drag; a hoop with thickness when tilted. **Four controls, said on screen** (owner, same evening): scroll zooms and never turns the wheel; Shift + scroll is its thickness; Option + scroll or drag tilts it about its upright and level axes; a drag, a flick or ◀◀ ▶▶ spins it "without changing the viewer's position (similar to spinning the planet beneath one in sp4cetime)". A list at the bottom left says what the controls do in the present view (☰ More can hide it). **Genes** ride outside the rim when the whole wheel is seen and inside when zoomed in under it ("outside of the circle when viewer is outside the circle, and inside the circle when viewer is closer to inside"). The wheel is a way to show the whole, not the molecule's shape, and How to says so. |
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
| A7 | Files are parsed from bytes in one pass (`fasta.ts`); composition is kept as counts every 64 bp, not a full prefix table; the stack's strips are drawn from a 64-slice profile made when first shown (the stack was replaced the same day: see 0005's amendment). | A 10 Mb genome opens in about 0.1 s and keeps about 3 MB of counts (a full table would be 200 MB). | [0005](docs/adr/0005-files-and-big-sequences.md) |
| A8 | Controls condensed as sp4cetime's 0.5.0 (title pill, round buttons, dock, scale button, ☰ More); Option turns; an atom size the user sets. | Owner, 12 Dec 2026; one hand for both apps. | [0006](docs/adr/0006-controls-and-solid-atoms.md) |
| A9 | The wheel: `wheel.ts` gives a curvature from the camera; the Sequence and Genes layers have rim versions; Atoms and Base pairs are never bent. A spin is a function of time since release. | The owner's wheel; rule 2 kept. | [0007](docs/adr/0007-the-wheel.md) |
| A6 | Runtime dependencies: react, react-dom only. | As few as possible. | ADRs |

## 3. Science and geometry

| Decision | Value / detail |
| --- | --- |
| Helix | B-DNA fiber model: rise 3.38 Å, twist 36° (10 bp a turn), right-handed; P at 8.97 Å, outer radius ~10.3 Å (phosphate oxygens). Solution B-DNA (~10.5 bp a turn, ~34.3°) noted in How to as a known difference. |
| Axes | Screen right = 5′→3′ along strand I; (s, y, depth) right-handed; orthographic projection; roll about the helix axis. |
| Atoms | Round shaded balls on a wireframe skeleton (bonds, constant line width), drawn back to front with fog; zoom stretches the skeleton, never the balls (owner, 3 Nov 2026). Heavy atoms only. Ball radius = atom size × van der Waals radius (Bondi 1964: C 1.70, N 1.55, O 1.52, P 1.80 Å). **Atom size opens at 30%** (owner, 12 Dec 2026, after trying full size: "smaller and less crowded, so that the space between them is visible"): C 0.51 Å against a 1.5 Å bond. ☰ More › Look › Atom size runs from 15% to full; from 60% the balls merge and neighbouring nucleotides along a strand are shaded 7% apart. Positions are the model's; only size and shading change. **Shading round the atoms** (owner, 12 Dec 2026: "so that the molecule shape is more clear and the boundary between base pairs is more clear"): behind the balls, each nucleotide is filled as two flat-sided outlines, one round its base and one round its sugar and phosphate, leaving 1.5 Å round each atom (30% strong, its nucleotide's colour, with a dark rim; the first build used circles at van der Waals size and the owner asked for it "more angular, less rounded"), back to front, one base pair 16% lighter and the next darker. On by default; ☰ More › Look. |
| Colours | Nucleotides as in genome browsers: A green, C blue, G amber, T red. Base atoms full colour; sugar and phosphate mixed toward the theme's backbone colour; N, O, P lightened (darkened in Bright) relative to C. |
| H-bonds | A·T: N6–O4, N1–N3. G·C: O6–N4, N1–N3, N2–O2. Dashed. |
| Strand directions | Strand I O3′(i) → P(i+1); strand II O3′(i) → P(i−1) (antiparallel). |
| Sequence band | Upper half strand I, lower half its complement; each block's colour is the count-weighted mean of its bases' colours in linear light. |
| Genes | Spans from GenBank segments, joins across the origin merged; greedy lanes so overlapping genes separate. |

## 4. Interaction (owner's preferences carried over from sp4cetime)

- **Full window by default** (owner, 12 Dec 2026; 0.1.0 opened round); ☰ More › Look › Round window; phones always full screen.
- Controls condensed as in sp4cetime (owner, 12 Dec 2026): the title pill top left (name, Beta, position; a Start button was tried and removed the same day as redundant with Home); a row of round buttons top right (Home, open, ☰ More; ? How to moved into ☰ More the same day and its text was cut to one line a point: "currently much too wordy"; the four level buttons were tried and removed the same day: "the size can be zoomed with the trackpad and in the menu, that's enough"); the dock bottom centre (toward 5′, hold or move, toward 3′; a second press steps the pace); the scale bottom right (a button: the next scale out); under it, only when the picture is stretched, a line of text saying so (a True shape pill there was removed the same day: in the true shape it did nothing when clicked). True shape is T and ☰ More › Height. Everything else is in ☰ More. H hides controls → labels → nothing. The four corner boxes of 0.1.0 and the eye are gone.
- What is listed under the title is the user's choice (☰ More › Listed under the title). By default only the sequence's name. Not kept between visits.
- **Option (Alt) is the one key that turns** (owner, 12 Dec 2026): Option + scroll or drag up and down turns the molecule about its own (horizontal) axis; the right button and Option + ↑ ↓ too.
- **End-on** (owner, 12 Dec 2026): in the atom view only, Option + scroll or drag side to side (Option + ← →; ☰ More › Turn) swings it about the upright axis, round and round with no stop (owner, same day: "can just spin around and around"; the first build stopped at 90°). Past a quarter turn it is seen from behind, and the ruler, letters and 5′/3′ tags run right to left. It was asked for "so that it can be seen head-on, with the base pairs appearing as time moves, or tail-on with the base pairs disappearing as time moves". The pair in the middle is the nearest one drawn; nearer ones are cut away; about 32 beyond it fade with distance and are drawn smaller (the only place the app uses perspective). The ruler follows the axis and drops out past about 45°. The letters stay with their base pairs right round, closing up as the molecule foreshortens; when they would touch (near end-on) they fade and only the middle pair's letters are left, "the leading or receding letter" (owner, same day). Zooming out of the atom view eases it back side-on.
- Also: A plain drag travels; ↑ ↓ zoom the width. Touch: one finger sideways travels, up or down zooms; two fingers moved together turn.
- One gesture, one action; Space plays and pauses; every transition flies or tweens, never cuts (instant with reduced motion). **One exception** (owner, 12 Dec 2026): between Atoms and Base pairs the picture switches at once, at 10 px a base pair, "so that only one view is present on screen at a time": the atom view turns and swings end-on and the ladder does not. A choice of sequence flies to it.
- Every reload opens the same way: PhiX174, Dark, full window, position 1, Atoms (size 30%) in true shape, moving 5′→3′ at 2 bp/s. Home (0) returns to that view of whatever sequence is open.
- Three looks: Dark, Bright (ink on paper), Colour.
- The Width buttons set a matching height (true shape for atoms, a slim band for genes); scroll and pinch change width and height separately. (Choice made in 0.1.0 after trying width-only presets: zooming out left a band hundreds of times too tall. Easy to reverse.)

## 5. Process

- Owner, 3 Nov 2026: **don't ship each change.** Changes collect on the `dev` branch and in the preview page; a version (next: 0.2.0) ships to genomology.org when the owner says so, by merging `dev` into `main` and tagging it. 0.1.0 includes the wireframe atoms.

- `npm run check` before every commit; property tests on the maths; screenshots of every level, theme and a phone before calling visual work done.

## 6. Known limits and open questions

- Ideal fiber B-DNA everywhere: no sequence-dependent twist, roll or bending; no A- or Z-DNA; no supercoiling (PhiX174's replicative form is supercoiled).
- The genome is shown double-stranded; the virion carries the single (+) strand.
- A FASTA alone has no genes; GenBank or GFF brings them. Only coding and RNA features are drawn (no promoters, repeats or other features yet); a spliced or multi-piece feature is drawn as one span. Nothing opened is kept between visits.
- Sequences laid end to end are drawn straight through at the Base pairs and Sequence levels (only a line marks the break); a block of colour at the break can mix the two. A circular contig among several is cut at its origin, and a gene across that origin is drawn up to the contig's end only.
- A FASTQ file of reads opens as its first 5,000 records; reads are not assembled or aligned.
- The swing about the upright axis is for the atom view only.
- At the Sequence level and in the stack's strips a real genome is close to one colour (its composition varies little); GC content as a line is on the roadmap.
- No capture or paths yet (sp4cetime has both).
