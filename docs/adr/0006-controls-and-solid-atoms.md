# 0006 — sp4cetime's condensed controls, Option to turn, and solid atoms

*12 December 2026. Status: accepted (owner's request of the same day). Supersedes the "same corners" part of 0001 and the gesture table of 0003.*

## Context

sp4cetime 0.5.0 replaced its four corner boxes with a small title pill, a row of round buttons, a dock and a scale button (the Grove's locked draft `sand/sp4cetime/2026-11-25-controls-r18`), and made Option the one key that turns. The owner asked for the same here, for the lines under the title to be the user's choice, for the atom view to show "the actual shape of each interlocking molecule in 3 dimensions", and for Option + drag to turn.

## Decision

- **Controls** (`Pane.tsx`, `Icons.tsx`, `styles.css`): title pill (name, Beta, position, chosen lines; a Start button and its N key were removed at the owner's word as redundant with Home); round buttons (Home; ? How to; open; ☰ More; the four level buttons of the first build were removed at the owner's word); dock (toward 5′, hold or move, toward 3′, with a second press stepping the pace); scale (a button to the next scale out, then round to Atoms), with a line of text under it when the picture is stretched (rule 4); a True shape pill there was removed at the owner's word. ☰ More holds the sequence and its file, go to, width, height, turn, look and "Listed under the title". The eye is gone: H, or a tap on a touch screen.
- **Listed under the title**: any of sequence, file, base pair, gene, showing, whole, pace, turn. Default: sequence. Kept in memory only, so every visit still opens the same way and the privacy note stays true.
- **Turning**: Option (Alt) + drag, the right button, Option + arrows; two fingers moved together on a touch screen. A plain drag travels whichever way it goes. ↑ ↓ zoom the width (they turned in 0.1.0). One finger up or down zooms on a touch screen, as in sp4cetime.
- **Keys** as sp4cetime's where there is an equivalent: 0 and Home (Home), T (true shape, where it has True/Fitted), J K L, M, H, ?. O opens a file. No letter is bound with Command or Ctrl.
- **Atoms** (`render.ts`, `sprites.ts`): one setting, the atom size, as a share of the van der Waals radii (Bondi 1964), from 15% to 100%. A sprite with a highlight and a dark rim so balls read as bodies; the same back-to-front depth bins and fog. At full size the balls merge into each nucleotide's solid shape, and from 60% neighbouring nucleotides on a strand differ 7% in lightness. The first build opened at full size; the owner tried it the same day and asked for smaller, less crowded balls with the space between them visible, so the app opens at 30% and the slider replaces the two-look switch. Rule 3 holds: no atom is moved.
- **Shading** (added the same day at the owner's word): under the skeleton, each nucleotide is drawn as two filled convex outlines, base and sugar-phosphate (`outline()`: the hull of a six-sided ring of 1.5 Å about each projected atom; tested; circles at van der Waals size were tried first and read as lumpy), in one `Path2D` filled once so overlaps do not darken, with a slightly larger dark copy beneath as a rim; nucleotides are painted back to front by their mean depth and fogged like the balls; alternate base pairs differ in lightness. It is the solid shape of 100% atom size, kept faint behind the small balls. Not drawn at 95% size and above, where the balls are that shape.
- **End-on** (added the same day at the owner's word): the camera gains an optional `yaw`, any angle (it stopped at ±90° for an hour, until the owner asked for it to spin round and round), about the upright axis through the middle of the window, used by the atom renderer only and scaled by the Atoms level's weight, so the other levels never see it. Atoms are turned in Å before projection; when swung, distance shrinks them (the eye 260 Å from the middle pair) and fogs them over 110 Å. `pairVisibility` (tested) cuts away the pairs nearer than the middle one, over one pair's thickness, so that motion along the sequence shows pairs appearing (seen from the 3′ end) or disappearing (from the 5′ end). The letters are projected with their base pairs at every angle and fade, all but the middle pair's, when their spacing falls under 8 px. The ruler and end tags are drawn with the axis foreshortened by cos(yaw) and are dropped between about 45° and 135°; past a quarter turn they are drawn mirrored (a negative px-per-bp), since the molecule is then seen from behind. Every frame is still a pure function of the camera.
- Option + scroll: up and down is the roll, side to side the yaw, locked per gesture, and only at the Atoms level.

## Consequences

- There is no touch gesture for end-on yet (☰ More › Turn has buttons).
- At full atom size about seven times as many pixels are painted at the Atoms level; adaptive resolution (DnaCanvas) covers slow machines.
- A bug found on the way: ball radii in 0.1.0 were multiplied by the atom's index in its template instead of the zoom scale (a shadowed variable). Fixed.

## Amendment, 12 December 2026: the magnifier

The owner: "I need a way to just zoom in on the current view, without changing the view, like a straight on magnification of the view, not zooming in or out."

Hold **Z** and the picture grows about the pointer, to at most 12 times; **X** shrinks it back, never below 1:1. Home resets it, and so does the note "magnified ×N · back to 1:1" under the scale. It is `mag`, `magX`, `magY` on the view controller, applied as a transform of the canvas before `drawFrame`; the camera is untouched, so the level of detail, the direction of view and the position stay as they are, and pointer positions are carried back through the transform (`toPicture`) so that drags and clicks land where they look. The scale bar is drawn that many times longer. It is drawn as lines and shapes again at the larger size, not as enlarged pixels. Only the middle part of the picture that fits the window is seen; what was outside the window at 1:1 is not drawn.

## Amendment, 12 December 2026: Review controls, and a choice of where the genes float

The owner: "The projection off the top rim of the circle looks nice, but it should be an option in the dropdown, with the default, projecting off the top rim for forward sense and bottom rim for reverse sense genes. The controls should not be describe on screen, they should be on an opening 'Review controls' button that fades after a few seconds."

- **Review controls.** The list of what the controls do in the present view is closed when the page opens. A button, Review controls, stands at the bottom left for 6 seconds and then fades (at once, with reduced motion); pressing it opens the list and it becomes Hide controls. When the list is put away the button shows for another 6 seconds. ☰ More has the same switch at all times. Not on a phone, as before.
- **Genes.** `FrameInput.geneSides`: `'strand'` (the default: forward genes off the outer side of the rim, reverse genes off the inner side, each strand's genes levelled among themselves) or `'outside'` (all off the outer side, levelled together: `geneLanes(seq, false)`). Chosen in ☰ More › Look, where a sequence has genes. "Top rim" is read as the rim's outer side and "bottom rim" as its inner side.

## Amendment, 13 December 2026: flying without turning, references at every zoom, one colour a base pair

The owner: "A and D are currently rotate vertical, R and F are rotate horizontal. They should be flying controls, so the viewer can fly around at their current zoom, then change zoom and fly around that zoom for awhile, with clarity of labels always shown. Right now, when the zoom in on the atom level is too high, the letters disappear and there is no more reference. Instead of colouring the individual molecules at that view, colour each base pair, the same colour as the letter beside it. Always keep the letters and gene boxes projected close to the upper and lower level, even at extreme zoom-ins."

- **Flying.** A and D move the viewer left and right, R and F up and down, 520 px a second on the screen (Shift: three times), W and S nearer and farther as before. Nothing turns; Option + scroll, drag or arrows turn. The move is `panX`, `panY` on the view controller, given to `drawFrame` as `pan`: the picture is drawn moved across the window and what comes into the window is drawn (the ranges are widened by the move). It is limited to a window and a half sideways and a window and a fifth up or down. On the straight molecule, A and D travel along the sequence instead, which has no end, and any sideways move left over from the wheel eases out. Home returns to the middle.
- **Genes at every level.** The genes are no longer faded out above 4 px a base pair: they float above and below the ladder and the atoms as they do off the wheel. At the Atoms level they stay level (the molecule's own turn does not carry them round) and swing with it.
- **Kept in the window.** When the molecule is taller than the window, the rows of letters are held 118 px inside its top and bottom, on a band of the background's colour, and the genes above and below them, three levels deep, 44 px inside; the beam is left out when a gene lies over the molecule.
- **One colour a base pair.** At the Atoms level both nucleotides of a pair are drawn in the colour of the pair's letter on the strand as given, and both of the pair's letters in that colour. A colour there now tells the pair (A·T, T·A, C·G, G·C) and which way round it lies, not the single base. The ladder's rungs and the colour blocks are unchanged.

## Amendment, 13 December 2026 (2): A, C, G and T keep their colours

The owner, on one colour a base pair: "The colours of A C T G should be consistent, not by pair."

"One colour a base pair" above is withdrawn. At the Atoms level each nucleotide, whole (its base, its sugar and its phosphate), is in its own letter's colour, and each letter is in its base's colour as at every other level; so each half of a base pair matches the letter beside it. The backbone is no longer mixed toward the backbone colour, and the elements differ in lightness by two fifths of what they did.

## Amendment, 13 December 2026 (3): no beam over the letters

The owner: "Don't project the gene name with a shaded bar that covers the base pair letters in atom view." At the Atoms level the genes are drawn without their beams (the faint band from the molecule up to each gene, and its two end lines), which lay over the rows of letters and the ruler. The genes and their names are as before; the beams remain at every other level.

## Amendment, 13 December 2026 (4): genes from the Sequence level out; a rounder ladder

The owner: "1) The gene boxes should not be visible in atom view/home view, they should come in after base pair view, 2) Right now the representations of the molecular structure at base pair view is just sticks of different colours, can you make the structure less angular and more visually pleasing?"

- **Genes.** "Genes at every level" (above) is withdrawn. The genes are shown at `1 − ladder`: none at the Atoms or Base pairs levels, fading in between 2.6 and 1.2 px a base pair as the ladder of base pairs fades out.
- **The ladder.** The same geometry (backbones through the phosphates, a pair between its two C1′ atoms; nothing is moved), drawn rounder: each backbone through three to eight points a base pair, so no bend shows; every stroke a rod with round ends and joins (a darker body, its colour, a thin light along it); a base pair as two bars with a small gap at the middle; nearer pieces up to a fifth thicker, farther ones thinner.

## Amendment, 13 December 2026 (5): the fade between atoms and base pairs, turning together

The owner: "Re-install the fade between atom and base pair view, instead of the abrupt switch, which was made so that the two views wouldn't rotate separately. Make them both rotate if rotated by the viewer at an intermediate step of fade in."

The hard switch at 10 px a base pair (above) is withdrawn. `levels().atoms` eases from 0 at 8 px a base pair to 1 at 12; the level's name still changes at 10. Through the fade the atoms are drawn at that strength over the ladder at the rest, and the ladder's points are placed by the atoms' own rule (`placeAtom` given to `drawLadderRim`: the same turn about the axis, the same swing and the same eye), so the two pictures are one molecule, however it is turned. The atoms' swing is no longer eased with their strength. The letters fade with the atoms. Below 8 px a base pair the ladder is placed on the rim as before, whose eye is farther off: a swung molecule changes its foreshortening a little there.
