# Working on Genomology

Context for any AI assistant or human picking this project up cold. Read this file, then [DECISIONS.md](DECISIONS.md). [README.md](README.md) has the general direction; [docs/adr/](docs/adr/) has the reasoning behind each architectural choice; [CHANGELOG.md](CHANGELOG.md) has the history.

## What this is

- A static web app: a zoomable view of a DNA sequence as its true double helix, lying horizontally across a round (or full) window, the companion to sp4cetime and built on its bones (corner boxes, three themes as data, a pure `src/core`, one gesture one action, every frame a pure function).
- The helix is the Arnott & Hukins (1972) B-DNA fiber model, atom for atom (`src/core/fiber.ts`, generated). Strand I is the sequence as given, 5′→3′ left to right.
- Width zoom (px per base pair) chooses the level of detail: Atoms → Base pairs → Sequence blocks → Genes, cross-fading. Height zoom (px per Å across the axis) is separate. Roll turns the molecule about its own axis.
- It moves along the sequence at a chosen pace toward 5′ or 3′. Every molecule is shown as a circle and goes round for ever; one that is linear in reality carries `linear: true` and its join is marked.
- Zooming out past Genes: the viewer comes to face the molecule's rim as it bends, and then the whole molecule is a wheel, face-on, the place in the title at its right (`wheel.ts`). That is the widest zoom; past it the viewer backs away and the whole picture is drawn smaller (to an eighth), room for other wheels one day.
- Turned any way below the Atoms level, only what has gone past the viewer is not drawn; the far side runs to a point or out of the window (ADR 0009).
- **Amino acids in six frames** (always shown; the tick box was taken out in 0.3.0 on the owner's word, do not bring it back unasked; `drawFrame` still takes `aminoAcids`, and a path's look still carries it, unused; `translate.ts`): each codon as its amino acid, three rows a strand, by the standard genetic code only.
- **Paths** as in sp4cetime (▷ top right; `core/path.ts`, `app/paths.tsx`): points, ▷ Play, ⏺ Record to MP4. Kept in the browser's localStorage, the app's only use of it.
- The app shows PhiX174 and the files dropped on it, and nothing else. The hand, the seventeen reference genomes and the chromosome drawings were taken out on 17 December 2026 (the owner: a simpler app goes public first) and are kept in the Grove's Sand as models; where they are going is "The web of life" in [docs/ROADMAP.md](docs/ROADMAP.md), not built. Do not bring any of it back without a locked draft.
- Kept as tested core that nothing in the app uses yet: `Unknown(length)` (a sequence of N of any length, `sequence.ts`) and sequence fetched as needed (`source.ts`). N in a file of the user's own is drawn grey at every level.
- Owner: one person, part-time (Lamp Diagnostics). Version **0.3.0** (29 December 2026, **local, waiting for the owner's last look**: branch `local-0.3.0` on the owner's Mac, off `local-0.2.1`, which is off `dev`; not pushed, not tagged, not merged into `dev`. It is 0.2.1 of 18 December 2026, never on the web, with ? How to corrected; on the owner's word it goes `dev` → `main` → tag `v0.3.0`). On the web: **0.2.0** (released 17 December 2026 and **live at genomology.org**: GitHub `lampdiagnostics/genomology`, public; Cloudflare Worker `genomology` builds from `main`, so a push to `main` is a deployment; a push to `dev` only makes a preview address). DECISIONS.md section 0 says where things stand. The work is in three streams (the head of docs/ROADMAP.md): in public, the pneumococcal collection, the web of life. Default sequence PhiX174; FASTA, FASTQ, GenBank, GFF and BED files can be dropped on the window.

## Commands

- `npm install` then `npm run dev` (http://localhost:5174; sp4cetime keeps 5173).
- `npm run check`: typecheck + tests + build. **Must pass before every commit.**
- `npm run single`: also writes `dist/genomology.html`, the whole app in one file.
- `python3 -I scripts/build_phix.py …`, `build_fiber.py …`: rebuild the data (usage in each file's header). Outputs are committed.

## Where things live

| Path | What |
| --- | --- |
| `src/core/fiber.ts` | Generated: one nucleotide of each base in cylindrical coordinates (r, φ, z), Arnott B-DNA. |
| `src/core/helix.ts` | Templates for each base on each strand (atoms, covalent bonds by distance), placing an atom of base pair i with a roll, H-bond lists, the strand directions, constants (RISE, TWIST, radii). |
| `src/core/sequence.ts` | `Sequence` and `Gene`, `parseSequence`, complement, circular wrap, gene spans across the origin, gene levels per strand (`geneLanes`), prefix-sum composition. |
| `src/core/fasta.ts` | `parseSequenceFile(bytes)`: FASTA, FASTQ and plain text in one pass over the bytes; `recordToSequence`. |
| `src/core/annotation.ts` | `parseGenBank`, `parseGff`, `fileKind`: genes (and sequence) from GenBank and GFF3. |
| `src/core/wheel.ts` | The wheel: curvature from the camera, `rimPoint`, `rimRange`, `onRim`, `spinAt` (a flick's spin as a function of time); what is past the viewer (`rimInFront`), the far side's reach (`rimFarReach`), the genes beside the wheel from its edge (`genesBeside`); `bendFor`, and `wheelFor` with a fitted radius. |
| `src/core/translate.ts` | The standard genetic code; `codonAt` (amino acid and row for a base, a circle read through its join), `frameNumber`, `codingPieces`. |
| `src/core/path.ts`, `mp4.ts` | Paths: a point, the `.genomology.json` file and its validation, the blend of a flight. The MP4 writer (from sp4cetime). |
| `src/core/source.ts`, `overlay.ts` | Sequence on demand (`SequenceSource`, `twoBitSource`, `Windows`; not yet used by the drawing); features from other files as rings (`parseBed`). |
| `src/core/camera.ts` | `Camera = { centre, pxPerBp, pxPerAng, roll }`, bp ↔ x, zoom about a point, true shape, limits. |
| `src/core/lod.ts` | Level weights from the width zoom, level names, the Width presets and the heights they set. |
| `src/core/motion.ts` | Moving along the sequence from an anchor and the clock; van Wijk–Nuij flights; the paces as one ladder (`stepPace`); the weight of a held key (`glide`). |
| `src/core/render.ts` | `drawFrame(ctx, input)`: ruler, atoms (depth bins, sprites), ladder, blocks, genes, letters, the amino acids' rows, 5′/3′ tags. Centres the picture in the free space and fits it (`reach`, `fittedHeight`, `fitFor`). Pure apart from the context and the sprite source passed in. |
| `src/core/ticks.ts`, `colour.ts`, `theme.ts` | Ruler steps and labels; colour maths; `parseTheme`. |
| `src/app/` | `App.tsx` (page, keys, opening files, hidden state), `Pane.tsx` (title pill, round buttons, dock, scale, ☰ More), `Icons.tsx`, `DnaCanvas.tsx` (frame loop, gestures, the stack, adaptive resolution), `view.ts` (controller: motion, flights, tweens), `files.ts` (reading a dropped file), `sprites.ts` (shaded balls), `HelpDialog.tsx`, `data.ts`, `paths.tsx` (the Paths player, panel and bar), `record.ts` and `videoEncode.ts` (a path recorded as MP4). |
| `content/themes/*.json`, `content/sequences/*.json` | Themes and sequences as data, validated on load. |

## Rules

1. **`src/core/` is pure TypeScript.** No React, no DOM except the canvas context (and the `SpriteSource` interface) passed into `drawFrame`. Everything there is unit-testable in Node.
2. **Every frame is a pure function of (camera, sequence, theme, window).** Motion is an anchor plus speed × elapsed clock time; flights and tweens are functions of time. No accumulated animation state in renderers.
3. **The geometry is the model's.** Atom positions come only from `fiber.ts` through `helix.ts`. Never hand-place atoms or "fix" a look by moving them; change the look through colour, size, shading or level of detail.
4. **Be honest.** The picture may be stretched: whether it is, is said under the title when Showing is listed (the line under the scale was taken out by the owner, 18 Dec 2026; do not put it back unasked). Say in How to that the helix is an ideal fiber model (10 bp a turn; ~10.5 in solution). Never draw something that is not in the data (no invented genes, no hydrogens we do not have). Where a stand-in or a schematic is drawn (an N pair's atoms), say so on screen.
5. **Themes are data.** A theme changes how things look, never where they are. Three themes (Dark, Bright, Colour) apply to everything.
6. **Positions** are 0-based base-pair indices in code (unwrapped, any integer, so motion across a circular origin is smooth), shown 1-based. Convert with `bpToX`/`xToBp`, which subtract the camera centre first. Twist uses `i mod 10` so angles stay small.
7. **Test the maths hardest.** New core code comes with tests; prefer property tests (fast-check). The helix tests check bond lengths, O3′–P links, H-bonds, handedness and periodicity: keep them passing.
8. **Few dependencies.** Runtime: react, react-dom. Adding one needs a line in an ADR saying why.
9. **Work on `dev`; ship versions from `main`.** (0.2.1 and what follows it are on local branches, `local-0.2.1` and then `local-0.3.0`, until the owner says to bring them into `dev`.) Every push to `main` deploys genomology.org (Cloudflare), so day-to-day commits go to `dev` only. A version ships when the owner says so: merge `dev` into `main`, bump the version, tag `v0.x.0`. Never push to `main` or tag without the owner's go-ahead. CI (typecheck, tests, build, 150 KB gzipped JS budget) runs on both branches.
10. **One gesture, one action** (as in sp4cetime): a drag or wheel gesture moves *or* travels *or* turns *or* zooms, locked until it ends. The controls as the owner set them on 29 Dec 2026, at every zoom: **a plain scroll travels** along the sequence (spins the wheel; up is forward), **Shift + scroll zooms** (pinch too), **a click and a drag moves the picture** about the window and never travels or spins, Option turns. On a touch screen only, a finger still travels along the straight molecule, spins the wheel by its rim and moves it from off the rim (`rimReach` in `DnaCanvas.tsx`).
10b. **The molecule as it opens is never out of shape** (owner, 29 Dec 2026). Nothing zooms in past the opening view (`view.maxPx`), and nothing the user does changes the height zoom: Shift + scroll, [ ] and the pinch's height are gone (`zoomHeight` and T remain in the code; do not wire a height control back unasked). At the opening view only the sequence's letters are written; the amino acids' rows come in just below it (`rowsBelowOpening`).
10c. **The picture is never moved right out of the window** (owner, 29 Dec 2026). `drawFrame` reckons each frame how far it may be moved (`FrameInfo.panBox`) and the view keeps to it (`view.keepInWindow`). **The zoom is about the middle of the window at every level**, never about the pointer, so the place set out from stays in the middle. **Zooming out, the viewer comes to face the rim** (`wheel.ts`, `facingRim`, `FACE_RIM`; below 3 px a base pair the wheel is tipped a right angle about the level axis, its top toward the viewer, on top of the camera's own roll: head-on, the leading edge hiding the rest; nothing snaps to it or to any angle; and from there out no ruler is drawn, for now) and the place stays in the middle of the window until the wheel comes to stand; standing, the tip is gone and the wheel is drawn turned a quarter in its own plane about its hub (`Wheel.turn`), so the place is at its right-hand side. The two are never at once (`STAND_UP`): first the tip goes, then, face-on, the quarter turn; together they skewed. `drawFrame` turns writing back by all the picture is turned (`turnedBy`), and `DnaCanvas.tsx` turns the pointer's place back (`toPic`). In the code the place in the title is still the wheel's "top". **Writing is seen at one size** whatever `view.away` is (`textScale`; the genes' bars keep their thickness too). **Nothing is drawn in front of the rim** (owner, 29 Dec 2026): turned, the genes' pieces are painted first and the rim's over them, and the whole turn of the rim is drawn even while it is still closing. **Upright** (☰ More › Look, off by default): `drawFrame` lays the picture out lying, as always, in a window as wide as the real one is tall, turns it a quarter, and turns each piece of writing back about its own place; `DnaCanvas.tsx` turns pointer places and moves the same way (`toPic`, `turned`). A gene's name still runs along its bar. Not kept in a path's look.
10d. **Zooming out: straight, then the circle, in the window's plane** (owner, 29 Dec 2026, night; this supersedes what any earlier line here says of tipping to face the rim, of a quarter turn, of 3 or 6 o'clock). The molecule is always at the middle of the free space (`midY`), made shorter until the taller of what is over and under it fits its half. It is straight until its circle would be about twice the window (`bendFor`: a true circle from 1.25 times the widest view's width, curving from twice that; for PhiX174, about 0.63 → 0.31 px a base pair), then curves in its own plane, ends down, and stands with the place looked at at the top, 5′ genes outside; the top rises early (`risen`). `TIPS` (wheel.ts) is false: `facingRim` is 0, and the levelling (`levelAt`), `nearHalf` and the depth painting act only for views the owner turns to by hand. Bars float over the amino acids' rows with no beams, come down as the rows go (`CLEAR_OF_ROWS` 4.2 to 2.5) while the beams fade in (`tied`). A name is sticky: middle of its bar, kept in the window, ending at the bar's end.
10a. **Nothing on screen jumps** (owner, 29 Dec 2026). What comes and goes with the zoom moves over a wide stretch of zoom (`clearOfRows`); a gene's name is chosen and sized from the gene's whole length, not from what is in view, and on a wheel seen face-on, where writing must turn over, it fades out and back (`drawBarLabel`); on a turned wheel a name is never faded: nearest the viewer it is at full strength. Genes are always thrown off their own strand's side: there is no choice in the menu, and `geneSides` is fixed in `App.tsx`. They lie close to the rim (8 px), forward outside and reverse inside, one level a reading frame (`frameLanes`), and swing to beside the rim's faces where that is the clearer view (owner, 29 Dec 2026: keep the swing).
11. **The arrows are the same at every zoom**: held, they travel along the sequence (spin the wheel), ↑ and → forward, ↓ and ← back, as a scroll up or right and down or left does (owner, 29 Dec 2026; ← → stepped the pace from 18 Dec). J, L and ◀◀ ▶▶ step the pace. The paces are one ladder through a hold. A held key's motion glides to a stop. Shift + ↑ ↓ zoom. W A S D move the viewer up, left, down and right (the picture the other way): the keyboard's drag. Z and X bring the viewer nearer and farther (`view.away`, the picture larger or smaller as it is, 1/8 to 8; `flyNear`) and never change the width zoom. F, held, is three times as fast (it was Shift). R and the magnifier's keys are no longer bound (owner, 29 Dec 2026).
11a. **Same controls as sp4cetime.** A new control goes where sp4cetime keeps the equivalent; if it is not needed all the time, it goes in ☰ More (`Pane.tsx`).
12. **Big sequences stay fast.** Nothing per frame, and nothing on opening, may cost more than one pass over the bases; no table as long as the sequence times more than a byte or two. A 10 MB genome is the test (`fasta.test.ts`).

## Conventions

- TypeScript strict, including `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes`.
- Keep `aria-label`s and keyboard controls working. Respect `prefers-reduced-motion` (flights and tweens jump).
- UI text and docs in plain language; Canadian/British spelling is fine.
- Licences: code Apache 2.0, docs CC BY 4.0; anything added must be compatible (MIT, BSD, Apache; data public domain or CC BY; no GPL/AGPL code). Record each new source in NOTICE and `content/**/CREDITS.md`.
- Each change: a line under "Unreleased" in CHANGELOG.md, written for the user. Each version (when the owner ships): move those lines under the version heading, bump `package.json` (0.x.0 for what ships to the web until the public launch; 0.2.1, 0.2.2 … are the owner's local versions between), update or add an ADR for architectural changes, merge `dev` → `main`, tag `v0.x.0`.

## Working with the owner

- Same as sp4cetime's CLAUDE.md: they describe what they want to see, often visually. Build it, show screenshots, then ask. They change their minds after trying things; keep DECISIONS.md current.
- They work on a Mac and run `npm run dev` themselves. Never run `npm install` in their Mac folder from a Linux shell; verify in a copy elsewhere.
- Verify visual work with real screenshots (Playwright + Chromium) at every level (Atoms, Base pairs, Sequence, Genes, Whole), in all three themes and on a phone-sized window, before saying it works.

## Definition of done

- `npm run check` passes; new maths has tests; the bundle budget holds.
- Visual changes checked in screenshots.
- A CHANGELOG line under Unreleased; ADR for architectural changes; DECISIONS.md updated if a decision changed. Committed to the working branch, never to `main`.
- Credits and licences recorded for any new code or data.
