# Changelog

Versions carry a leading zero until the public launch, which will be 1.0. Changes collect on the `dev` branch; a version ships to genomology.org when it is merged to `main` and tagged.

## Unreleased (0.2.0, on `dev`)

- **Open your own sequence:** drop a FASTA or FASTQ file anywhere on the window, or press the open button (O). A bacterial genome of 10 MB opens in a fraction of a second; .gz files open too. The file is read in your browser and sent nowhere.
- **The whole sequence as a wheel:** zoom right out and the molecule curls into a wheel standing in the window, the position in the title at its top. Drag it round, or flick it and it spins on and slows to a stop. The rim is always closed. Genes ride inside it.
- **Tilt the wheel:** Option + scroll or drag on the standing wheel turns it in space, sideways about its upright axis and up and down about its level one, as far as edge-on and right round. Tilted, it is a hoop with a face, a back and a tread, and it still spins under a drag or a flick.
- **Zooming never turns the wheel:** a tilted wheel keeps its tilt at every zoom (it used to swing back to face-on, and round again, as it came whole into the window).
- **What the controls do, said on screen:** the bottom left of the window lists what scrolling and dragging do in the view you are in. On the wheel: scroll zooms, Shift + scroll changes its thickness, Option + scroll or drag tilts it, and a drag or flick spins it without moving your view. ☰ More has the same as buttons.
- **Genes outside the wheel** when you see the whole of it, inside when you are zoomed in under the rim.
- **One direction of view at every zoom:** turn the view with Option + scroll or drag at any level, and zooming in or out keeps it. A tilted wheel zooms in to a molecule seen from the same side; it is no longer brought back level on the way.
- **A, D, R and F fly; they no longer turn the view:** left, right, up and down at the present zoom, with W and S nearer and farther. Along the straight molecule, left and right travel along it. Home brings you back. (Option turns the view, as before.)
- **Reference genomes** (☰ More › Sequence › Reference genomes…): human (T2T-CHM13), chimpanzee, mouse, zebrafish, fruit fly, nematode and baker's yeast, with chromosome lengths from the UCSC Genome Browser; thale cress (Arabidopsis), two protoctists (the malaria parasite Plasmodium falciparum and the social amoeba Dictyostelium), and sets of well-known genomes for Enterobacterales, Streptococcus, lactic acid bacteria, sulfur-oxidizing bacteria, intracellular bacteria, Archaea and bacteriophages, all of whose lengths are from memory and say so. Each opens as a model of sizes with no sequence (every base N): zoomed right out its chromosomes stand side by side (condensed shapes where centromeres are known, rods or rings otherwise); click one and it opens as one circle, with its shape in the middle and a mark where you are.
- **The small chromosome with "you are here"** is in the lower right of the window, smaller, at every zoom (it stood in the middle of the circle).
- **A mitochondrial chromosome on its own is a round circle**: it is modelled at 10 bp a position there (it had 17 positions, and so 17 corners).
- **Every piece of the map at the top is marked**: names at the size that fits, without what they all begin with ("chr"); a long name cut short; a piece too narrow has its name under it.
- **Two views of a reference, no more**: its chromosomes side by side, and one of them as a circle. The diagram of DNA wound round histones at the deepest zoom is gone; a model without sequence is its plain circle at every zoom.
- **Every molecule is shown as a circle.** One that is linear in reality is closed for viewing: the join is marked ("end · 1") and the line under the title says "linear, shown as a circle". The "A circle" tick box is gone.
- **Every chromosome of a cell with a nucleus is drawn as two sister chromatids**, pinched together only where the centromere's place is in the model (human, mouse).
- **The hand is the widest view of all.** The hand button flies out of the genome in the viewer to the hand, where every genome sits at the tip of its branch (the one you came from is lit); clicking a genome flies into it; the hand button again, or Escape, flies back into the one you left.
- **The references as a tree on a hand**, opened from a hand button at the top right (and from ☰ More): the five kingdoms of Margulis and Schwartz, drawn as one hand with its palm, the ball of the thumb and its creases, with the thumb and the base of the hand the prokaryotes (Bacteria and Archaea, both running up through the thumb), the palm and index finger Protoctista, the middle finger Fungi, the ring finger Plantae, the little finger Animalia; viruses (the bacteriophages so far) on no branch, floating beside the cells they replicate in. Every genome is a small picture; its name is written when you point at it (or reach it with the keyboard), and a kingdom's name when you point at its branch. The branches are illustrative only and say so.
- **A place for sequence fetched as needed:** a reader for .2bit files that reads only the stretch asked for, and a store of the stretches in view (`core/source.ts`). Not yet used by the drawing; no sequence is in the build.
- **Other labelling as rings:** a BED file dropped on what is open is laid on as a ring of its own outside the genes. More labelling formats are one entry each.
- **Atoms and base pairs fade into each other** again (between 8 and 12 px a base pair), and now turn together: through the fade the ladder is drawn through the atoms' own positions.
- **A rounder Base pairs level:** the backbones are smooth shaded cords and each base is a rounded bar in its colour, with a small gap between the two of a pair; nearer pieces are a little thicker.
- **Genes come in after the Base pairs level** (zooming out): none over the atoms or the base pairs.
- **A thinner wheel:** the rim opens about half as thick as it did, and Shift + scroll stops when the rim is 0.3 of the wheel's radius across, well short of filling the circle.
- **No beam under the genes at the Atoms level**, where it lay over the letters.
- **Letters and genes at every zoom:** the genes now float above and below the molecule at the Base pairs and Atoms levels too; and when the molecule is taller than the window, the rows of letters and the genes stay in the window, near its top and bottom.
- **A, C, G and T are each one colour everywhere.** At the Atoms level a whole nucleotide (base, sugar and phosphate) is in its letter's colour, so each half of a base pair matches the letter beside it.
- **Where the genes float is a choice** in ☰ More › Look: forward genes off the top (outer) rim and reverse genes off the bottom (inner) one, which is how it opens, or all off the top rim.
- **Review controls:** the list of what the controls do is no longer on the screen all the time. A Review controls button shows at the opening and fades after a few seconds; it, or ☰ More, opens the list.
- **A magnifier:** hold Z to enlarge the picture just as it is, about the pointer, up to 12 times; X to come back; Home, or the note by the scale, for 1:1. The view, the position and the level of detail do not change, and the scale bar follows.
- **Genes float off the molecule like holograms:** each is a see-through bar in its own colour with a bright edge, on a faint beam from the stretch that codes for it; outside the wheel (above the straight molecule) for genes read along the sequence as given, inside (below) for genes on the other strand. Genes that overlap float at different heights, so each is whole and named; the blended overlaps are gone. Turned, a gene stands off the edge of the rim nearer you, and the rim never hides a gene or its name: they are light, and show through it.
- **Gene names you can always read:** a name is written on its bar, following the rim's curve and lying in the bar's side as it is seen, shrunk to fit, in black or white, whichever reads better on the bar's colour. Where it could not be read there (the bar too short, too thin or too slanted as seen), it is written level beside the bar on a small plate, with a line to it. Set in Barlow Semi Condensed, which comes with the app.
- **The curve into a wheel comes in gradually**, over three octaves of zoom (from 5 px a base pair), where it took one.
- **Zooming the wheel:** scrolling with the pointer off the rim (inside the wheel, or outside it) zooms, as it does everywhere else; a two-finger swipe spins the wheel only with the pointer on the rim. Pinch, W and S, + and − zoom anywhere.
- **Fly with W A S D R F:** hold W to go nearer and S farther, A and D to go round to the left and right, R up and F down (Shift: faster). The molecule stays where it is; you move.
- **Genes are one row of slim bars along the edge of the wheel's face**, a small gap off it, on whichever face is turned toward you (the row changes sides as you pass the wheel's edge; it is never shown twice), each named on the side you can see. **Where genes overlap, the stretch they share is the mix of their colours**, named for both ("D + E"), in place of rows side by side.
- **Spin the wheel the way you point:** a two-finger swipe, or an arrow key, turns the wheel in that direction along the rim, and your view of it does not change. Pinch (or + and −, or a mouse's wheel) zooms the wheel.
- **The map of a file's sequences keeps to the top edge of the window,** at every zoom, clear of the molecule.
- **A circle by default:** a sequence you open is taken as a circle unless its file says it is linear (☰ More › Sequence › A circle changes it). A file of several sequences goes round and round as one wheel.
- **? How to is shorter** (one line a point) and has moved into ☰ More.
- **Genes from your own files:** drop a GenBank file (.gbk), or a GFF with its sequence inside, and the genes are drawn; drop a GFF alone and its genes are laid on the sequence that is open (a FASTA and its GFF can be dropped together). ☰ More › Go to finds a gene by name or product.
- **Several sequences in one file lie end to end:** contigs, or a chromosome and its plasmids, follow one another along the molecule in the file's order, each numbered from its own 1, with a line between them. The file opens on the whole of it; zoomed out, a bar above shows every one side by side. Click one, or press Page Up and Page Down, to fly to it.
- **Atoms as shaded balls with space between them:** small balls on a skeleton of bonds, so the molecule can be seen through. ☰ More › Look › Atom size grows them, up to their full size (the van der Waals radius), where they merge into each nucleotide's solid shape.
- **Option (Alt) turns the molecule:** Option + scroll or drag up and down turns it about its own axis (also the right button, Option + ↑ ↓). A plain drag now only travels; ↑ ↓ zoom.
- **See it end-on:** in the atom view, Option + scroll or drag from side to side (or Option + ← →, or ☰ More › Turn) swings the molecule round and round, with no stop: a quarter turn and you look along it, half a turn and you see it from behind. The letters stay with their base pairs as it swings; near end-on only the middle pair's are left. From its 3′ end, base pairs appear one at a time as it moves; from its 5′ end, they disappear one at a time.
- **Atoms and base pairs no longer overlap when zooming:** one view gives way to the other at once (at 10 px a base pair), so a turned atom view is never seen lying across an unturned ladder. The other levels still fade into each other.
- **Opens in the full window.** The round window is in ☰ More › Look.
- **Shading round the atoms:** behind the balls, the space each nucleotide takes up is marked out in flat-sided shapes with a dark edge (its base as a plate, its sugar and phosphate beside it), lighter for one base pair and darker for the next, so the molecule's shape and the line between base pairs show. ☰ More › Look turns it off.
- **Condensed controls, as in sp4cetime:** a small title pill (name, position), a row of round buttons (Home, open, ☰ More), a dock at the bottom (toward 5′, hold, toward 3′; press again for the next pace, up to 500,000 bp/s) and the scale at the bottom right, which is a button to the next scale out; a line under it says when the picture is stretched. Everything else is in ☰ More.
- **You choose what is listed under the title:** ☰ More › Listed under the title (sequence, file, base pair, gene, showing, whole, pace, turn).
- **About this beta** in ? How to (privacy, where to write, where the code is); the Beta mark opens it. The version is at the foot.
- A link preview image for genomology.org.
- New keys: 0 Home, T true shape, J K L pace, M More, O open, ? How to.
- Fixed: in the atom view the balls' sizes followed their place in a list instead of the zoom.
- The site's address is now genomology.org (genomology.com and genomology.ai will redirect to it).
- The road to the public beta is in docs/ROADMAP.md: 0.2.0 ends with genomology.org live.

## 0.1.0 — 2026-11-03

The first version: sp4cetime's instrument, turned from the solar system's path to a DNA molecule.

- **A double helix across the window**, built atom by atom from the B-DNA fiber model (Arnott & Hukins 1972): 3.38 Å a base pair, 10 base pairs a turn, right-handed, both strands, every heavy atom. The upper strand is the sequence as given, read 5′→3′ left to right.
- **PhiX174** to start with: the 5,386-base phage genome Illumina adds to every sequencing run, as Illumina's reference, with its eleven overlapping genes (A, A*, B, C, D, E, F, G, H, J, K).
- **Moves on its own**: ◀ 5′ or 3′ ▶ at 0.5 to 5,000 base pairs a second, or held still (Space). A circular sequence goes round and round; a linear one stops at its end.
- **Zoom from atoms to genes**: Atoms (coloured by nucleotide, with the hydrogen bonds) → Base pairs (two backbones and coloured rungs; the grooves show) → Sequence (a band of colour blocks for each strand) → Genes (labelled arrows on lanes). Each level fades into the next.
- **Atoms keep their shape when you zoom**: a wireframe skeleton of the bonds with round balls on the atoms. Width and height zoom stretch the skeleton, never the balls, so a stretched molecule opens up to show the wireframe.
- **Width and height zoom separately**: scroll or pinch for width, Shift + scroll or a vertical pinch for height; True shape puts back the real proportions, and the title box says when the picture is stretched.
- **Turn it about its own axis**: drag up or down, ↑ ↓, or ⟲ ⟳ 30°.
- **Go to** a position or a gene; ⏮ Start; a ruler with the origin marked; the sequence written above and its complement below at close range, with 5′ and 3′ at the ends.
- **sp4cetime's boxes, corners and looks**: Dark, Bright and Colour; round or full window; H or the eye hides the boxes and then the labels; on phones, ☰ More.
