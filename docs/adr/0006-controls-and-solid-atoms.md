# 0006 — sp4cetime's condensed controls, Option to turn, and solid atoms

*12 December 2026. Status: accepted (owner's request of the same day). Supersedes the "same corners" part of 0001 and the gesture table of 0003.*

## Context

sp4cetime 0.5.0 replaced its four corner boxes with a small title pill, a row of round buttons, a dock and a scale button (the Grove's locked draft `sand/sp4cetime/2026-11-25-controls-r18`), and made Option the one key that turns. The owner asked for the same here, for the lines under the title to be the user's choice, for the atom view to show "the actual shape of each interlocking molecule in 3 dimensions", and for Option + drag to turn.

## Decision

- **Controls** (`Pane.tsx`, `Icons.tsx`, `styles.css`): title pill (name, Beta, position, chosen lines; a Start button and its N key were removed at the owner's word as redundant with Home); round buttons (Home; ? How to; open; ☰ More; the four level buttons of the first build were removed at the owner's word); dock (toward 5′, hold or move, toward 3′, with a second press stepping the pace); scale (a button to the next scale out, then round to Atoms) and a True shape pill. ☰ More holds the sequence and its file, go to, width, height, turn, look and "Listed under the title". The eye is gone: H, or a tap on a touch screen.
- **Listed under the title**: any of sequence, file, base pair, gene, showing, whole, pace, turn. Default: sequence. Kept in memory only, so every visit still opens the same way and the privacy note stays true.
- **Turning**: Option (Alt) + drag, the right button, Option + arrows; two fingers moved together on a touch screen. A plain drag travels whichever way it goes. ↑ ↓ zoom the width (they turned in 0.1.0). One finger up or down zooms on a touch screen, as in sp4cetime.
- **Keys** as sp4cetime's where there is an equivalent: 0 and Home (Home), T (true shape, where it has True/Fitted), J K L, M, H, ?. O opens a file. No letter is bound with Command or Ctrl.
- **Atoms** (`render.ts`, `sprites.ts`): one setting, the atom size, as a share of the van der Waals radii (Bondi 1964), from 15% to 100%. A sprite with a highlight and a dark rim so balls read as bodies; the same back-to-front depth bins and fog. At full size the balls merge into each nucleotide's solid shape, and from 60% neighbouring nucleotides on a strand differ 7% in lightness. The first build opened at full size; the owner tried it the same day and asked for smaller, less crowded balls with the space between them visible, so the app opens at 30% and the slider replaces the two-look switch. Rule 3 holds: no atom is moved.
- **Shading** (added the same day at the owner's word): under the skeleton, each nucleotide's atoms at full van der Waals size are drawn as one filled outline (a `Path2D` of circles, filled once so overlaps do not darken), with a slightly larger dark copy beneath as a rim; nucleotides are painted back to front by their mean depth and fogged like the balls; alternate base pairs differ in lightness. It is the solid shape of 100% atom size, kept faint behind the small balls. Not drawn at 95% size and above, where the balls are that shape.
- **End-on** (added the same day at the owner's word): the camera gains an optional `yaw`, any angle (it stopped at ±90° for an hour, until the owner asked for it to spin round and round), about the upright axis through the middle of the window, used by the atom renderer only and scaled by the Atoms level's weight, so the other levels never see it. Atoms are turned in Å before projection; when swung, distance shrinks them (the eye 260 Å from the middle pair) and fogs them over 110 Å. `pairVisibility` (tested) cuts away the pairs nearer than the middle one, over one pair's thickness, so that motion along the sequence shows pairs appearing (seen from the 3′ end) or disappearing (from the 5′ end). The ruler, letters and marks are drawn with the axis foreshortened by cos(yaw) and are dropped between about 45° and 135°; past a quarter turn they are drawn mirrored (a negative px-per-bp), since the molecule is then seen from behind. Every frame is still a pure function of the camera.
- Option + scroll: up and down is the roll, side to side the yaw, locked per gesture, and only at the Atoms level.

## Consequences

- There is no touch gesture for end-on yet (☰ More › Turn has buttons).
- At full atom size about seven times as many pixels are painted at the Atoms level; adaptive resolution (DnaCanvas) covers slow machines.
- A bug found on the way: ball radii in 0.1.0 were multiplied by the atom's index in its template instead of the zoom scale (a shadowed variable). Fixed.
