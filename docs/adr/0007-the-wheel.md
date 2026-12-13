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
