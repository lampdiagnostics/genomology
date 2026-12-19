# ADR 0009: 0.2.1 — amino acids in six frames, the circle head-on, the keys, and Paths

18 December 2026. Status: accepted, built on `local-0.2.1` (local only). Amends ADR 0003 (levels of detail), 0006 (controls) and 0007 (the wheel). The owner's words are in DECISIONS.md section 0; the two drafts and their `BUILT.md` are in the Grove's Sand (`sand/genomology/2026-12-17-six-frames-r7/`, `2026-12-18-head-on-circle-r9/`).

## Amino acids in six frames (`core/translate.ts`, `render.ts` `drawAminoAcids`)

- An option, off by default. Each codon is one letter at its middle base, in the base letters' typeface, on a tint three base pairs wide: three rows above for the strand as given, three below for the other.
- The standard genetic code (NCBI table 1) only. Bacteria and phages read the same amino acids (table 11 differs in start codons); mitochondria, *Mycoplasma*, ciliates and others need their own tables, not built. The README says so.
- A circle is read on through its join, so a gene across the origin is one row; a row's frame number therefore changes at the origin where the length is not a multiple of three. A line, and each part of a file, is read from its own ends.
- Nothing is stored per base: an amino acid is worked out from three bases when drawn (rule 12).
- **Amends ADR 0003:** with the option on, the genes arrive between 11 and 8.5 px a base pair (among the atoms) and the rows fade between 4 and 3, so the two are seen together and a gene's own row is marked. With it off, the levels are as they were.
- Colours: 22 entries in each theme (`aminoAcids`), by kind with a shade each. A first pass, to be tuned.

## Centring and fitting (`render.ts` `reach`, `fittedHeight`, `fitFor`; `DnaCanvas.tsx`)

- The free space is between the title's real lower edge and the dock's upper edge, measured on screen. The axis is placed so that all that is drawn with the molecule is in the middle of it; this is a function of the zoom, the height, the sequence and the window (rule 2 holds).
- Three steps where it does not fit: the molecule drawn shorter (the view's own height unchanged), the whole picture drawn smaller (`view.fit`; pointers and the scale bar go by it), the standing wheel's radius reduced.
- Applies to the whole app, option on or off.

## The circle, head-on (`wheel.ts` `rimInFront`, `rimFarReach`, `genesBeside`)

- Below the Atoms level one rule: a piece in front of the viewer is drawn, at the size it looks from there; a piece level with the viewer or behind is not. It thins over the last of the way (78% to 85% of the distance to the eye). The swing's angle decides nothing. The Atoms level keeps its older cut at the title's position.
- The far side is followed until it leaves the window or is lost in the distance, growing finer and fainter.
- Genes are solid boxes 13 px thick. Turned, the rim's pieces and the genes' are painted together from the farthest. From the wheel's edge (50° to 65° from face-on) the boxes swing a quarter turn round the rim to float beside it. A name is on the box's side nearest the viewer.
- **Backing away** (`view.away`, `MOST_AWAY` 8): past the widest zoom the whole picture is scaled down about the middle of the window. It is not a new width zoom; it is room for other wheels (ROADMAP, "The web of life").

## Keys, paces and weight (amends ADR 0006)

- The arrows mean the same at every zoom: ↑ ↓, held, travel along the sequence (300 px a second; on the wheel that is spinning it); ← → step the pace. They no longer zoom or step along the sequence.
- The paces are one ladder (`core/motion.ts` `stepPace`): fastest toward 5′ … 0.5 bp/s, a hold, 0.5 … fastest toward 3′. ▶▶, L and → go one step up, ◀◀, J and ← one down; it stops at the ends. From a hold the first press is the slowest pace.
- On the wheel W and S fly forward and back toward the middle of the window (`view.flyAlong`).
- A held key's motion has weight (`glide`): an exponential approach to the key's speed, 0.12 s up and 0.4 s down to 1/e, the same at any frame rate; none with reduced motion. It is controller state in the app, not in the renderer: a frame is still a function of the camera (rule 2).
- The line under the scale that said "stretched ×N across" is removed on the owner's word. The same is said under the title when Showing is listed.

## Paths (`core/path.ts`, `app/paths.tsx`, `record.ts`, `videoEncode.ts`, `core/mp4.ts`)

- As sp4cetime's (its ADR-0017 and ADR-0020), cut to what this app needs. A point: the place (an index of the sequence), width and height zooms, roll and swing, the viewer flown aside and backed away, the pace, the look (theme, window, what H hides, the amino acids, shading, atom size, where the genes float), a caption, and optionally a pause and a flight time.
- A path belongs to the sequence it was made on, by length; it will not play on another.
- The file, `.genomology.json`, version 1: readable, rounded to what the eye can see, the look only where it differs from the opening one, validated on reading with errors in plain words.
- Playing: `view.flyToView` flies the place and width by the app's own flight (van Wijk and Nuij) and blends everything else over the same time (`blendPose`: zooms by ratio, turns the shorter way), held still on the way; the point's pace starts on arriving. Taking the controls holds the path.
- Recording: the app's canvas, frame by frame, into the browser's H.264 encoder (WebCodecs) and sp4cetime's MP4 writer; 30 frames a second, at most 1920 × 1080, a silent AAC track, the index first. The caption and "genomology.org" are drawn into the video. Where WebCodecs is missing, MediaRecorder. **No new dependency**: `mp4.ts` and the encoding are the owner's own code from sp4cetime 0.5.0 (NOTICE).
- **localStorage** (`genomology-paths`) keeps the user's paths between visits. It is the app's first use of browser storage. Nothing is sent anywhere; How to says so. The opening view is still the same on every reload.
- The bundle: 126.4 KB gzipped JavaScript (budget 150).

## Not done

Listed in docs/ROADMAP.md under 0.2.1.
