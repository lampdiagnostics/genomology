# 0007 — The wheel

*12 December 2026. Status: accepted (owner's request of the same day).*

## Context

Zoomed out, the sequence was a straight band across the window. The owner: "Try making a round version of the entire chromosome as zoom out happens. Instead of zooming out to a straight line, zoom out to basically the shape of a water wheel or the spinning wheel on the Price is Right. Make it so that it spins like a wheel with a flick or swipe."

## Decision

- **One idea, no morph.** The molecule is drawn as the rim of the circle whose circumference is the whole sequence at the present width zoom (`src/core/wheel.ts`). Its radius is length × px-per-bp ÷ 2π: enormous when zoomed in, so the stretch in view is straight; the radius of a wheel that fits the window at the widest view. The base pair in the middle of the window is at the top of the wheel, where the title's position is read, like the pointer of a wheel of fortune. Travelling along the sequence turns the wheel.
- **Only the far levels bend.** Curvature is multiplied by `bend`, 0 above 1.2 px a base pair and 1 below 0.6, so the Atoms and Base pairs levels (and the swing end-on) are exactly straight, as before. For a genome the bend is over long before the curve can be seen; for a small sequence such as PhiX174 it eases in across the Sequence level.
- **The widest view is the wheel.** `minPx` and "Whole" are now the zoom at which the wheel (radius 0.36 of the window's shorter side) stands whole. A circular sequence no longer zooms out to three laps in a row.
- **Linear sequences** (and a file's sequences end to end) leave 3% of the rim open between the last base and the first.
- **Layers.** The ruler, ends and part breaks, colour blocks, genes and part names each have a rim version (`draw…Rim` in `render.ts`) that places things with `rimPoint(index, outward)`. Outward is the upper strand's side; genes are inside, toward the hub, their names along the rim and turned to read upright. The bar of parts moves into the hub as the wheel comes to stand. The straight versions are untouched and are used whenever the curvature is 0.
- **By hand.** A drag on the wheel turns it about its centre: the point taken hold of stays under the pointer (`DnaCanvas.tsx`). Let go while moving, it spins on: `spinAt(c0, v0, t)` gives its place as a function of the time since release, slowing exponentially (drag 0.8 a second), and it stops below 6 px a second or at the end of a linear sequence. A touch stops it. Reduced motion: no spin. Zoom on the wheel is about its top.
- Clicks on parts use the stretch of rim (`onRim`) in place of a box.

## Consequences

- The wheel is a diagram of order round a circle, not the shape of the molecule (a chromosome is supercoiled and folded). How to says so (rule 4).
- A linear sequence, and a file of several, stop at their ends when spun; only a circular one goes round and round.
- At the Sequence level a small circular sequence is seen as an arc; composition blocks are quads along the rim, not exact annular sectors (they are under 4 px wide).
- Frame time with a 4.85 Mb genome and 4,489 genes standing as a wheel: about 19 ms on the test machine (two cores, no GPU).

## Amendment, 12 December 2026 (later): closed, circular by default, and tilted

The owner, on seeing it: "Looks beautiful. Make the molecule circular by default (no gap between start and end). Make it so the zoomed out circle can also be rotated around its vertical and horizontal axis, so it can literally look like Bob Barker and the Price is Right contestant standing on either side of the spinning genome wheel."

- **No gap.** The rim is the sequence's length exactly; a linear sequence's last base meets its first at a line. (`WHEEL_GAP` is gone.)
- **Circular by default.** A FASTA record is a circle unless its header says linear (`saysLinear`); a GenBank record follows its LOCUS line, and is a circle if that does not say. This reverses 0005's "linear unless the header says circular", at the owner's word: the molecules this is for are almost all circles. The tick box in ☰ More stays. A file of several sequences is one circular `Sequence`: travel, spin and Page Up / Page Down go round from the last part to the first (`partsIn` gives each part once per lap in view; `partIndexAt` wraps).
- **Tilt.** `Camera.tilt` (yaw about the upright axis through the hub, pitch about the level one; any angles) is applied by `tiltPoint` to every point of the rim, with a mild perspective (the eye five radii off). It is multiplied by `standing`, so only a wheel that is whole in the window tilts. Face-on (0, 0) nothing changes, to the pixel.
- **Thickness.** A flat ring vanishes edge-on. Tilted, the rim is a hoop as thick as it is wide: for each block, the face (as face-on), the same behind (darker), and an outer and inner tread, six quads painted from the farthest to the nearest. Genes on the far half are drawn before the hoop and those on the near half after it; their names are left off.
- **By hand.** Option + scroll or drag tilts (both ways at once; Option + arrows in steps of 15°); Level and Home put it face-on. A drag on a tilted wheel turns it along the rim where it was taken hold of (the screen direction of the nearest rim point per radian); a flick spins it as before. A tilted rim is not clicked on for its parts; the bar in the hub is.
- **Cost.** Tilted, the 4.85 Mb test genome draws in about 34 ms a frame on the test machine (about 3,000 quads sorted and filled), against 19 ms face-on.

## Amendment, 12 December 2026 (night): zoom does not turn it; the four controls; genes outside

The owner: "Right now, zooming out on the circle results in the circle flipping around once completely visible. Make it clear which controls 1) zoom in and out on the spiral, 2) alter the thickness of the circular representation of the zoomed out spiral, 3) alter the rotation of the circular representation around vertical and horizontal axes, 4) once view is in position to the viewer's satisfaction, spin the wheel without changing the viewer's position (similar to spinning the planet beneath one in sp4cetime). Place the gene information on the outside of the circle when viewer is outside the circle, and inside the circle when viewer is closer to inside of the circle."

- **The flip** was the tilt being multiplied by `standing`: a tilted wheel swung from face-on to its tilt as it came whole into the window, through every turn the tilt had been wound. Now the tilt is used as it is (taken the short way from face-on, so many turns equal none) wherever the rim is a circle, and eases out only with `bend`, as the rim straightens toward the Base pairs level. A wheel larger than the window is held by its top instead of its hub (`wheelFor` moves it so the base pair in the title stays put; tested), so zooming magnifies and never turns.
- **The four controls** are unchanged in what they do and are now named where they are used: scroll or pinch zooms; Shift + scroll (the height zoom) is the wheel's thickness; Option + scroll or drag tilts; a drag, a flick, the dock or a sideways slide spins, changing only the position under the pointer. A list at the bottom left of the window (`.hints` in `Pane.tsx`) says this for the view in hand, the wheel's or the straight molecule's; ☰ More shows "Thickness of the wheel", "Tilt the wheel" (buttons, Face-on) and "Spin the wheel" in place of Height and Turn while the wheel stands.
- **Genes** are drawn outside the rim in proportion to `standing` and inside in proportion to its complement, cross-fading. With them outside, the ruler's marks and numbers go inside and the part names and the pointer stand clear of the lanes. The wheel's radius came down to 0.30 of the window's shorter side to leave room.

## Amendment, 12 December 2026 (last of the day): one view at every zoom

The owner: "1) Tie the contig map to an edge, so it doesn't intersect with the zoomed in lines. 2) Make the gene boxes 3-dimensional, like the circle, so that they are visible when looking at the circular representation head on. 3) Allow zoom to stay in whatever direction the molecule is being viewed at, not forcing to horizontal orientation as you zoom in."

- **One pair of angles.** `Camera.tilt` is gone. The wheel is turned by the camera's `yaw` and `roll`, the same two angles that swing the molecule end-on and turn it about its own axis at the Atoms level: the stretch at the top of the wheel lies level, so a turn of the wheel about its upright axis is that stretch's yaw, and a turn about its level axis is that stretch's roll. Nothing is eased with zoom any more. Option + scroll, Option + drag and Option + arrows set the two angles at every level (both at once); Level, Face-on and Home clear them.
- **Everything below the Atoms level is placed on the rim**, curved or straight: `rimPlace(index, outward, behind)` gives screen x, y and depth, with `k = 0` the straight case (turned about the base pair in the middle of the window). The ruler, ends, blocks, genes, part names and pointer already were; the Base pairs ladder is now too (`drawLadderRim`: backbones and rungs in space, binned by depth), and the straight versions of the blocks, genes and ladder are deleted. The roll is no longer added to the ladder's angles; the placing applies it. Face-on and straight, a point lands where it did (tested).
- **Depth is measured from what is held:** the hub when the wheel stands, its top when it is larger than the window, the middle base pair when straight (`z0`), with one eye distance (five standing-wheel radii), so the thing in the middle of the window is always at its own size.
- **Gene boxes.** With the view turned, each gene is a run of boxes as deep as the rim; of each pair of opposite sides only the nearer is filled (the tread, then the face). Flat arrows with names when the view is not turned.
- **The map of parts** is drawn at the top edge of the window at every zoom, between the title and the buttons (under them in a narrow window; inside the top of the round one), and can be clicked at every zoom.
- **Cost.** The turned 4.85 Mb test genome with its 4,489 gene boxes draws in about 54 ms a frame on the test machine (two cores, no GPU); face-on is unchanged. If it drags on real hardware, the boxes of genes under 3 px could be marks again.
- **Known roughness.** The Atoms level keeps its own projection (its own eye distance, and the cut that shows pairs arriving end-on), so the picture shifts a little where the ladder gives way to the atoms. Gene names are not drawn while the view is turned. The straight view's faint backbone wave over the colour blocks is gone.

## Amendment, 12 December 2026 (the very last): slim gene bars, and spinning by direction

The owner: "The gene boxes are too thick - they shouldn't span the whole width of the circle, they should be appended to the side of the circle in 3D so they are visible no matter what direction they are seen from, with the labels positioned to be most clearly displayed. Once a view is selected, the arrow keys or 2 fingers swiping in the direction the viewer wants the circle to spin, should make the circle spin without altering its position relative to the viewer."

- **Gene bars.** A turned gene is a bar of square section (as deep as a lane is tall, 14 px) lying along the rim's face, not a box as deep as the rim. Its name is drawn on whichever of its two visible sides is taller on screen (the face or the tread), along the bar, the right way up, when it fits and the side is at least 9.5 px tall.
- **Spinning by direction.** `rimTangent(wheel, x, y)` gives how the rim moves across the screen per radian of spin at the rim point nearest a screen point, or (no point) at the rim point nearest the viewer; `turnFor` turns a push along it into an angle (both tested). On the wheel: a trackpad's two-finger swipe spins it along the rim under the pointer, the rim going with the content as scrolling does; an arrow key spins it so that the part nearest the viewer goes the arrow's way; a push across the rim does nothing (↑ ↓ then zoom as elsewhere). Only the position along the sequence changes: yaw, roll and zoom are untouched.
- **Zooming the wheel** is by pinch (which browsers report as Ctrl + wheel), + and −, the scale button, ☰ More, and a mouse's wheel, told from a trackpad by its 120-unit notches with no sideways part. The list at the bottom left says so.
- **A difference to know.** → on a face-on wheel moves its top to the right, which is toward lower positions; → on the straight molecule travels toward higher ones. The owner asked for the wheel to go the way the key points.

## Amendment, 12 December 2026 (later still): the genes beside the wheel, in one row; flying

The owner: "1) use W, A, S, D, R and F to fly around the circle, to zoom and adjust the viewer's position. 2) Place the gene cubes adjacent to the circle not around its outside, so it is parallel to but with a slight gap looking at the edge of the circle head-on, with overlapping genes shown as a blended colour at the overlap, instead of beside each other/in parallel."

- **One row.** `geneCover` (sequence.ts, tested) cuts the genes into the stretches each covered by the same genes. A stretch with one gene is that gene's colour; a stretch two or more share is the even mix of theirs and is named for all of them. `geneLanes` is gone.
- **Beside the wheel.** The row is a hoop of square section (18 px) at the rim's own radius, 7 px off the wheel's front face, and a second the same off its back face, so that from the edge the rim runs between two rows of genes and from either side one is in view. The row on the far side is left out while the wheel is seen within about 18° of square-on, where the rim hides it.
- **Seen flat** (not turned), the front row lies over the middle of the rim's face, the sequence's colours showing either side of it; a gene alone keeps its arrowhead where its reading ends.
- **Under the straight molecule** the row lies below it, as it did; between 1.2 and 0.6 px a base pair, as the rim curves, it slides from there to beside the rim (`bend`).
- **One order of painting.** Turned, the rim's pieces and the genes' go into one list, painted from the farthest to the nearest (`Piece`, `paintPieces`), in place of genes-behind, rim, genes-in-front.
- **Fast.** Stretches under 2 px long are run together into pieces about that long, in the mix of their colours, and the sines and cosines of the view are kept between points: a 4.85 Mb genome with 4,489 genes, turned, went from about 47 ms a frame to about 20 on the test machine.
- **Flying.** While W, S, A, D, R or F is held: W nearer and S farther (the width zoom, about ×3 a second), A and D round to the left and right (yaw, 1 radian a second), R up and F down (roll); Shift three times as fast. The position along the sequence does not change. They work at every zoom (at the atoms: nearer, round toward end-on, about the molecule's axis).

## Amendment, 12 December 2026 (last of the day): one row of genes, at the edge of the face

The owner, on the two rows midway across the faces: "The genes should be displayed at the edge of the circle's face, not midway between, and should flicker from which edge they appear from as the viewer changes position, never duplicated in any resting postion of the viewer."

- **One row, never two.** The row stands 7 px off whichever face of the wheel is turned toward the viewer (the sign of the wheel's axis toward the viewer). It changes faces at once, with no fade, as the viewer passes the wheel's edge.
- **At the edge of the face.** Its outer side is level with the rim's outer edge when the whole wheel is seen (`standing` ≥ 0.5); zoomed in under the rim, its inner side is level with the rim's inner edge. That change is at once too. Under the straight molecule it lies below it, as before.
- This replaces "a second the same off its back face" and "over the middle of the rim's face" in the amendment above.

## Amendment, 12 December 2026 (night): a gradual curve, and zooming the wheel

The owner: "The zoom out to circle shape is a bit too fast, make it more gradual. Also I lose the ability to zoom in again, only spinning the circle at that point. How do I zoom back in?"

- **Gradual.** `bend` now eases evenly over the logarithm of the zoom, from 0 at 5 px a base pair to 1 at 0.6 (three octaves; it was 1.2 to 0.6). For a sequence too short to reach 0.6 px a base pair, the circle is true at 1.25 times its widest view. So the ladder of base pairs is now drawn on a gently curved rim.
- **Placement about the held point.** That needed a correction: nearer things used to grow about the wheel's hub, which for a very large wheel is far off the screen, so anything with depth was thrown off the screen. Points are now placed with `seen()`: about the point of the wheel that is held still (`pivotX`, `pivotY`: the hub when it stands in the window, the top of the rim when it is larger), put at `ox`, `oy`. The standing wheel and the top of the rim are where they were (tests unchanged).
- **Zoom.** On the wheel, a two-finger swipe spins it only when the pointer is on the rim (within the rim's width and a little of its middle line, `rimTangent(...).away`). With the pointer in the hub or outside the wheel, scrolling zooms. Pinch, W and S, + and −, the scale button and a mouse's wheel zoom anywhere. The list at the bottom left says "Scroll off the rim, pinch, W S".

## Amendment, 12 December 2026 (late): gene names that can always be read

The owner: "Now focus on rendering of gene labels to make sure they are always legible whether projected on the gene box, or next to the gene box depending on the viewer's position. Choose a cool font that always fits and formats no matter where it is being displayed."

- **On the bar.** `drawBarLabel` writes a name letter by letter; each letter is given the bar's side where it stands (`surfaceAt`: a screen vector along the bar and one across it), so the writing follows the rim's curve and is foreshortened with the bar, on its face or its tread, whichever is seen taller. It always reads left to right and the right way up, also from behind. Black or white ink, whichever reads better on the bar's colour as shaded (`inkOn`).
- **Fit** (`fitOnBar`). The gene's name and product, else its name alone (for an overlap: all the names), set at 13 px and shrunk to fit the bar's length, to no less than 9.5 px. It must also be seen at least 8 px tall and not squeezed along to under half its width.
- **Beside the bar.** A name that fails that is written level, 12 px, on a plate of the background's colour, at the end of a line that leads away from the rim through the bar. The longest genes are placed first; each takes the first of four distances at which it runs into no other and stays in the window; at most 48; none is written twice in one view.
- **Typeface.** Barlow Semi Condensed 600 (SIL Open Font License; `src/app/fonts/`, licence beside it), Latin and Latin Extended, about 38 KB together, inside the stylesheet so that the one-file build stays one file. The canvas asks for it at start (`document.fonts.load`); until it arrives, and for letters it lacks, a narrow system face stands in. It is used for gene names only.

## Amendment, 12 December 2026 (later): genes as holograms

The owner: "I am not crazy about the way overlapping genes are being blended together right now, I would like to see the gene boxes appear as if they are being 'projected' off the surface of the genome circle, like holograms into the night sky, from the coding region (side of ring) it is coming from, and where the coding regions overlap the projections gently jostle for space but always remain visible with clear labelling always adjusted from the viewer's perspective."

- **Where.** A gene floats `GENE_LIFT` (46 px, clear of the ruler's numbers) off the molecule's surface, over the stretch that codes for it: off the outer side for a gene read along the sequence as given (the outer half of the rim is that strand), off the inner side for a gene on the complement (the inner half). Under the straight molecule that is above and below. Turned, the bar lies midway through the rim's thickness.
- **Light.** The bar is see-through (its colour at about a third strength) with bright edges and, seen flat with up to 80 genes in view, a soft glow. A beam at a tenth strength joins it to its stretch of the rim.
- **Overlaps.** `geneLanes` is back, now levelling each strand's genes among themselves: overlapping genes on one side sit on different levels, 22 px apart. `geneCover` and the blended pieces are gone. The levels are fixed for a sequence; they do not move with time (every frame is a function of the camera, the sequence, the theme and the window).
- **Names** as in the amendment above, in the theme's ink, since the bars are see-through.
- **Room.** `WHEEL_FILL` 0.27 (from 0.30), so that four levels (PhiX174's A, A*, B and K) fit in the window.
- The one row at the edge of the wheel's face, which changed faces with the viewer, is replaced by this.

## Amendment, 12 December 2026 (later again): from the nearer edge, and never hidden

The owner: "the gene should always be projected from the nearest edge of the circle, not off the middle of the circle, and should be projected from the side of the genome it is encoded on (reverse strand), but both genes and their labels should be visible from whatever angle the viewer is looking."

- **The nearer edge.** Turned, a gene's bar is level with whichever face of the wheel is toward the viewer (its front face, or its back one), not midway through the rim's thickness; it changes over at once as the viewer passes the wheel's edge.
- **By strand**, as built: off the outer side for genes read along the sequence as given, off the inner side for genes on the reverse strand.
- **Never hidden.** The genes' pieces are painted after all the rim's (among themselves still from the farthest to the nearest). A gene inside the wheel, or on its far side, shows through the rim as light would; so does its name.

## Amendment, 13 December 2026: a thinner rim, with a greatest thickness

The owner: "Make the default thickness of the circle thinner than right now, with Shift-scroll stopping at a maximum thickness well short of filling the whole circle."

- **Thinner.** The height that the Sequence, Genes and Whole buttons set is 0.026 of the window's height for the molecule's outer radius (it was 0.05): on the whole wheel the rim is about 0.17 of the radius across (it was about a third).
- **A greatest thickness.** On the wheel the rim is never drawn more than `RIM_MAX` (0.3) of the standing wheel's radius across (`Wheel.rimMax`, the half-width in px; no limit while straight, coming in with the curve as 1 / bend³). Shift + scroll and the Thickness buttons stop there (`ViewController.heightCap`, set from the frame) and come back from there at once. A molecule brought out from the atoms at its tall true shape is drawn at that thickness on the wheel too, and the note under the scale reports the stretch as drawn.
