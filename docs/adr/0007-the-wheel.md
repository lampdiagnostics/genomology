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
