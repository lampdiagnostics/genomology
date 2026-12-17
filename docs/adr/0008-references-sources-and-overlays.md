# ADR 0008: Reference genomes, sequence sources, formats and overlays

13 December 2026. Status: accepted (the owner's request, below); **amended 17 December 2026: the catalogue, the hand and the chromosome drawings are withdrawn from the app (see the foot of this page)**; the readers, the sequence source and the overlay ring are built and stand; no sequence is in the build and none is fetched yet.

The owner: "Can you build this into genomology.org, including the publicly available reference sequences for other model organisms. Enterobacteriales pangenome, Streptococcus pangenome, S. cerevisiae, Nematode, Drosophila, Zebrafish, Mouse, Chimp? Leave the sequence out of the build for now, but make a place for them in the code for the website to access the sequence of visible stretches as needed, quickly. The website should be structured to easily accept multiple formats of sequence, labelling schemes, in ring format, on top of the standard overlays." And: "model Archaea, bacteriophage".

## The catalogue (`src/app/references.ts`)

One entry for each reference: its name, group, assembly, where its lengths are from and whether they were checked, how its DNA is packed, its parts (name, length in base pairs, circular or not, centromere where known), and two empty places: `sequence` (a `SourceSpec`: a format and an address) and `overlays` (annotation by address). Adding a reference is adding an entry.

- Human (T2T-CHM13 v2.0, the decided reference), chimpanzee (panTro6), mouse (GRCm39), zebrafish (GRCz11), fruit fly (dm6), nematode (ce11), baker's yeast (sacCer3): lengths from the UCSC Genome Browser's chromosome sizes, read on 13 December 2026. Human centromere places are GRCh38's approximate ones carried over in proportion, for the drawing only; the mouse's are put at 3 Mb (its chromosomes have the centromere at one end); the others have none marked and are drawn as plain rods.
- Enterobacterales, Streptococcus, Archaea, bacteriophages: sets of well-known genomes side by side, their lengths **written from memory and not checked** (`checked: false`; the note on opening says so). A pangenome has no single line of sequence: these sets stand in for one until it is drawn as such.

A reference opens as a model of sizes: its parts end to end, every base N, one position for 1, 10, 100 or 1,000 base pairs (`modelScale`: the smallest that keeps the model under about 3.5 million positions). Zoomed right out its parts stand side by side; one clicked opens alone as a circle, with its shape and "you are here" (ADR 0007's later notes). At the deepest zoom a model shows nucleosomes where the organism has them (`packing`), otherwise the bare strands; both say the letters are not loaded.

## Where sequence will come from (`src/core/source.ts`)

- `SequenceSource`: `list()` and `fetch(name, start, end)`. Anything that can give the letters of a stretch.
- `twoBitSource(read)`: a UCSC .2bit file read a stretch at a time. The header and index are read once; a stretch then costs one read of a quarter as many bytes as it has letters (tested against a file made in the test, N stretches included). `httpBytes(url)` makes the reads HTTP Range requests.
- `Windows`: what the drawing is to ask, without waiting: the letters it has for a stretch, N where they have not arrived; missing blocks (16,384 letters) are fetched and the least lately used dropped (tested).
- `openSource(spec)` is where another format (bgzipped FASTA with an index, say) is added.

**Not wired to the drawing yet.** The drawing still reads `Sequence.bases`, a string, and a model's positions are not base pairs. The next step is for the levels that show letters to ask a `Windows` for the stretch in view, in true base pairs, when a reference has a `sequence`. Hosting the files is a deployment and waits for the owner's word.

## Formats (`src/app/files.ts`)

Sequences: FASTA, FASTQ, plain text; GenBank; GFF3 with ##FASTA (as before). Labelling: GFF3 and GenBank genes (the standard overlay), and now `OVERLAY_FORMATS`, a list of name, a test of a file's first lines, and a reader to features by sequence name. BED is the first entry. A new labelling format is one more entry.

## Overlays (`src/core/overlay.ts`)

An `Overlay` is a named set of features (name, start, end, strand) from some labelling scheme; `Sequence.overlays` holds any number. Each is drawn as a ring of its own outside the genes' outermost level, in the same way as genes (the same bars, names and beams), in a colour of its own. Features dropped on a reference's model are given in true base pairs and brought to the model's positions.

## Added 14 December 2026

The owner: "Arabidopsis, Protoctists". Three more entries: thale cress (Arabidopsis thaliana, TAIR10, with its mitochondrial and chloroplast genomes), and for the protists the malaria parasite (Plasmodium falciparum 3D7, with its apicoplast and mitochondrial genomes) and the social amoeba (Dictyostelium discoideum AX4, with its mitochondrial genome). All three have their lengths from memory, unchecked (`checked: false`), and no centromeres marked. Two new groups in the list: Plants and Protoctists (the owner: "Use protoctists as the category"). Then 'Lactic acid bacteria', 'Sulfur-oxidizers' and 'Intracellular bacteria': three more sets of well-known genomes (eight, six and eight), chromosomes only, lengths from memory, unchecked.

## The list as a tree on a hand (14 December 2026)

The owner: "All of these could be shown as a tree, rather than a drop-down. Use the 5 kingdom model using the hand, as Margulis described."

`src/app/KingdomTree.tsx` replaces the drop-down. The references are leaves at the tips of five digits of a plainly drawn hand, with a line from the wrist out along each digit: the thumb is the kingdom Bacteria (Prokaryotae, the Archaea among them, as in Margulis and Schwartz's account of the hand); the four fingers are the kingdoms of nucleated cells, set here as index Protoctista, middle Plantae, ring Fungi, little finger Animalia. Their text puts Fungi and Plantae on the ring and middle fingers together; which of the outer fingers is Protoctista and which Animalia, and which of the two middle ones is which, is this app's reading and is one line each to change (`DIGITS`). Viruses are in none of the five kingdoms and stand beside the hand. The drawing is the app's own diagram of the idea, not a copy of the book's picture. The groups in `references.ts` are unchanged; the tree maps them to kingdoms.

## The hand as a button, the kingdoms as the owner set them, and illustrative branches (15 December 2026)

The owner: "Make the hand an icon in the top right-hand corner, that expands to the full map when clicked. The thumb and base of the hand is Prokaryotes, including Bacteria and Archaea, the center palm and index of the hand is Protoctista, middle finger is Fungi, ring is Plantae, pinky is Animalia. Make a provisional 'tree' linking all the current genomes with 'branches' - illustrative only, not fact-based."

- A hand button stands with Home, Open and More at the top right and opens the map (`HandIcon`; ☰ More's button opens it too).
- The kingdoms are placed as the owner gives them, which settles the reading left open above: thumb and base Prokaryotae (a limb to the thumb for Bacteria, a short one at the base for Archaea), the middle of the palm and the index finger Protoctista, middle finger Fungi, ring finger Plantae, little finger Animalia.
- Every reference is a leaf on a twig. One root at the wrist; the prokaryotes' limb and the Protoctista's leave it; Fungi, Plantae and Animalia fork from the Protoctista's limb in the palm. **The branches are illustrative only**: they file each genome under its kingdom; their shapes, lengths and order of forking are not from any measurement, and the line above the picture says so. Viruses hang off the hand on a dashed line.

## Pictures for names on the map (15 December 2026)

The owner: "Use icons instead of written labels, with writing appearing when hovering. Eventually, all remote genomes will be displayed on this tree."

- Each leaf is a round button with a small picture of its organism (`src/app/GenomeIcons.tsx`, drawn for this app in the hand of the other icons). Its name, with its kingdom under it, is written while it is pointed at or has the keyboard's focus; a screen reader is given the name and assembly at all times. A kingdom's name is written while its branch is pointed at.
- **For the genomes to come.** A reference with no picture of its own takes its group's, so a new catalogue entry appears on the map without further work. What is not yet done for many genomes: the leaves of a kingdom hang in a column, 30 units apart, which holds about ten on a digit; hundreds will need the leaves to fan out along the limbs, to gather under sub-branches (a genus, a set), and the map to be zoomed and moved about. Nothing is shown by pointing on a touch screen: there a first tap should write the name and a second open it.

## Emgees as a web behind the hand; names without kingdoms (15 December 2026)

The owner: "Don't repeat the kingdom's name in the text label. Bacteriophages and Viruses are classified as Mobile Genetic Elements, or emgees, and they form a background or web behind the hand, since they are the glue of horizontal transmission."

- A leaf's writing is its name alone. A kingdom's name is still written while its branch is pointed at.
- The group Viruses is renamed `Emgees` (mobile genetic elements). They are not a branch of the hand: a web is drawn behind the whole hand (fourteen spokes from the middle of the palm and five sagging rings), and each emgee's leaf sits at one of its knots (`WEB_LEAVES`, six places so far, then round again). Pointing at a thread writes "Mobile genetic elements (emgees)". The web, like the branches, is illustrative: no thread stands for a known transfer.

## Viruses beside their hosts; no web (15 December 2026, later)

The owner: "the web is too spider-like, just delete, Also don't use the term emgees, just have bacteriophages and eventually other viruses hovering in the background in vicinity to the cells they use to replicate."

The web above is withdrawn, and the word with it: the group is `Viruses` again. A virus's entry names the group whose cells it replicates in (`hosts`; the bacteriophages': Bacteria), and its leaf floats on no branch beside the tip of that group's limb (`BESIDE`: five places from the tip, then round again), a little smaller and fainter than the others, with a dashed rim, drifting a few pixels (still when pointed at, and with reduced motion). Its writing is its name alone.

## Archaea through the thumb; a hand that looks like one (15 December 2026, later)

The owner: "Archaea should run through the thumb as well. Make the hand slightly more realistic in shape, not just floating bubbles."

- The Archaea's limb now runs from the wrist up through the thumb beside the Bacteria's and parts from it near the tip; its leaves hang above the thumb, the Bacteria's to its left.
- The hand is one shape at one strength: a palm narrowing to the wrist, the ball of the thumb, and five digits of different widths, each a little wider toward its knuckle, with creases at the joints and two across the palm. Still the app's own plain drawing.

## The hand as the widest view (15 December 2026, later)

The owner: "Right now, a genome is displayed at a time, selected from the list or the hand. But I want to actually make each genome appear at the tip of a branch of a phylogenetic tree in the shape of a hand - it is the current instance of the genome that has travellled through time (along the branch of the phylogenetic tree) to be in its present state. At this point the phylogenetic tree is purely figurative, not indicative of actual relationships although that is likely to change as the tree in the hand gets filled in. when the hand icon is clicked, it zooms out from whatever genome is currently in the main viewer to the hand view."

- The hand is no longer a dialog over the viewer. It is a view of its own that fills the window: the level above a whole genome.
- **Out.** The hand button flies out: the viewer shrinks into the leaf of the genome it holds while the hand grows out of that same point (0.7 s; at once with reduced motion). That leaf is lit. PhiX174, the opening sequence, is among the bacteriophages, so the opening view flies out of their leaf; a file of your own is on no leaf yet, and flies out of the middle of the hand.
- **In.** Clicking a leaf flies into it: the hand grows away about that leaf as its genome opens in the viewer. The hand button again, or Escape, flies back into the genome you left.
- The words on the hand say that a genome at a branch's tip is the present state of one that has travelled through time along it, and that for now the tree is figurative.
- How it is done: the hand and the canvas are scaled about one point in the window (`--fly-x`, `--fly-y`, measured from the leaf) by CSS transitions. The canvas's own picture is not drawn differently: a frame is still a function of the camera, the sequence, the theme and the window.
- Not yet: a set (the Enterobacterales, say) is one leaf, not one leaf for each of its genomes; opened files have no leaf; the tree is not laid out from data.

## Two views; always a circle; chromatids in pairs (15 December 2026, later still)

The owner: "Remove the nucleosome/histone complexes from the view, just chromosome view and circular view. Always make the molecule circular in view, even when it is not circular in reality. The chimpanzee chromosomes have no pairs, is this on purpose?"

- The beads-on-a-string diagram and the bare two-strand line at the deepest zoom of a model are removed (`drawBeads`, `drawBare`, `packing`). A model without sequence is a plain band on its circle at every zoom.
- `asCircle` (core/sequence.ts): a sequence with two ends is closed for viewing and keeps `linear: true`. The join is marked on the rim and on the straightened stretch, its tick reads "end · 1", and the words say "linear, shown as a circle". The "A circle" tick box is removed.
- The chimpanzee's chromosomes were single rods because the catalogue holds no centromere places for it, and only a chromosome with a centromere place was drawn as two chromatids. That was a gap, not a statement. Now `paired` marks a reference whose parts are chromosomes of a nucleus: each is drawn as two sister chromatids, with the pinch drawn only where the centromere's place is held (human, mouse). The caption says where centromeres are not marked.

## Models at true length, of N (16 December 2026)

The owner: "sub in actual Ns into all the mock genomes currently in place, so I can still zoom in. A grey molecule/bar/letter/region. The app needs to handle N's in imported genomes."

- `Sequence.bases` is `Bases` (a length, `charAt`, `charCodeAt`): a string is one, and so is `Unknown(length)`, which holds no letters and reads N everywhere. A reference's model is `Unknown` at the genome's true length. `scale` (one position for 10, 100 or 1,000 bp) is gone, and with it the rule that a model stops at its band: every level of detail is drawn, in N's grey.
- Composition of an `Unknown` is not counted or stored (`buildComposition`, `prefixAt`): all N.
- An N pair as atoms is the existing stand-in: the atoms of an A·T pair in grey, without hydrogen bonds. Because that shape is not in the data, a line on screen says so whenever an N is in view as atoms.
- This is the place the sequence source (above) plugs into: a `Bases` that answers from fetched windows and N elsewhere.

## Withdrawn from the app: the catalogue, the hand and the chromosome drawings (17 December 2026)

The owner: "I want to re-draw the hand from scratch, so remove the current illustration from the current app version, remove all the model organisms too, keep them as models in the Sand. We will hand a simpler app over to the Genomology builder, with the phiX placeholder, and the ability to drag in and visualize other genomes, with the "web of life" roadmap of the future included but not built yet." And, the same day: "Remove model organisms for now and chromosome drawings."

- **Gone from the app:** the catalogue (`src/app/references.ts`), the hand (`KingdomTree.tsx`, `GenomeIcons.tsx`, `HandIcon`, the hand button and its styles), "Reference genomes…" and "All of …" in ☰ More, the chromosomes side by side (`drawKaryotype`, `drawChromosome`), the small chromosome with "you are here" (`drawWhere`), and the fields that served them: `karyotype`, `chromosome`, `reference` and `paired` on a sequence, `centromere` and `bp` on a part. Every section above that describes these is history.
- **Kept in the Grove's Sand as models**, not in this repository: the files of the hand, the catalogue of seventeen model organisms and the chromosome drawings as they were at commit `c29aaea` (`~/grove-well-sand/sand/genomology/2026-12-16-genome-basemap-r20/models/`), beside the hand of clusters drafted there. In this repository they are in the history at `c29aaea`.
- **To be drawn again.** Where the hand and a place for every public genome are going is "The web of life" in `docs/ROADMAP.md`. None of it is built.
- **What stands:** "Where sequence will come from" (`core/source.ts`), "Formats" and "Overlays" above, unchanged; every molecule shown as a circle (`asCircle`, `linear`); `Bases` and `Unknown` (tested core: nothing in the app makes an `Unknown` sequence now, and it is kept for the collections to come); and the drawing of N in grey at every level, with its line on screen at the Atoms level, which files of the user's own need. A file of several contigs is not a set of chromosomes: its map along the top and its wheel are as they were.
- **The human genome** (T2T-CHM13 as the reference, others as differences from it) stays a plan (`docs/ROADMAP.md`).
