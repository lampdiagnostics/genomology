# Genomology · DNA viewer

**A DNA sequence drawn as its true double helix, from atoms to genes.**

Genomology is the companion to [sp4cetime](https://sp4cetime.org), on the same bones. Where sp4cetime lays the solar system's spiralling path across a round window, Genomology lays a DNA double helix across it: horizontal, built atom by atom from the B-DNA fiber model, the sequence read 5′→3′ from left to right along the upper strand. It holds still or moves toward the 5′ or the 3′ end; a linear sequence runs from its start to its end, a circular one goes round and round. Zoom the width (how far apart the base pairs are) from individual atoms to coloured base pairs, to blocks of sequence, to whole genes; zoom the height on its own; turn the molecule about its own axis.

The default sequence is **PhiX174**, the 5,386-base phage genome Illumina spikes into every sequencing run as a control.

Version 0.1.0 · 3 November 2026 · solo, part-time project (Lamp Diagnostics) with AI help.

## Using it

**One window, one view.** It opens in a round window (▭ Full for the whole screen; phones are always full screen) in Dark, at the start of the sequence, showing atoms in their true shape, moving 5′→3′ at 2 base pairs a second. The same boxes sit in the same corners as in sp4cetime:

- **Top left**: the title; the sequence; the position in the middle of the window (1-based) and whether the sequence is circular; the base pair there (and its hydrogen bonds); the genes it lies in; what is shown (Atoms, Base pairs, Sequence, Genes) and whether the picture is in its true shape or stretched; the whole sequence's length, GC content and genes.
- **Top right**: ⏮ Start (fly to position 1), the theme (Dark, Bright, Colour), ◯ Round / ▭ Full.
- **Bottom left**: MOVE (Go to a position; Go to a gene) and TURN (⟲ 30°, ⟳ 30°, Reset, the angle).
- **Bottom right**: SPEED (◀ 5′ · ❚❚ / ▶ · 3′ ▶ and the pace, 0.5 to 5,000 bp a second); WIDTH (Atoms, Base pairs, Sequence, Genes, Whole); HEIGHT (− + and True shape); the scale; ? How to.
- **Bottom centre**: the eye (H): hide the boxes, then the labels, then bring them back. On phones, ☰ More holds the bottom boxes and a tap on empty space hides or shows the controls.

| Do | Mouse / trackpad | Keys | Touch |
| --- | --- | --- | --- |
| Move along the sequence | drag sideways, scroll sideways | ← → (Shift: 10 bp), Home | drag sideways |
| Move on its own | ◀ 5′ / 3′ ▶, the pace menu | Space plays and pauses | the same buttons |
| Turn about its axis | drag up or down | ↑ ↓ (15°) | drag up or down |
| Width zoom | scroll, pinch | + − | pinch apart sideways |
| Height zoom | Shift + scroll | [ ] , 0 for true shape | pinch apart up and down |

Each gesture does one thing (move, turn, width or height), chosen when it starts and kept until it ends. The Width buttons fly there (a long jump zooms out and back in on the way, as sp4cetime's paths do) and set a comfortable height with it; scrolling and pinching change width and height separately.

**What is drawn at each width** (neighbouring levels cross-fade):

1. **Atoms** (about 13 px a base pair and closer): every atom except hydrogen, as balls and sticks, coloured by nucleotide (A green, C blue, G amber, T red; the base in full colour, sugar and phosphate paler, N, O and P lighter than C), shaded and fading with depth; the Watson–Crick hydrogen bonds dashed.
2. **Base pairs**: the two backbones as smooth helices through the phosphorus atoms (the major and minor grooves between them) and a rung for each pair, half in each base's colour.
3. **Sequence**: a band of colour blocks, the upper half the upper strand and the lower half its complement, each block mixing the colours of its 1, 2, 5, 10 … bases.
4. **Genes**: labelled arrows under the band, on lanes so overlapping genes (PhiX174 is famous for them) sit apart, pointing 5′→3′ along their strand.

Above the molecule a ruler numbers the positions, with the origin of a circular sequence marked; at close range the sequence is written out above (5′→3′) and its complement below (3′→5′), with 5′/3′ tags at the ends of each strand.

## How true it is

- **Geometry**: the B-DNA fiber model of Arnott & Hukins (1972), atom for atom, for every base pair: rise 3.38 Å, twist 36°, 10 bp a turn, right-handed, the phosphorus atoms 8.97 Å from the axis. The model closes exactly: O3′–P bonds between nucleotides are 1.60 Å and the hydrogen bonds 2.8–2.9 Å (tested). DNA in water has about 10.5 bp a turn, and real DNA bends, breathes and varies its twist with the sequence; here every pair is ideal, and the docs say so.
- **The picture is orthographic** (no perspective); depth is shown by drawing back to front, shading and fog.
- **Stretching** is allowed (width and height zoom separately); the top-left box says when the picture is not in its true shape.
- **PhiX174** as Illumina's reference: NC_001422.1 with five single-base differences ([content/sequences/CREDITS.md](content/sequences/CREDITS.md)); the genes from NC_001422.1, checked to start with a start codon and end with a stop codon. Single-stranded in the virus; shown as the double-stranded replicative form.

## Going live (0.2.0: the public beta)

Same pathway as sp4cetime: GitHub → Cloudflare Workers → **genomology.org**, with genomology.com and genomology.ai redirecting to it. The public beta is the end of 0.2.0; the step-by-step list is in [docs/ROADMAP.md](docs/ROADMAP.md) ("Shipping 0.2.0"). The owner approves anything that publishes, changes an account or touches DNS, and types every password and token.

1. **GitHub.** `lampdiagnostics/genomology`, public; CI (typecheck, tests, build, bundle budget) runs on every push.
2. **Cloudflare Workers.** A Worker `genomology` builds from GitHub on every push to `main` (build `npm run build`, deploy `npx wrangler deploy`, `NODE_VERSION=22`; `wrangler.jsonc` serves `dist` as a single-page app, `public/_headers` sets caching and safety headers). Temporary address: genomology.lampdiagnostics.workers.dev.
3. **Domain.** `genomology.org` and `www.genomology.org` attached as custom domains, HTTPS automatic; genomology.com and genomology.ai (and `www`) redirect permanently to genomology.org.
4. **Page counts.** Cloudflare Web Analytics: anonymous, no cookies.
5. **Email.** Cloudflare Email Routing: hello@genomology.org forwards to the owner's inbox.

**Releases.** Only `main` is the website. Work happens on `dev`; a version ships by merging `dev` into `main` and tagging it (`v0.2.0` next). Cloudflare's builds of other branches give preview addresses but never change genomology.org.

What goes up: everything git tracks. `.gitignore` keeps out `node_modules/`, `dist/`, `.env` files, logs and `.DS_Store`.

## Run it

Requires Node 22 or newer.

```sh
npm install
npm run dev        # http://localhost:5173
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Local dev server with hot reload |
| `npm test` | Unit and property tests (Vitest + fast-check) |
| `npm run typecheck` | TypeScript, strict mode |
| `npm run build` | Production build into `dist/` |
| `npm run check` | All three; run before every commit |
| `npm run single` | Build, then one self-contained `dist/genomology.html` |

## Layout

```
src/core/     Pure TypeScript: sequences, the helix (fiber model), camera, levels of detail, motion and flights, ruler, themes, the renderer.
src/app/      React UI: App (the page and keys), Pane (the four boxes), DnaCanvas (frame loop and gestures), view (the controller), sprites, How to.
content/      Themes and sequences as validated JSON.
scripts/      Python scripts that build the data from its sources; inline.mjs for the single-file build.
docs/         ROADMAP.md (to-do lists), adr/ (architecture decisions).
```

- [CLAUDE.md](CLAUDE.md): rules and context for anyone (human or AI) changing the code. [AGENTS.md](AGENTS.md) points other tools to it.
- [DECISIONS.md](DECISIONS.md): every decision with its reason.
- [CHANGELOG.md](CHANGELOG.md): what changed in each version.

## Where it is going

The to-do list is in [docs/ROADMAP.md](docs/ROADMAP.md): 0.2.0 ends with the public beta on genomology.org; then other sequences (paste or open FASTA/GenBank, linear chromosomes, plasmids), codons and reading frames, proteins under their genes, capture (screenshots, GIFs, videos) and paths as in sp4cetime, A- and Z-DNA, and later a 3D Fly mode and Genomology as sp4cetime's **Cellular** mode on the shared spheres model.

## Licence

- **Code**: [Apache License 2.0](LICENSE), with a [NOTICE](NOTICE).
- **Documentation**: [CC BY 4.0](LICENSE-docs.md).
- **The names** Genomology and sp4cetime: trademarks ([TRADEMARK.md](TRADEMARK.md)).
- **Data** keeps its own terms (NOTICE, content/sequences/CREDITS.md).

## Credits

Also in the app, under ? How to.

- [sp4cetime](https://sp4cetime.org), the instrument this is built on.
- B-DNA coordinates: S. Arnott & D. W. L. Hukins, *Biochem. Biophys. Res. Commun.* 47 (1972) 1504–1509, via Amber NAB's `fd_helix` and David O'Connor's `mol_defs`.
- PhiX174: NCBI RefSeq NC_001422.1; Illumina's PhiX control reference.
- Flights between views: J. J. van Wijk & W. A. A. Nuij, "Smooth and efficient zooming and panning" (2003).
