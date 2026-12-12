# 0006 — sp4cetime's condensed controls, Option to turn, and solid atoms

*12 December 2026. Status: accepted (owner's request of the same day). Supersedes the "same corners" part of 0001 and the gesture table of 0003.*

## Context

sp4cetime 0.5.0 replaced its four corner boxes with a small title pill, a row of round buttons, a dock and a scale button (the Grove's locked draft `sand/sp4cetime/2026-11-25-controls-r18`), and made Option the one key that turns. The owner asked for the same here, for the lines under the title to be the user's choice, for the atom view to show "the actual shape of each interlocking molecule in 3 dimensions", and for Option + drag to turn.

## Decision

- **Controls** (`Pane.tsx`, `Icons.tsx`, `styles.css`): title pill (name, Beta, position, Start, chosen lines); round buttons (Home; Atoms, Base pairs, Sequence, Genes; ? How to; open; ☰ More); dock (toward 5′, hold or move, toward 3′, with a second press stepping the pace); scale (a button to the next scale out, then round to Atoms) and a True shape pill. ☰ More holds the sequence and its file, go to, width, height, turn, look and "Listed under the title". The eye is gone: H, or a tap on a touch screen.
- **Listed under the title**: any of sequence, file, base pair, gene, showing, whole, pace, turn. Default: sequence. Kept in memory only, so every visit still opens the same way and the privacy note stays true.
- **Turning**: Option (Alt) + drag, the right button, Option + arrows; two fingers moved together on a touch screen. A plain drag travels whichever way it goes. ↑ ↓ zoom the width (they turned in 0.1.0). One finger up or down zooms on a touch screen, as in sp4cetime.
- **Keys** as sp4cetime's where there is an equivalent: 0 and Home (Home), N (Start, where sp4cetime has Now), T (true shape, where it has True/Fitted), J K L, M, H, ?. O opens a file. No letter is bound with Command or Ctrl.
- **Atoms** (`render.ts`, `sprites.ts`): one setting, the atom size, as a share of the van der Waals radii (Bondi 1964), from 15% to 100%. A sprite with a highlight and a dark rim so balls read as bodies; the same back-to-front depth bins and fog. At full size the balls merge into each nucleotide's solid shape, and from 60% neighbouring nucleotides on a strand differ 7% in lightness. The first build opened at full size; the owner tried it the same day and asked for smaller, less crowded balls with the space between them visible, so the app opens at 30% and the slider replaces the two-look switch. Rule 3 holds: no atom is moved.
- The turn stays about the helix axis. Tilting the molecule would need the ruler, letters and levels of detail to follow in three dimensions; that is a later decision.

## Consequences

- Phones lose the level buttons from the top row (they are in ☰ More) to keep the row to four.
- At full atom size about seven times as many pixels are painted at the Atoms level; adaptive resolution (DnaCanvas) covers slow machines.
- A bug found on the way: ball radii in 0.1.0 were multiplied by the atom's index in its template instead of the zoom scale (a shadowed variable). Fixed.
