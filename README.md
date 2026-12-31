# Genomology · DNA viewer

**Any genome, from the tree of life down to its atoms.**

Genomology is the companion to [sp4cetime](https://sp4cetime.org), on the same bones. A DNA sequence is drawn as its true double helix, built atom by atom from the B-DNA fiber model. Zoom out and the atoms become base pairs, then blocks of sequence, then genes; further out the whole molecule curls into a wheel standing in the window.

It opens on **PhiX174**, the 5,386-base phage genome Illumina spikes into every sequencing run as a control; ☰ More › Sequences has the others that come with it (lambda so far), fetched when chosen; and it shows any FASTA, FASTQ, GenBank, GFF or BED file dropped on it.

**Where it stands (31 December 2026).** **0.3.0 is released** (31 December 2026): `local-0.3.0` merged into `dev` and `main`, tagged `v0.3.0`. It is the second version for the web, after 0.2.0 (17 December 2026). It holds all of 0.2.1 (18 December 2026, never on the web: amino acids in six frames, the circle seen head-on, the arrows and the paces reworked, flying with a little weight, Paths with ▷ Play and ⏺ Record) and the owner's review of 29 to 31 December: the zoom out from the straight molecule to a closed circle, genes as solid boxes whose names keep their size and stay the right way up, turning by quarter turns, lambda as a second sequence in a library fetched on demand, ? How to as three pages with the keys drawn as keys, ☰ More as a short stack of rows, and Home at once. Whether the push to GitHub and the deployment to genomology.org have happened, and what was checked on the live site, is in [DECISIONS.md](DECISIONS.md), section 0. [CHANGELOG.md](CHANGELOG.md) has every change. What comes next is under "Where it is going", below.

## Using it

It opens quietly: three seconds of the helix drifting by with no words and no controls, then they fade in (a key or a press brings them at once).

**The views, from widest to closest**

1. **The wheel**: the whole molecule as the rim of a circle. Every molecule is shown as a circle; one that is linear in reality is closed for viewing, with the join marked ("end · 1") and the words "linear, shown as a circle".
2. **Genes**: slim solid bars floating off the stretch that codes for them, on a faint beam; outside the wheel for one strand, inside for the other (always; the choice was taken out of the menu in 0.3.0), and beside the wheel when it is seen from its edge. They come in only after the Base pairs level, zooming out (sooner, among the atoms, when the amino acids are shown).
3. **Sequence**: blocks of colour, each the mix of its bases.
4. **Base pairs**: two backbones as cords and a rounded bar for each base.
5. **Atoms**: every atom except hydrogen, each nucleotide in its own letter's colour (A green, C blue, G amber, T red, N grey), the letters written above and below.

**Paths.** A path is a list of points, each what was on screen when it was set. ▷ Play flies it; ⏺ Record flies it with the controls hidden and saves a video. Paths are small `.genomology.json` files for the sequence they were made on, kept in this browser.

**Your own files.** Drop FASTA, FASTQ, GenBank or GFF on the window (O to browse; .gz works). A 10 MB genome opens in a fraction of a second. Several sequences lie end to end, with a map of them along the top edge. A BED file dropped on what is open is laid on as a ring of its own. N, lower-case letters and ambiguity letters are handled (the last shown as N, and counted in the note on opening). Files are read in your browser and sent nowhere.

**Controls** (the "Review controls" button, bottom left when the page opens, lists them for the view you are in; ? How to in ☰ More has them all, on its Basic and Advanced pages)

| Do | How |
| --- | --- |
| Travel along the sequence, spin the wheel | scroll, or hold an arrow: up and right are forward (toward 3′), down and left are back; Space holds or moves |
| The pace | ◀◀ ▶▶ in the dock, or J L: one ladder, from the fastest toward 5′ down through a hold and up to the fastest toward 3′ |
| Zoom (the levels of detail) | Shift + scroll, Shift + ↑ ↓, pinch, + and −; the scale (bottom right) steps out. No closer than the opening view |
| Move the molecule about the window | click and drag; W A S D (you move up, left, down, right; the picture the other way). Never right out of the window |
| Vertical | ☰ More › Look › View › Vertical: the molecule top to bottom, the writing level |
| Nearer and farther, the picture as it is | hold Z, X |
| Faster | hold F with any held key |
| Turn the view | Option + scroll, drag or the arrows (sideways: about the upright axis; up and down: about the level one) |
| Home | the Home button, or 0: the opening view, at once. ☰ More › Go to… › Set as Home makes the view you have the one it comes back to |
| Go to | ☰ More › Go to…: a position, or a gene |
| Another sequence | ☰ More › Sequences |
| Hide | H: the controls, then the writing too, then all back |
| Paths | ▷ (top right, or P): make a path of points (Enter adds one), ▷ Play, ⏺ Record as an MP4 |

Top left: the title (name, Beta, position, the sequence's name). Top right: Home, open a file, ▷ Paths, ☰ More. Bottom left: the dock (bottom centre on a phone). Bottom right: the scale. Three looks: Dark, Bright, Colour.

## How true it is

- **Geometry**: the B-DNA fiber model of Arnott & Hukins (1972), atom for atom, for every base pair: rise 3.38 Å, twist 36°, 10 bp a turn, right-handed. DNA in water has about 10.5 bp a turn, and real DNA bends; here every pair is ideal, and How to says so.
- **Stretching**: whether the picture is in its true shape is no longer said on the screen: the line that said so ("Showing", listed under the title when chosen) can no longer be chosen, since ☰ More no longer has that list (31 December 2026).
- **Amino acids in six frames** (always shown at the letters; no tick box since 0.3.0) are read by the standard genetic code only, whatever the organism: mitochondria, *Mycoplasma* and others that use another code are not yet read by their own.
- **The wheel** is a way to see the whole, not the molecule's shape. A linear molecule closed into a circle is marked as such.
- **An unknown base (N)** has no atoms of its own: its grey shape is a stand-in (the atoms of an A·T pair, without the bonds between the two), and a line on screen says so whenever one is in view as atoms.
- **PhiX174** as Illumina's reference: NC_001422.1 with five single-base differences ([content/sequences/CREDITS.md](content/sequences/CREDITS.md)). Single-stranded in the virus; shown double-stranded.

## Not done, and not checked

- Checked only in Chrome (Playwright) in a copy of the app. Not yet tried: the owner's Mac, Safari, Firefox, a real trackpad, phones and touch, Bright and Colour for the newer views.
- Nothing longer than lambda (48.5 kb) has been looked at in 0.3.0. A dropped file may be up to 80 MB and 5,000 sequences; the app is sized for bacterial genomes, and how smoothly thousands of genes are drawn round the circle has not been measured.
- Checked in stills, not in motion: most of what changed on 29 to 31 December (the genes' names round a turned circle, the quarter turns, Home, the menu).
- Sequence fetched as needed (`src/core/source.ts`: a .2bit reader and a store of stretches in view) is built and tested but not wired to the drawing, and `Unknown` (a sequence of N of any length) is tested core that nothing in the app makes now. The plan for the human genome (T2T-CHM13 held as the reference, converted to GRCh38 for the common standard, other genomes as differences from it) is in [docs/ROADMAP.md](docs/ROADMAP.md).

## Going live

**Live since 17 December 2026** (0.2.0; 0.3.0 follows it, see "Where it stands"). The site is served at genomology.org and www.genomology.org; genomology.com, .ai and .io redirect to it, keeping the path; page counts are on (Cloudflare Web Analytics, automatic setup); hello@genomology.org forwards to the owner. Not done: the check on a phone, in Safari and in Firefox; the announcement.

Same pathway as sp4cetime: GitHub → Cloudflare Workers → **genomology.org**, with genomology.com, genomology.ai and genomology.io redirecting to it. The step-by-step list, with what was done at each, is in [docs/ROADMAP.md](docs/ROADMAP.md) ("Shipping 0.2.0"). The owner approves anything that publishes, changes an account or touches DNS, and types every password and token.

1. **GitHub.** `lampdiagnostics/genomology`, **public** (created private on 17 December 2026 and opened the same day on the owner's word); CI (typecheck, tests, build, bundle budget) runs on every push.
2. **Cloudflare Workers.** A Worker `genomology` builds from GitHub on every push to `main` (build `npm run build`, deploy `npx wrangler deploy`, `NODE_VERSION=22`; `wrangler.jsonc` serves `dist` as a single-page app, `public/_headers` sets caching and safety headers). Temporary address: genomology.lampdiagnostics.workers.dev.
3. **Domain.** `genomology.org` and `www.genomology.org` attached as custom domains, HTTPS automatic; genomology.com and genomology.ai (and `www`) redirect permanently to genomology.org.
4. **Page counts.** Cloudflare Web Analytics: anonymous, no cookies.
5. **Email.** Cloudflare Email Routing: hello@genomology.org forwards to the owner's inbox.

**Releases.** Only `main` is the website. Work happens on `dev` (or a local branch off it, as `local-0.3.0` was); a version ships by merging into `dev`, then `dev` into `main`, and tagging it (`v0.3.0` was the last; 0.4.0 is next). Cloudflare's builds of other branches give preview addresses but never change genomology.org. CI's limit is on the script the page opens with (150 KB gzipped; 0.3.0 opens with about 124): sequences are in the library and the Paths panel, the recorder and ? How to are fetched when first used, so none of them counts.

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
| `npm test` | Unit and property tests (Vitest + fast-check): 118 |
| `npm run typecheck` | TypeScript, strict mode |
| `npm run build` | Production build into `dist/` |
| `npm run check` | All three; run before every commit |
| `npm run single` | Build (`--mode single`, with the pieces fetched on demand put back inside), then one self-contained `dist/genomology.html` (about 445 KB). Opened from a disk it has no library: PhiX174 alone |

## Layout

```
src/core/     Pure TypeScript: sequences (and Unknown, a sequence of N of any length), the helix (fiber model),
              camera, levels of detail, the wheel, motion and flights, ruler, themes, files (FASTA, GenBank, GFF),
              overlays (BED), sequence sources (.2bit), the renderer.
src/app/      React UI: App (the page and keys), Pane (title, buttons, dock, ☰ More), DnaCanvas (frame loop and
              gestures), view (the controller), files (opening and laying over), data (themes, PhiX174, the
              library), paths (playing a path) and, each fetched when first used, PathsPanel, record (with
              videoEncode and core/mp4) and HelpDialog (? How to).
content/      Themes, and PhiX174 (the one sequence inside the app), as validated JSON.
public/       Served as it is: library/ (the other sequences, an index, credits, how to add one), _headers,
              the favicon.
scripts/      Python scripts that build the data from its sources; inline.mjs for the single-file build.
docs/         ROADMAP.md (to-do lists), adr/ (architecture decisions).
```

- [CLAUDE.md](CLAUDE.md): rules and context for anyone (human or AI) changing the code. [AGENTS.md](AGENTS.md) points other tools to it.
- [DECISIONS.md](DECISIONS.md): every decision with its reason; its first section is where things stand.
- [CHANGELOG.md](CHANGELOG.md): what changed in each version.

## Where it is going

The to-do list is in [docs/ROADMAP.md](docs/ROADMAP.md). Next (its "After 0.3.0"): Paths that come with the app, walking step by step through the conjecture films, with the same machinery as sp4cetime; merged gene boxes and read-outs across the genome (GC content, RNA-seq, proteome), both drafted in the Sand on 30 December 2026 and not approved; more sequences in the library; larger genomes read in pieces. Not decided: whether quintome.org and prokaryotology.org are sites of their own or parts of Genomology. Beyond that, in three streams: building in public, views and functions grown on a collection of 2,500 *Streptococcus pneumoniae* genomes, and the "web of life" (the Hand – Thicket – Jewels model, with a place for every public genome and sequence fetched as needed); also on the list: pasting a sequence, proteins under their genes, screenshots and GIFs, A- and Z-DNA, and later a 3D Fly mode and Genomology as sp4cetime's **Cellular** mode on the shared spheres model.

## Licence

- **Code**: [Apache License 2.0](LICENSE), with a [NOTICE](NOTICE).
- **Documentation**: [CC BY 4.0](LICENSE-docs.md).
- **The names** Genomology and sp4cetime: trademarks ([TRADEMARK.md](TRADEMARK.md)).
- **Data** keeps its own terms (NOTICE, content/sequences/CREDITS.md, public/library/CREDITS.md).

## Credits

Also in the app, under ? How to.

- [sp4cetime](https://sp4cetime.org), the instrument this is built on.
- B-DNA coordinates: S. Arnott & D. W. L. Hukins, *Biochem. Biophys. Res. Commun.* 47 (1972) 1504–1509, via Amber NAB's `fd_helix` and David O'Connor's `mol_defs`.
- PhiX174: NCBI RefSeq NC_001422.1; Illumina's PhiX control reference. Lambda: NCBI RefSeq NC_001416.1.
- Flights between views: J. J. van Wijk & W. A. A. Nuij, "Smooth and efficient zooming and panning" (2003).
