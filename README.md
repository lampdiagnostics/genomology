# Genomology · DNA viewer

**Any genome, from the tree of life down to its atoms.**

Genomology is the companion to [sp4cetime](https://sp4cetime.org), on the same bones. A DNA sequence is drawn as its true double helix, built atom by atom from the B-DNA fiber model. Zoom out and the atoms become base pairs, then blocks of sequence, then genes; further out the whole molecule curls into a wheel standing in the window; further still, a genome of several chromosomes becomes its chromosomes side by side; and widest of all is the hand: every genome at the tip of a branch of a tree drawn on a hand.

It opens on **PhiX174**, the 5,386-base phage genome Illumina spikes into every sequencing run as a control.

**Where it stands (16 December 2026).** 0.1.0 is released (3 November 2026). 0.2.0, the first public beta, is built and unreleased on the local branch `beta-0.2.0` (56 commits ahead of `dev`; `package.json` still says 0.1.0). There is no GitHub remote yet and nothing is served at genomology.org. Solo, part-time project (Lamp Diagnostics) with AI help.

## Using it

**The views, from widest to closest**

1. **The hand** (the hand button, top right). Every reference genome is an icon at the tip of a branch; its name appears when you point at it. The five kingdoms are set on a hand after Margulis and Schwartz: Bacteria and Archaea through the thumb, Protoctista on the palm and index finger, Fungi the middle finger, Plantae the ring finger, Animalia the little finger. Viruses float beside the cells they replicate in. Each genome is the present state of one that has travelled through time along its branch. **For now the tree is figurative**: its branches do not show how the organisms are related. Click a genome to fly into it; the hand button again, or Escape, flies back.
2. **Chromosomes** (a reference with several): side by side in their condensed shape, lengths to scale. Chromosomes of a cell with a nucleus are drawn as two sister chromatids, pinched together only where the centromere's place is held (human, mouse). Click one to see it on its own.
3. **The wheel**: the whole molecule as the rim of a circle. Every molecule is shown as a circle; one that is linear in reality is closed for viewing, with the join marked ("end · 1") and the words "linear, shown as a circle". When one chromosome of a reference is open, a small picture of it in the lower right marks "you are here".
4. **Genes**: see-through bars floating off the stretch that codes for them, on a faint beam; outside the wheel for one strand, inside for the other (☰ More › Look › Genes). They come in only after the Base pairs level, zooming out.
5. **Sequence**: blocks of colour, each the mix of its bases.
6. **Base pairs**: two backbones as cords and a rounded bar for each base.
7. **Atoms**: every atom except hydrogen, each nucleotide in its own letter's colour (A green, C blue, G amber, T red, N grey), the letters written above and below.

**The reference genomes** are models of sizes: each is as long as its genome, and every base is N (unknown), drawn grey at every level. No sequence is in the build. Seventeen are listed: human (T2T-CHM13), chimpanzee, mouse, zebrafish, fruit fly, nematode and baker's yeast, with chromosome lengths checked against the UCSC Genome Browser on 13 December 2026; and thale cress, a malaria parasite, a social amoeba, sets of Enterobacterales, Streptococcus, lactic acid bacteria, sulfur oxidizers, intracellular bacteria, Archaea and bacteriophages, **whose lengths are from memory and not yet checked**.

**Your own files.** Drop FASTA, FASTQ, GenBank or GFF on the window (O to browse; .gz works). A 10 MB genome opens in a fraction of a second. Several sequences lie end to end, with a map of them along the top edge. A BED file dropped on what is open is laid on as a ring of its own. N, lower-case letters and ambiguity letters are handled (the last shown as N, and counted in the note on opening). Files are read in your browser and sent nowhere.

**Controls** (the "Review controls" button, bottom left, lists them for the view you are in; ? How to in ☰ More has them all)

| Do | How |
| --- | --- |
| Zoom | scroll or pinch; W nearer, S farther; the scale (bottom right) steps out |
| Fly at the present zoom | A left, D right, R up, F down (Shift: faster) |
| Travel along the sequence | drag or swipe; ◀◀ ▶▶ in the dock; Space holds or moves |
| Spin the wheel | two-finger swipe on the rim, drag, flick, or the arrow keys |
| Turn the view | Option + scroll or drag (sideways: about the upright axis; up and down: about the level one) |
| Thickness / height | Shift + scroll, [ ]; T for the true shape |
| Magnify the picture as it is | hold Z; X to come back |
| Home | the Home button, or 0 |

Top left: the title (name, Beta, position, and what you choose in ☰ More › Listed under the title). Top right: Home, open a file, the hand, ☰ More. Bottom centre: the dock. Bottom right: the scale, and a line under it when the picture is stretched. Three looks: Dark, Bright, Colour.

## How true it is

- **Geometry**: the B-DNA fiber model of Arnott & Hukins (1972), atom for atom, for every base pair: rise 3.38 Å, twist 36°, 10 bp a turn, right-handed. DNA in water has about 10.5 bp a turn, and real DNA bends; here every pair is ideal, and How to says so.
- **Stretching** is allowed; a line under the scale says when the picture is not in its true shape.
- **The wheel** is a way to see the whole, not the molecule's shape. A linear molecule closed into a circle is marked as such.
- **An unknown base (N)** has no atoms of its own: its grey shape is a stand-in (the atoms of an A·T pair, without the bonds between the two), and a line on screen says so whenever one is in view as atoms.
- **The chromosome shapes** are schematic: lengths to scale with each other, widths not, no banding.
- **The tree on the hand** is figurative, and says so.
- **PhiX174** as Illumina's reference: NC_001422.1 with five single-base differences ([content/sequences/CREDITS.md](content/sequences/CREDITS.md)). Single-stranded in the virus; shown double-stranded.

## Not done, and not checked

- Checked only in Chrome (Playwright) in a copy of the app. Not yet tried: the owner's Mac, Safari, Firefox, a real trackpad, phones and touch (the names on the hand need a pointer), Bright and Colour for the newer views.
- Ten references' lengths are unchecked; centromere places are held for the human and the mouse only.
- A set of genomes is one leaf on the hand; a file of your own has no leaf; the tree is not laid out from data and has no room yet for many genomes.
- No "go to position" in the present controls; from a whole chromosome to its atoms is a long zoom.
- Sequence fetched as needed (`src/core/source.ts`: a .2bit reader and a store of stretches in view) is built and tested but not wired to the drawing. The plan for the human genome (T2T-CHM13 held as the reference, converted to GRCh38 for the common standard, other genomes as differences from it) is in [docs/ROADMAP.md](docs/ROADMAP.md).
- ? How to does not yet describe the hand or the reference genomes.

## Going live (0.2.0: the public beta)

**Not started.** As of 16 December 2026: no GitHub remote; genomology.org is registered at GoDaddy and not yet on Cloudflare (the owner will change its nameservers to Cloudflare's, and may transfer the registration later); the draft on `beta-0.2.0` has not been called final or merged.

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
npm run dev        # http://localhost:5174 (sp4cetime keeps 5173)
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Local dev server with hot reload |
| `npm test` | Unit and property tests (Vitest + fast-check): 74 |
| `npm run typecheck` | TypeScript, strict mode |
| `npm run build` | Production build into `dist/` |
| `npm run check` | All three; run before every commit |
| `npm run single` | Build, then one self-contained `dist/genomology.html` (about 410 KB) |

## Layout

```
src/core/     Pure TypeScript: sequences (and Unknown, a sequence of N of any length), the helix (fiber model),
              camera, levels of detail, the wheel, motion and flights, ruler, themes, files (FASTA, GenBank, GFF),
              overlays (BED), sequence sources (.2bit), the renderer.
src/app/      React UI: App (the page and keys), Pane (title, buttons, dock, ☰ More), DnaCanvas (frame loop and
              gestures), view (the controller), references (the catalogue), KingdomTree and GenomeIcons (the hand),
              files (opening and laying over), How to.
content/      Themes and sequences as validated JSON.
scripts/      Python scripts that build the data from its sources; inline.mjs for the single-file build.
docs/         ROADMAP.md (to-do lists), adr/ (architecture decisions, 0001 to 0008).
```

- [CLAUDE.md](CLAUDE.md): rules and context for anyone (human or AI) changing the code. [AGENTS.md](AGENTS.md) points other tools to it.
- [DECISIONS.md](DECISIONS.md): every decision with its reason; its first section is where things stand.
- [CHANGELOG.md](CHANGELOG.md): what changed in each version.

## Where it is going

The to-do list is in [docs/ROADMAP.md](docs/ROADMAP.md): 0.2.0 ends with the public beta on genomology.org; then real sequence for the references fetched as needed, every remote genome on the hand, pasting a sequence, codons and reading frames, proteins under their genes, capture (screenshots, GIFs, videos) and paths as in sp4cetime, A- and Z-DNA, and later a 3D Fly mode and Genomology as sp4cetime's **Cellular** mode on the shared spheres model.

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
