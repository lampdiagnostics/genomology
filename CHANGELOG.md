# Changelog

Versions carry a leading zero until the public launch, which will be 1.0. Changes collect on the `dev` branch; a version ships to genomology.org when it is merged to `main` and tagged.

## Unreleased

(Nothing yet.)

## 0.3.0 — 2026-12-29 (local; not yet on genomology.org)

*The second version for the web: everything in 0.2.1 below, which was never on genomology.org, and the lines here. On the owner's Mac (branch `local-0.3.0`) for a last look in the browser; not pushed, not tagged. genomology.org still serves 0.2.0.*

- **Writing keeps its size when you fly nearer or farther:** with Z and X the molecule is seen larger or smaller, and the letters, the amino acids, the numbers and the genes' names stay the same size on the screen; the genes' bars keep their thickness. (Backing away, writing is let grow no more than half as large again against the picture, or it would run into itself.)
- **A gene's name crosses its bar as the gene goes by:** it is at the end that comes into view first as soon as that end appears, moves across the bar as the bar crosses the view, and is at the other end as that leaves. A long gene's name used to wait for its middle. (On the wheel standing whole, where every gene is all in view, a name is in the middle of its bar.)
- **The whole ring is always to be seen:** tipped, the far side of the ring had a gap, with the genes' dark panels showing where it should have been, and a gene near you could stand in front of the ring. The ring is now drawn all the way round at every zoom, and over the genes: nothing is in front of it.
- **A sideways swipe stays in the app:** swiping sideways no longer lets the browser go back a page or over to the next tab, wherever the pointer is (it could when the pointer was over the title, the dock or a menu, and at the page's edge).
- **Option + the arrows turn smoothly:** held, they turn the view steadily (about 60° a second; F: three times as fast), picking up and gliding to a stop as flying does. They used to go in steps of 15°, which stuttered with the key held.
- **The controls, set again** (they are the same at every zoom):
  - **Scroll travels:** a plain scroll moves you along the sequence, and spins the wheel wherever the pointer is; up and right are forward (toward 3′), down and left are back. It no longer zooms. **The arrows, held, do the same:** ↑ and → forward, ↓ and ← back (← → used to step the pace; J, L and ◀◀ ▶▶ do that).
  - **Shift + scroll zooms** (so do Shift + ↑ ↓, held, a pinch, + and −): out to the genes and the wheel, and back in.
  - **No closer than the opening view,** and nothing stretches the molecule any more: Shift + scroll and [ ] no longer change its height, and a pinch only zooms. The molecule as it opens is never drawn out of shape.
  - **Click and drag moves the molecule** about the window, the straight molecule as well as the wheel; a drag no longer travels along it. **W A S D** do the same by the keyboard: you move up, left, down and right, and the picture goes the other way.
  - **Z and X: nearer and farther.** The picture is seen larger or smaller just as it is (to eight times; down to a half, or from the wheel to an eighth); its shape, its scale and its level of detail do not change. (They were the magnifier; W and S did this for a few hours.)
  - **F, held, is faster** (three times), as in CirqueOS. It was Shift. R and F no longer fly up and down: W and S do.
- **Never out of the window:** the molecule cannot be moved right off the screen, by a drag or by W A S D. At the letters it can go up or down until it has left from between its two rows of letters, which stay in the window and end one beside the other at that edge; a wheel always keeps a part of itself in the window.
- **Zooming out, you face the rim, and your place stays in the middle:** the zoom is about the middle of the window at every level (it was about the pointer while the molecule was straight, so the place you began at could end anywhere round the wheel). As the molecule bends, the view tips until you are looking at its rim from nearly its own plane: the place that was in the middle stays there, nearest you, and the rest curves away into the distance on both sides. When the whole wheel can stand in the window it turns to face you, with your place at its right-hand side, and zooming out farther makes it smaller. (The place used to rise to the wheel's top as the wheel closed.)
- **Upright** (☰ More › Look, off until ticked): the molecule from the top of the window to the bottom, its start at the top, with the letters, the amino acids and the numbers still level. A gene's name runs along its bar.
- **Only the sequence's letters at the opening:** the amino acids' rows are not there in the opening view and come in as soon as you begin to zoom out.
- **Take hold of the wheel and move it:** click and drag anywhere and the whole wheel moves about the window, so any part of it can be brought to the middle; a drag no longer spins it. Scrolling spins it, and the arrows. Home puts it back. (On a touch screen a finger on the rim still spins it and a flick spins it on; a finger off the rim moves it.)
- **The genes settle slowly, with no sudden shift:** zooming out, when the amino acids' rows had gone the genes and the ruler's numbers dropped at once into the rows' place (between 3.4 and 3 px a base pair). Now they come in to the molecule evenly over about two octaves of zoom (3.4 down to 0.9). Hiding the writing (H) no longer moves them either.
- **Steadier names on the genes:** a gene's name and its size go by the gene's whole length and no longer by how much of it is in the window, so travelling or spinning changes neither; the size changes evenly with the zoom (it used to step by half a pixel); the name slides to stay in view and does not jump; a gene has one name, not one on each piece of it in view. On the wheel seen face-on, where a name has to turn over to stay the right way up (its bar passing upright, at the wheel's two sides) it fades out and comes back, and is not seen to flip. On a wheel turned in space a name is never faded, and is at full strength on the side of its bar nearest you; as another side comes level, the name comes up on that one too, so it passes across without a jump.
- **Genes always project the same way:** forward genes off the outer (top) side, reverse genes off the inner (bottom) one. The choice in ☰ More › Look is gone.
- **The amino acids are always there:** the six rows of amino acids show at the letters without being asked for, and the tick box in ☰ More › Look is gone. (A path made in 0.2.1 with the rows off now plays with them on.)
- **A shorter quiet opening:** three seconds of the helix alone before the words and the controls fade in (it was five). A key or a press still brings them at once.
- **No jump as the words arrive:** the molecule used to shift as the title and the dock came on screen; now it glides to its place over the same 1.2 seconds as they fade in. The same when the lines listed under the title change. (With reduced motion it is in place at once.)
- **? How to is true again in three places:** "Stretched?" no longer points to a line under the scale (it was taken out in 0.2.1) and says where the shape is given: ☰ More › Listed under the title › Showing. "Privacy" says that paths you make are kept in your own browser and sent nowhere, and that nothing else is stored (it said "nothing stored"). "First public version" is now "A public beta".

## 0.2.1 — 2026-12-18 (local only)

*On the owner's Mac only (branch `local-0.2.1`): two drafts from the Sand built in, then the owner's notes from trying it. Not pushed, not tagged, not on genomology.org, which still serves 0.2.0.*

- **Amino acids in six frames** (☰ More › Look, off until ticked): each codon written as the amino acid it would make by the standard genetic code, three rows above the sequence for the strand as given and three below for the other, one letter to a codon in its own colour. A stop is `*`; a codon with an N is X. A circle is read on through its join.
- **The genes arrive before the rows go** (with the box ticked): zooming out, the genes fade in among the atoms (11 to 8.5 px a base pair), genes and rows are together down to 4, and the rows fade by 3. While both are there the row a gene is read in is banded in the gene's colour and its beam rises from that row; then a line in the gene's colour marks the strand it is on.
- **The view centres itself and fits every window:** the straight molecule, with all that is drawn with it, sits in the middle of the free space between the title and the dock, and leaves the window by its sides only. Where it would not fit it is made shorter, then the picture smaller; the whole wheel with its genes is made to stand clear of every edge. Listing more lines under the title moves the picture down.
- **Zooming is a quarter slower** by scroll, pinch, and W and S.
- **The circle, head-on:** below the Atoms level, turned any way, only what has gone past you is not drawn. A wheel all in front of you is whole from every side; swung round, the near side comes toward you large and ends where it passes, and the far side runs to a point in the distance (straight) or sweeps out of the window (curved).
- **Genes are slimmer, solid boxes:** 13 px thick, in the gene's colour toned toward the background; turned, a box hides what is behind it. Seen from the wheel's edge the boxes float beside the wheel, not over it. A name is on its box, on the side nearest you.
- **Flying on the wheel:** W forward toward the middle of the window, S back; A D left and right, R F up and down.
- **The arrows, at every zoom:** ↑ and ↓, held, spin the wheel, or carry you along the straight molecule (↑ toward 3′; Shift: faster); ← and → set the pace, a step a press, as ◀◀ and ▶▶ do. The arrows no longer zoom (+ and −, W and S, scroll and pinch do) or step along the sequence.
- **Flying has a little weight:** whatever a held key does (W S, A D, R F, ↑ ↓, and Z X) picks up quickly and, when the key is let go, comes slowly to a stop over about a second and a half. With reduced motion it stops at once, as before.
- **No "stretched ×… across" line under the scale.** Whether the picture is in its true shape is still said under the title when ☰ More › Listed under the title › Showing is ticked.
- **Paths, as in sp4cetime** (▷ Paths, top right, or P): make a path of points, each one what was on screen when it was set (the place, the zooms, the turn, the pace, the look, and a caption if you give one); Enter adds the next point. **▷ Play** flies it from point to point (Enter plays on or holds, ‹ › step, Esc ends; take the controls and it holds where it is). **⏺ Record** plays it with the controls hidden and saves a video (MP4, 30 frames a second, at most 1920 × 1080) with the captions in it. Paths are small .genomology.json files, kept in this browser; download one, or drop one on the window.
- **One ladder of paces:** ▶▶ (L) slows a move toward 5′, pace by pace, down to a hold, and then speeds up toward 3′; ◀◀ (J) the same the other way. It stops at the fastest (it used to start again at the slowest), and the other button no longer turns back at the same pace.
- **Backing away past the whole wheel:** at the widest view, going farther back (S, scrolling out, pinch, −) draws the whole picture smaller, to an eighth; coming forward undoes that first. The scale bar reads true all the way.

- **The source is open:** github.com/lampdiagnostics/genomology is public (17 December 2026), and ? How to › About this beta links to it again (it said "coming soon" for the few hours the repository was private).

## 0.2.0 — 2026-12-17

The first public beta.

- **A quiet opening, as in sp4cetime:** for the first five seconds there are no words and no controls, just the helix drifting by; then they fade in together. A key or a press brings them at once. (With reduced motion they appear without the fade.)
- **A shorter ☰ More:** the Width, Height and Turn buttons are gone from it. Zooming, height and turning are done with scroll, pinch, drag and keys, and ? How to says how. ☰ More keeps the sequence and its file, Go to, Look, and what is listed under the title. The note on dropping files is in How to only, and How to now says how the pace is changed.
- **Open your own sequence:** drop a FASTA or FASTQ file anywhere on the window, or press the open button (O). A bacterial genome of 10 MB opens in a fraction of a second; .gz files open too. The file is read in your browser and sent nowhere.
- **The whole sequence as a wheel:** zoom right out and the molecule curls into a wheel standing in the window, the position in the title at its top. Drag it round, or flick it and it spins on and slows to a stop. The rim is always closed. Genes ride inside it.
- **Tilt the wheel:** Option + scroll or drag on the standing wheel turns it in space, sideways about its upright axis and up and down about its level one, as far as edge-on and right round. Tilted, it is a hoop with a face, a back and a tread, and it still spins under a drag or a flick.
- **Zooming never turns the wheel:** a tilted wheel keeps its tilt at every zoom (it used to swing back to face-on, and round again, as it came whole into the window).
- **What the controls do, said on screen:** the bottom left of the window lists what scrolling and dragging do in the view you are in. On the wheel: scroll zooms, Shift + scroll changes its thickness, Option + scroll or drag tilts it, and a drag or flick spins it without moving your view. ☰ More has the same as buttons.
- **Genes outside the wheel** when you see the whole of it, inside when you are zoomed in under the rim.
- **One direction of view at every zoom:** turn the view with Option + scroll or drag at any level, and zooming in or out keeps it. A tilted wheel zooms in to a molecule seen from the same side; it is no longer brought back level on the way.
- **A, D, R and F fly; they no longer turn the view:** left, right, up and down at the present zoom, with W and S nearer and farther. Along the straight molecule, left and right travel along it. Home brings you back. (Option turns the view, as before.)
- **N in files of your own:** an unknown base is drawn grey at every level (a grey region on the wheel, grey rungs in the helix, grey atoms, the letter N). Lower-case n and the other ambiguity letters (R, Y, ...) are shown as N, and the note on opening counts them. Where N is in view as atoms, a line says its grey shape is a stand-in.
- **Every piece of the map at the top is marked**: names at the size that fits, without what they all begin with ("chr"); a long name cut short; a piece too narrow has its name under it.
- **Every molecule is shown as a circle.** One that is linear in reality is closed for viewing: the join is marked ("end · 1") and the line under the title says "linear, shown as a circle". The "A circle" tick box is gone.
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
- **See it end-on:** in the atom view, Option + scroll or drag from side to side (or Option + ← →) swings the molecule round and round, with no stop: a quarter turn and you look along it, half a turn and you see it from behind. The letters stay with their base pairs as it swings; near end-on only the middle pair's are left. From its 3′ end, base pairs appear one at a time as it moves; from its 5′ end, they disappear one at a time.
- **Atoms and base pairs no longer overlap when zooming:** one view gives way to the other at once (at 10 px a base pair), so a turned atom view is never seen lying across an unturned ladder. The other levels still fade into each other.
- **Opens in the full window.** The round window is in ☰ More › Look.
- **Shading round the atoms:** behind the balls, the space each nucleotide takes up is marked out in flat-sided shapes with a dark edge (its base as a plate, its sugar and phosphate beside it), lighter for one base pair and darker for the next, so the molecule's shape and the line between base pairs show. ☰ More › Look turns it off.
- **Condensed controls, as in sp4cetime:** a small title pill (name, position), a row of round buttons (Home, open, ☰ More), a dock at the bottom (toward 5′, hold, toward 3′; press again for the next pace, up to 500,000 bp/s) and the scale at the bottom right, which is a button to the next scale out; a line under it says when the picture is stretched. Everything else is in ☰ More.
- **You choose what is listed under the title:** ☰ More › Listed under the title (sequence, file, base pair, gene, showing, whole, pace, turn).
- **About this beta** in ? How to (privacy, where to write, where the code will be: "Open source (coming soon)", while the repository is private); the Beta mark opens it. The version is at the foot.
- A link preview image for genomology.org.
- New keys: 0 Home, T true shape, J K L pace, M More, O open, ? How to.
- Fixed: in the atom view the balls' sizes followed their place in a list instead of the zoom.
- The site's address is now genomology.org (genomology.com and genomology.ai will redirect to it).
- The road to the public beta is in docs/ROADMAP.md: 0.2.0 ends with genomology.org live.
- **Where it is going, the "web of life"** (the Hand – Thicket – Jewels model: a place for every public genome, ways to break a genome up, functions by the First Cell's problems, names from the microbial soup), is in docs/ROADMAP.md. It is not built yet: the app shows PhiX174 and the files you open.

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
