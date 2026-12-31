# Roadmap and to-do lists

To-do lists by version. Everything not done is here. Changes collect on the `dev` branch; a version ships to the website when it is merged to `main` and tagged (CLAUDE.md rule 9).

## Three streams (17 December 2026)

The work is in three streams:

1. **In public**: posting the current "build-in-public" app to genomology.org.
2. **Pneumo**: developing the app's views and functions with a series of 2,500 *Streptococcus pneumoniae* genomes (multi-contig), for deconstruction and the search for virulence factors.
3. **Web of Life**: the Hand – Thicket – Jewels model, to be merged with the main app eventually.

Stream 1 is the 0.2.0 list below. Stream 3 is "The web of life" under "On the list". Stream 2 has no list here yet.

## 0.1.0 — done (3 November 2026)

- [x] The helix: B-DNA fiber model atom by atom; PhiX174 (Illumina's control) as the default; move toward 5′ or 3′, round and round on a circle; width and height zoom; roll; Atoms → Base pairs → Sequence → Genes; wireframe skeleton under round balls; three themes; round and full window; phones.
- [x] Open source files: Apache 2.0 code with a NOTICE, CC BY 4.0 docs, the name as a trademark.
- [x] Deploy files: `wrangler.jsonc`, `public/_headers`, `robots.txt`, favicon, CI.
- [x] Tagged `v0.1.0` in `~/genomology` (not yet pushed).

## After 0.3.0

Not started. In the order the owner has spoken of them (30 and 31 December 2026):

- [ ] **Paths that come with the app:** adaptations of the conjecture films, walking step by step through the five-minute film. The same machinery and content as sp4cetime, quintome and slowerverse. Genomology has points, captions, timed glides, ▷ Play and ⏺ Record; sp4cetime 0.5.0 also has paths fetched from the site (`loadExamples`), sound in a recording, screenshots and GIFs, a choice of video size, and skins named by a point's look. A film's path belongs in `public/library/`, fetched when chosen. To settle first: what is common to the four apps (playing, captions, glides, recording) and what stays each app's own (what a point holds).
- [ ] **Merged gene boxes:** drafted in the Sand, `sand/genomology/2026-12-30-merged-gene-boxes-r1/`, not approved; its questions are open (what a run's colour says, what it is called, named units).
- [ ] **Read-outs across the genome** (GC content, RNA-seq, proteome, after the owner's Paris poster): drafted in the Sand, `sand/genomology/2026-12-30-genome-read-outs-r1/`, not approved; its questions are open (where the data comes from, several conditions, gene averages, the five components of quintome).
- [ ] **More sequences in the library** (`public/library/README.md` says how).
- [ ] **Larger genomes:** a dropped file is read whole (80 MB, 5,000 sequences at most) and the app is sized for bacteria. Beyond that, sequence read in pieces (`src/core/source.ts`, built and not wired) with summaries for the wide views; a file on Cloudflare may be 25 MiB at most. Not measured: how smoothly thousands of genes are drawn.
- [ ] **Not decided** (the owner, 31 December 2026): whether quintome.org (DNA, RNA, protein, metabolites, phenotype) and prokaryotology.org (the hand, the branches and the cloud of all living things) are sites of their own or parts of Genomology; each is thought of as an online multimedia journal edited by the owner.
- [ ] From 0.3.0's review, left as they are: after Option + ↑ the place looked at is on the far, shaded side of the circle; names on boxes seen at a slant are squeezed with the box; held Option + arrow turns by the tap's rule, not the films' closing spins; once the "Review controls" button has faded there is no way back to that list but a reload; nothing was checked in motion, in Safari or Firefox, on a phone, or in Bright and Colour for the newer views.
- [ ] Kept in the code though nothing uses it now: the tip of the wheel toward its rim (`wheel.ts`: `TIPS`, `facingRim`, `FACE_RIM`), the levelling of what stands off a tipped rim (`render.ts`: `levelAt`, `nearHalf`), `Unknown` and `source.ts`. Take out or use.

## 0.3.0 — released (31 December 2026)

The second version for the web. Made on the owner's Mac, branch `local-0.3.0` (off `local-0.2.1`), from 29 to 31 December 2026; merged into `dev` and `main` and tagged `v0.3.0` on the owner's word. What is in it is in CHANGELOG.md. (The list further down headed "Later (was planned as 0.3.0)" was written before this number was used.)

- [x] `package.json` 0.3.0; the changelog; README, DECISIONS, CLAUDE.md and this page.
- [x] The owner's last look in the browser (`npm run dev`), and the changes from it (29 to 31 December).
- [x] On the owner's word (31 December: "Then let's release it"): `local-0.3.0` into `dev`, `dev` into `main`, tag `v0.3.0`.
- [x] Pushed by the owner, CI passed, and seen live at genomology.org (31 December): DECISIONS.md, section 0.
- [ ] Not yet: a look on a phone, in Safari and in Firefox; the announcement.

## 0.2.1 — local only (18 December 2026)

On the owner's Mac, branch `local-0.2.1`; not pushed. What is in it is in CHANGELOG.md and ADR 0009. Left over for 0.2.2 or later:

- [ ] The six-frames draft's open questions: which genetic code (read `/transl_table` from GenBank; a list in ☰ More), the colours, the highlight, the reverse strand's numbering, a sideways phone.
- [ ] The head-on draft's open questions: how far back; the beams; the Atoms level on the same rule; names on thin sides.
- [ ] Tests for `reach`, `fittedHeight`, `fitFor`, `flyAlong`, the name's side; the 10 MB genome swung round, timed.
- [ ] Paths: continue and rename a saved path; pause and flight time per point in the panel; the Download package; example paths.
- [ ] Not yet seen: Safari, Firefox, a phone, touch, a dropped GenBank file with genes on both strands, a path on a dropped file.
- [ ] Whether and when `local-0.2.1` joins `dev` (a push of `dev` makes a public preview address).

## 0.2.0 — live on genomology.org (17 December 2026)

0.2.0 is whatever we change on `dev` between now and the launch, then the steps below, in order. The version ends when genomology.org is live. The owner approves anything that publishes, changes an account or touches DNS, and types every password and token.

### Changes on `dev` before the launch
- [ ] The changes we make together (listed in CHANGELOG.md under Unreleased as they land).
- [x] On branch `beta-0.2.0` (12 Dec 2026, for the owner to try before it joins `dev`): condensed controls as sp4cetime's, chosen lines under the title, solid atoms, Option + drag to turn, FASTA/FASTQ drop with stacked contigs (brought forward from 0.3.0), About this beta, the link preview.
- [x] **The simpler app** (owner, 17 Dec 2026): the hand, the seventeen reference genomes and the chromosome drawings are taken out of the app and kept in the Grove's Sand as models. The app shows PhiX174 and the files dragged into it. Where they are going is "The web of life" below.
- [ ] Beta basics, as sp4cetime had them at its launch: an "About this beta" note in ? How to (what it is, how true it is, privacy: no cookies, anonymous page counts), feedback address hello@genomology.org, a link preview image (`public/og.png`, `og:image` and `twitter:image` on genomology.org), no public source maps.
- [x] Canonical address and link tags point at **genomology.org** (`index.html`).
- [ ] Pre-launch review for bugs; fixes in CHANGELOG.md.
- [ ] Check on a laptop, a phone and a tablet (Safari, Chrome, Firefox): every level, themes, round and full, roll, keys, touch, reduced motion; frame rate at the Atoms level.

### Shipping 0.2.0
1. [x] **Release** (17 Dec 2026, local). Move Unreleased in CHANGELOG.md under 0.2.0; bump `package.json` to 0.2.0; merge `dev` into `main`; tag `v0.2.0`.
2. [x] **GitHub.** Create `lampdiagnostics/genomology` (**private** for now, the owner, 17 Dec 2026; empty); from the Mac: `git remote add origin https://github.com/lampdiagnostics/genomology.git`, `git push -u origin main dev`, `git push origin v0.1.0 v0.2.0`. Check CI passes. Optional: give Claude's GitHub app access to this repository only. Releases for v0.1.0 and v0.2.0 on the Releases page (seen only by those with access while the repository is private). The site at genomology.org is public either way; Cloudflare builds from a private repository once its GitHub app is given access to it. The repository is made public later, on the owner's word; before that, the history is looked through for anything that should not leave the Mac. **Done 17 Dec 2026: created private; `main`, `dev`, `v0.1.0` and `v0.2.0` pushed; made public the same afternoon on the owner's word. GitHub Actions was switched on for the repository that evening (the "Enable Actions on this repository" button on its Actions tab); CI runs on every push to `main` and `dev` from then.**
3. [x] **Cloudflare Worker.** Workers & Pages → Create → import `genomology`; production branch `main`; build `npm run build`, deploy `npx wrangler deploy`, variable `NODE_VERSION=22`. Check the temporary address genomology.lampdiagnostics.workers.dev. Decide on builds of `dev` (preview addresses only) or turn them off. **Done 17 Dec 2026: Worker `genomology`, production branch `main`, preview builds on (pushes to `dev` get a preview address only).**
4. [x] **Domain.** Add genomology.org to Cloudflare (change its nameservers at the registrar if it is not there yet); attach `genomology.org` and `www.genomology.org` to the Worker as custom domains; HTTPS is automatic. **Done 17 Dec 2026: the domain was already on Cloudflare; `genomology.org` and `www` attached.**
5. [x] **Other domains.** Add genomology.com and genomology.ai to Cloudflare and redirect them (and their `www`) permanently to `https://genomology.org`, keeping the path: a Redirect Rule per zone (or one Bulk Redirect list), status 301. Same as sp4cetime.com and .ai → sp4cetime.org. **Done 17 Dec 2026 for .com and .ai, and for genomology.io too (the owner: "might as well point genomology.io for now, although maybe I will remove it before I have to renew it"): one Redirect Rule in each zone, "Everything to genomology.org".**
6. [x] **Page counts.** Cloudflare Web Analytics on genomology.org (anonymous, no cookies), said so in About this beta. **Done 17 Dec 2026: automatic setup, as sp4cetime.org.**
7. [x] **Email.** Cloudflare Email Routing: hello@genomology.org forwards to the owner's inbox (rule, destination, the DNS records, verify the inbox). **Done 17 Dec 2026: hello@genomology.org → lampdiagnostics@gmail.com.**
8. [ ] **Check the live site** on genomology.org and through each redirect (.com, .ai, .io, www), on a laptop and a phone. (Checked in the Claude Browser on 17 Dec 2026: the site, `www`, and all three redirects with their paths. Still to do by the owner: a phone, Safari, Firefox; a test message to hello@genomology.org.)
9. [ ] **Announce** to a small group alongside sp4cetime (link from sp4cetime's About, and the other way), with a short recording.

## Later (was planned as 0.3.0) — your own sequences

- [x] Open a FASTA or FASTQ file by dropping it (done in 0.2.0).
- [x] GenBank and GFF annotation by dropping the file (done in 0.2.0).
- [ ] Paste a sequence. A Sequence menu in the bottom-left box (sp4cetime's SPACE corner). Validated like themes; kept in the browser (IndexedDB) and as files.
- [ ] A few bundled examples: pUC19 (circular plasmid), lambda (linear, 48.5 kb), a human gene (e.g. HBB with its exons and introns), the E. coli genome (4.6 Mb: needs tiled composition and lazy loading).
- [ ] Search for a short sequence (and its reverse complement); jump between hits.

## On the list

### Reading it
- [ ] Codons and reading frames: the three frames on each strand as amino-acid letters under the genes; start and stop codons marked.
- [ ] Proteins under their genes; features other than genes (promoters, origins, repeats).
- [ ] GC content and skew as a line along the band.

### Capture and paths (from sp4cetime)
- [ ] Capture: P screenshot, G GIF, V video, watermarked.
- [ ] Paths: Return to set START, POINT 1 …, flights between points; `.sp4ce.json` points with a sequence position (the same file format family).
- [ ] A live link for screen savers (`genomology.org/?live`).

### The web of life: Hand – Thicket – Jewels (not built yet)

Everything in this section is where Genomology is going. None of it is in the app. The app as it stands shows PhiX174 and whatever files are dragged into it.

#### The aim

**Genomology seeks to sort out every fragment of sequence that has ever come out of a sequencer and reclassify it as part of an aesthetic layer on top of current maps.**

**Genomology bins every fragment as "known function" or "unknown function".**

**It takes all sequencing and naming in the order it was done, and reclassifies each and names each in the order of their estimated appearance on the genomic backbone.**

**For example, so many human genes are classified in cancer metabolism because cancer is the reason they were sequenced and named. But the functions are much more ancient.**

- (Two such, from memory and to be checked before they are printed: RAD51, studied for its part with BRCA2 in breast cancer, is the eukaryotic relative of bacterial RecA and archaeal RadA, which mend broken DNA in all cellular life. RAS, named for rat sarcoma, is one of a family of small GTP-binding switches with relatives in prokaryotes.)
- (Two orders, then. The order things were sequenced and named is history: dates of deposit and of naming, which the archives record. The order of appearance is an estimate: how far back a family can be traced, on the backbone of what all life shares. The second is laid over the first; the first is kept.)
- (Known or unknown is said with its grounds: known by experiment, known only by likeness to something known, or unknown. A fragment can move from one bin to the other as work is done.)
- (An estimated appearance is shown as an estimate. Gene transfer between branches blurs it, and a family that cannot be traced back is not thereby young.)
- (Every fragment takes in what belongs to no named organism: contigs that were never binned, metagenomes, and the mobile elements. The sections below say how: a place for every genome, the pieces a genome can be cut into, and names drawn from the microbial soup.)
- (On top of current maps: nothing in today's nomenclature, coordinates or taxonomy is replaced. The layer is laid over them and can be switched off.)
- (It is an aim, not a claim about what the app holds. The archives are far larger than one app can carry, which is why the map is to work from reference backbones and recall one view at a time.)

#### The guiding principle: mosaicism

**The guiding principle is mosaicism, building on Jane Jacobs' concept of development as the bringing together of independent developments. Genome fragments come together, whole genomes come together, communities of organisms come together, and split up, in an endless sea of random variation from which functions can emerge, be encoded, and merge with other functions that developed for other reasons, to meet a brand new challenge: like the axle and the wheel, developed in isolation, coming together to make the first cart.**

- (Three scales, then, and the app is to show each: fragments joining within a genome, which is what the ways of breaking a genome up are for; whole genomes joining, as the mitochondria and chloroplasts did, between the two domains on the hand; and communities joining and parting, which is where metagenomes come in.)
- (Coming together and splitting up are both events on the web: each makes a node.)
- (Biology has its own names for parts of this, to be linked where they apply and checked before they are printed: domain shuffling, symbiogenesis (Margulis), exaptation (Gould and Vrba), and François Jacob's "tinkering".)
- (Jacobs' idea is given here in the owner's words. Before the app quotes her, the wording is to be taken from her own books, *The Economy of Cities* and *The Nature of Economies*.)

#### The picture

**The genome of each living creature is a jewel adorning the branches of a tree. The web of life, seen from afar, would look like a tangled briar, the relic of life's progress, with shining, glinting genomes moving forward, indicating the present moment.**

- (This is the look the widest view is to grow toward. The briar is the past: dim, tangled, and drawn as a relic, since most of it is unknown. The jewels are the genomes held now: bright, each with its own glint, at the moving front.)
- (For the Builder, when its time comes: the glint and the forward movement are functions of the clock, as every frame must be (rule 2). The briar is figurative unless a branch is known, and the view says so (rule 4). A jewel could be the genome's own tile, so that its glint is its own.)

#### The hand, in time: every public genome

The hand is to be drawn again from scratch. The first hand and the seventeen model organisms were taken out of the app on 17 December 2026 and are kept in the Grove's Sand as models (`sand/genomology/2026-12-16-genome-basemap-r20/models/`), beside the hand of clusters drafted there (revisions 1 to 19). Where the new one is going:

- [ ] **A place for every publicly available genome.** A placeholder for each, in two domains (Prokarya, Eukarya) and five kingdoms (the prokaryotes, Protoctista, Fungi, Plantae, Animalia), whether or not its sequence is yet held here.
- [ ] **Every present-day genome is the tip of a branch: the "now".** The branch behind it holds an evolutionary history that is unknown or only partly known, and is drawn as that, not as settled.
- [ ] **Every living creature is the current manifestation of cells that have been alive since life began: a branch tip (if it has no descendants), or a node (if it creates offspring or shares its DNA with other creatures).**
- [ ] (So a tip is not fixed. A creature is a tip only until it has offspring or passes DNA to another, and then it is a node with tips beyond it: the "now" is a moving front. And sharing DNA makes a node as surely as offspring do, which is what joins the tree into a web.)
- [ ] **The tree is a web.** Branches are joined across by symbiotic acquisition (the mitochondria and chloroplasts between the two domains), by mobile genetic elements (viruses, bacteriophages, plasmids), and by horizontal gene transfer more broadly (uptake, competence, autolysis).
- [ ] **Comprehensive but FAST.** Frequent nodes along the branches, each with a reference backbone; the genomes near a node are kept as variation maps projected onto that backbone, not as whole sequences. (The human genome is already planned this way: T2T-CHM13 as the reference, other human genomes as differences from it.)
- [ ] **One view at a time.** Only the details of the single view in hand are recalled and displayed; the map is never bogged down in all the data. (Sequence on demand, `core/source.ts`, is the first piece of this.)

#### Motifs: the genomic soup

The hand contains, in theory, every present genome, and any genome can be chopped up into any number of motifs.

- [ ] **The smallest motif is the codon.** (The 8 × 8 codon picture on each tile of the Sand draft is this level.)
- [ ] **Larger motifs encode structure or function**: protein families and domains (Pfam and the like), labelled where they lie along the sequence.
- [ ] **The stretches between them are labelled too**, and compared with each other, not left blank.
- [ ] **Together they are the "genomic soup"**: the stock out of which variations are generated and tried out in the environment.
- [ ] (To settle: what counts as a motif between the codon and the domain, and how the stretches between are named and compared.)

#### Ways to break up a genome

There should be multiple ways to break up genomes in the app:

- [ ] **Equally sized pieces.** (The Sequence level already draws blocks of equal length; this makes the pieces things that can be named, compared and placed on the hand.)
- [ ] **Coding regions against non-coding regions.** (From the genes of a GenBank or GFF file, which the app reads now.)
- [ ] **Operons.** (Needs operons marked in the annotation, or predicted from gene spacing and strand; a prediction is said to be one.)
- [ ] **Pfams**: by protein family and domain.
- [ ] **At restriction enzyme sites.** (Needs a table of enzymes and their recognition sequences, with its source and licence recorded.)
- [ ] **At any site designated by the user.** (A BED file already lays a user's own spans on a sequence, `core/overlay.ts`; this adds cutting there, and placing a cut by hand.)
- [ ] **Contigs.** Not chosen by the user: a relic of the sequencing procedure, where the assembly broke. (The app already lays a file's contigs end to end and marks each break; this names them as one more way the genome comes in pieces, and says that their ends are not biology.)
- [ ] (Whichever way is chosen, the pieces are the motifs of the section above: each can be labelled, compared with the others and set out by likeness.)

#### Functions by the First Cell's problems

The functions should be organized by the problems the First Cell would have had to solve to persist and self-replicate in the cooling crust, fueled by the flow of energy from the center of the planet to the cold depths of space (underground), and the sun's radiation (on the surface).

- [ ] **Two sources of energy head the scheme**: the planet's own heat and chemistry, underground; the sun's radiation, on the surface.
- [ ] **Every function is filed under the problem it answers**, and through it every gene and fragment binned "known function".
- [ ] **"Proto-viruses", or mobile genetic elements, are primordial vehicles of intercellular communication, built in from the start.** They are not latecomers or parasites added to finished cells: carrying sequence from one cell to another is one of the First Cell's own problems and one of its own answers.
- [ ] **In this conception, viruses are not cells; they are components of cells: SIGNALS.**
- [ ] (So a virus is not one more creature on a branch. It is a message that cells make, send and receive, and its sequence is filed with the cell's own means of signalling as much as with its means of passing sequence on. On the hand this argues for drawing the mobile elements as what passes between the clusters, not as clusters of their own.)
- [ ] (The usual view keeps viruses apart from cells as replicators in their own right, and many of them do harm to the cells that carry them. The app can hold the owner's conception as its layer and still say what a given virus does.)
- [ ] (So the last problem in the list below, taking up and passing on sequence from others, has its own kind of fragment: the mobile elements. On the hand they now sit beside it; in time they belong woven through it, as the threads of the web.)
- [ ] (How viruses began is not settled. That some are as old as cells, or older, is one of several accounts, and has support in coat-protein shapes shared by viruses of all three kinds of host. "Built in from the start" is the owner's position and is stated as that.)
- [ ] (A first list of the problems, mine, for the owner to strike or reorder: keeping an inside apart from an outside; taking energy from a gradient, chemical or of light; building its own substance from what is at hand, carbon first; moving things in and out; keeping a record and copying it; reading the record into working parts; mending damage; sensing and responding; dividing; taking up and passing on sequence from others.)
- [ ] (The shortlist for all life, below, should fall under these headings; where a problem has two unrelated answers in the two domains, as with the membrane's lipids and the copying of DNA, the scheme shows both.)
- [ ] (The cooling crust is the owner's picture of where this began. It is a leading account, not a settled one, and the scheme does not depend on it: the problems are the same wherever the first cell lived.)

#### Names from the microbial soup: an "aesthetic" layer

A layer on top of existing nomenclature, in which the naming of genes in "higher" creatures is based on functions invented in the microbial soup before larger-bodied creatures arrived on the scene.

- [ ] **The premise.** Eukaryotic structure and metabolism are an extension of prokaryotic structure and metabolism: what Eukarya can do, respiration, is just one of the things Prokarya can do. (This holds well for metabolism. For structure the parts have prokaryotic ancestors, but the nucleus, the endomembranes, the spliceosome and meiosis are new as a combination; the layer should say so where it applies.)
- [ ] **Each gene keeps its current name** and gains the name of the ancient family it descends from, with how far back that family goes. A choice in ☰ More: names current or ancestral.
- [ ] **The shortlist for all life** is the backbone: the gene families present in both domains and all five kingdoms, Archaea included. They are few and mostly the machinery of translation (ribosomal RNAs and about thirty ribosomal proteins, tRNA synthetases, translation factors, the large subunits of RNA polymerase, SecY and the signal recognition particle). (Written from memory of the literature on 17 December 2026; the list and its count are to be checked against published sets before it is built.)
- [ ] (Rule 4, be honest: say "descended from", not "is", since a gene's present job is often not its ancestral one; a gene made of several ancient parts gets several names; a gene with no known microbial ancestor says so.)
- [ ] (Sources to weigh: orthology groups such as COG, eggNOG, OrthoDB or PANTHER for the families; Pfam and InterPro for the parts; a gene's age from the oldest level at which a relative is found. Each needs its licence recorded.)

### Later
- [ ] Truer geometry: sequence-dependent step parameters (twist, roll, slide) from a published table; A-DNA and Z-DNA; bending and supercoiling for circular DNA; hydrogens.
- [ ] Space-filling (van der Waals) and element (CPK) colouring as Elements toggles.
- [ ] **Fly mode** (3D, Three.js, lazy-loaded) along and around the molecule, as in sp4cetime: only if the owner sees a point.
- [ ] Genomology as sp4cetime's **Cellular** mode on the shared spheres model (sp4cetime docs/SPHERES.md).

## The human genome (decided 13 December 2026; nothing here is built)

The owner's decisions: hold **T2T-CHM13** as the one human reference; show any other human genome as its **differences** from that reference; **convert** positions to and from GRCh38.

In order:

1. **Pack sequence at 2 bits a base** in memory (with a mask for N), and raise the file limit, so that one chromosome opens from a local file. No server.
2. **The model's chromosomes from T2T-CHM13**: the lengths were taken from UCSC hs1 on 13 December 2026, with centromere places carried over in proportion from GRCh38's approximate ones. That model was taken out of the app with the other reference genomes on 17 December 2026 and is kept in the Grove's Sand. When it comes back, take the centromere places from the assembly's own annotation.
3. **Windows, not the whole**: the sequence becomes a source asked for the stretch in view; summaries at several resolutions are prepared once, outside the app, for the zoomed-out levels. A stretch not yet arrived is drawn as unknown.
4. **Hosting** of the packed reference and its summaries beside genomology.org, fetched by byte range. Needs the owner's word: it is a deployment.
5. **Differences**: read a variant file (VCF) against the reference and draw the person's genome as the reference with their differences laid on it. Each file's reference is recorded; GRCh38 files are converted with a chain file, and what does not convert is counted and said.

Open: large rearrangements do not fit "differences from one line of sequence" well; a pangenome graph is the field's answer and is not planned here.
