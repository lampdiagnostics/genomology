// The viewer's renderer: drawFrame(ctx, input) draws one frame. Pure apart from the canvas
// context (and the sprite source passed in): every frame is a function of the camera, the
// sequence, the theme and the window, with no animation state kept between frames.

import { bpToX, stretch, xToBp, type Camera } from './camera';
import { css, mix, parseColour, shade, smoothstep, weighted, type RGBA } from './colour';
import {
  BP_PER_TURN, NEXT_ON_STRAND, OUTER_RADIUS, P_RADIUS, RISE, TWIST,
  hydrogenBonds, template, type Element, type Nucleotide, type Part, type Strand, type TemplateAtom,
} from './helix';
import { levelName, levels, type LevelName, type Levels } from './lod';
import {
  baseAt, complement, countRange, geneLanes, geneSpan, partIndexAt, wrapIndex,
  type Base, type Composition, type Part as SequencePart, type Sequence, type Span,
} from './sequence';
import { codingPieces, codonAt, type CodingPiece } from './translate';
import type { Theme } from './theme';
import { formatBp, formatInt, niceStep, ticks } from './ticks';
import { FAR_GONE, bendFor, farFade, RIM_MAX, rimAngle, rimDepth, rimFarReach, rimInFront, rimLarger, rimPlace, rimPoint, rimRange, rimScale, turnPoint, wheelFor, wheelRadius, type Wheel, type WheelView } from './wheel';

/** Makes (and caches) a shaded ball image for a colour. Supplied by the app (needs a canvas). */
export interface SpriteSource {
  ball(colour: string): CanvasImageSource;
}

export interface FrameInput {
  readonly width: number;
  readonly height: number;
  readonly camera: Camera;
  readonly theme: Theme;
  readonly seq: Sequence;
  readonly comp: Composition;
  readonly round: boolean;
  /** Labels (letters, ruler numbers, gene names, 5′/3′ tags) shown. */
  readonly labels: boolean;
  readonly sprites: SpriteSource;
  /** How large the atoms' balls are, as a share of their van der Waals radii:
   * ATOM_SIZE_MIN … 1. Small, there is clear space between the balls and the bonds show;
   * at 1 every atom is its full size and the balls merge into each molecule's solid shape. */
  readonly atomSize: number;
  /** Shade the space each nucleotide really fills (its atoms at full size) behind the balls,
   * with a dark edge, so the molecule's outline and the line between one base pair and the
   * next can be seen. */
  readonly shading: boolean;
  /** Where the genes float: 'strand', off the outer side of the molecule for genes read along
   * the sequence as given and off the inner side for genes on the reverse strand; 'outside', all off the outer side. */
  readonly geneSides: 'strand' | 'outside';
  /** With the sequence's letters, what each codon would make: three rows of amino acids above
   * for the three frames of the sequence as given, three below for its complement's. */
  readonly aminoAcids?: boolean;
  /** How much of the window's top and bottom the controls take (the title's lower edge; the dock's
   * upper one), px: the picture is fitted into the space between. */
  readonly safeTop?: number;
  readonly safeBottom?: number;
  /** The standing wheel's radius, where it has been made smaller to fit (fitFor). */
  readonly wheelRadius?: number;
  /** How far the viewer has flown sideways and up or down from the middle: the picture is
   * moved this many px across the window (and what comes into the window is drawn). */
  readonly pan?: { readonly x: number; readonly y: number };
  /** How many times farther off than the widest view the viewer has backed away (1: not at
   * all): the whole picture is drawn that many times smaller, about the middle of the window.
   * (The owner, 18 Dec 2026: other wheels, joined to this one, are to come into view out there.) */
  readonly away?: number;
  /** The opening view's width zoom, px per base pair: the amino acids' rows are not there at it, and come in just below it. */
  readonly openPx?: number;
  /** The molecule is shown upright, top to bottom (its start at the top), with all the writing still level. `width` and `height` are then the window's height and width: the picture is laid out lying, as always, and turned a quarter. */
  readonly upright?: boolean;
  /** How many times its size the whole picture is drawn, to fit the window (fitFor's scale; 1: its own size). */
  readonly shrunk?: number;
}

export const ATOM_SIZE_MIN = 0.15;
/** The opening size: balls about a third of the way to their neighbours, space between them all. */
export const ATOM_SIZE_DEFAULT = 0.3;
/** From this size up the balls overlap into solid shapes, and neighbouring nucleotides are shaded apart. */
export const ATOM_SIZE_SOLID = 0.6;

/** Where a part (one sequence of a file laid end to end) is on screen, so a click can choose it. */
export interface PartHit {
  readonly index: number;
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
  /** A piece of the map at the top edge (it can be clicked at every zoom). */
  readonly bar?: boolean;
  /** On the wheel: the stretch of rim instead of a box (angles from the top, clockwise; radii from the wheel's centre). */
  readonly rim?: { readonly a0: number; readonly a1: number; readonly rIn: number; readonly rOut: number };
}

export interface FrameInfo {
  readonly level: LevelName;
  /** Base-pair index at the middle (unwrapped). */
  readonly centreIndex: number;
  /** Vertical stretch relative to true proportions. */
  readonly stretch: number;
  /** Composition block size in base pairs, at the Sequence level. */
  readonly blockBp: number;
  readonly partHits: readonly PartHit[];
  /** The wheel as drawn (for dragging it round), or null when the molecule is drawn straight. */
  readonly wheel: (WheelView & { readonly cx: number; readonly cy: number; readonly standing: number; readonly rimMax: number; readonly turn: number }) | null;
  /** How far the picture may be moved about the window (`pan`), so that it is never moved right out of it. */
  readonly panBox: { readonly minX: number; readonly maxX: number; readonly minY: number; readonly maxY: number };
}

const NT_INDEX: Record<Base, number> = { A: 0, C: 1, G: 2, T: 3, N: 4 };
const PART_INDEX: Record<Part, number> = { base: 0, sugar: 1, phosphate: 2 };
const ELEMENT_INDEX: Record<Element, number> = { C: 0, N: 1, O: 2, P: 3 };
/** Van der Waals radii, Å, for C, N, O, P (Bondi 1964): the size atoms keep each other at.
 * A ball's radius is this times the atom size chosen. */
const VDW_RADIUS = [1.7, 1.55, 1.52, 1.8];
/** When the balls are large enough to merge, neighbouring nucleotides along a strand are told apart by this much
 * lighter and darker, so each one's outline can be followed where they stack. */
const NEIGHBOUR_SHADE = 0.07;
/** Lightening of each element relative to carbon, in units of theme.elementShift. */
const ELEMENT_SHIFT = [0, 0.55, 1, 1.6];
const BINS = 8;
/** The gap left at the middle of a base pair's two bars, as a share of the pair's length each side. */
const RUNG_GAP = 0.035;
/** A gene's bar is this thick, px (and as deep, turned): slim, so that the genes do not crowd the
 * molecule (the owner, 17 Dec 2026: 13, from 18), and thick enough for a name that can be read
 * (29 Dec 2026: 16, with the name at up to 12.5 px and the bar in more of its own colour, after
 * "faded into the background" and "too small to read"). */
const GENE_LANE = 17;
/** How far off the molecule's surface the nearest level of genes floats, px, and the gap between
 * levels: close to the rim, and close together (the owner, 29 Dec 2026; they were 46 and 4). */
const GENE_LIFT = 4;
const GENE_LEVEL_GAP = 2;
/** How far inside the window's top and bottom the letters, and the genes, are kept when the molecule is taller than the window. */
const LETTER_MARGIN = 118;
/** The height of a row of amino acids; there are three above the letters and three below. */
/** The two rows of the sequence's letters are no nearer each other than this, px. */
const ROWS_TOGETHER = 24;
const AMINO_ROW = 20;
/** The size the sequence's letters and the amino acids are written at, px, and how much room a
 * letter of that typeface needs beside its neighbour, as a share of its size. */
const LETTER_SIZE = 16;
const LETTER_ROOM = 0.66;
/** The amino acids' rows stay after the sequence's letters have gone (one letter to three base
 * pairs still fits), and go between these widths, px per base pair. (Below 5 the rim has begun to
 * bend, and the rows bend with it.) */
const AMINO_FADE: readonly [number, number] = [3, 4];
/** The genes' names are written over this stretch of the widening view (px per base pair): right
 * behind the genes' bars themselves (GENES_ARRIVE), so a bar is not long without its name, and well
 * before the amino acids' letters fade (AMINO_FADE), so the two are read together a good while. */
const NAMES_ARRIVE: readonly [number, number] = [5.5, 7];
/** With the amino acids shown, the genes come in sooner, between these widths (they are all
 * there at the lower one): while the sequence's own letters can still just be seen, among the
 * atoms, so that genes and amino acids are together over a long stretch of zoom before the rows go. */
/** How much farther out than right beside the molecule the genes' nearest level lies, to be
 * beyond what is written there: the sequence's letters and the ruler's numbers at the Atoms
 * level (GENES_OVER_LETTERS from the molecule's own radius), and the amino acids' rows too while
 * those are there (GENES_OVER_AMINO). Nothing where neither is written: right beside the molecule. */
/** The genes come in between these widths, px per base pair, zooming out: all there by the
 * lower, none while the molecule is seen as atoms. */
const GENES_ARRIVE: readonly [number, number] = [6, 8.5];
function genesArrive(pxPerBp: number): number {
  return 1 - smoothstep(GENES_ARRIVE[0], GENES_ARRIVE[1], pxPerBp);
}
const GENES_OVER_LETTERS = 48;
function genesBeyond(atoms: number, clearW: number, R: number, Rg: number): number {
  const out = GENES_OVER_LETTERS + (GENES_OVER_AMINO - GENES_OVER_LETTERS) * clearW;
  return Math.max(atoms, clearW) * Math.max(0, R + out - (Rg + GENE_LIFT));
}
/** How far out from the molecule's axis, beyond its radius, the genes' nearest level begins while the amino acids' rows are there. */
const GENES_OVER_AMINO = 114;
/** What stands clear of the amino acids' rows (the genes, the ruler's numbers) stays clear while
 * the rows are there, and comes in to the molecule slowly as the view widens after they have
 * gone: over these widths, px per base pair, evenly by the zoom (the owner, 29 Dec 2026: with no
 * sudden shift; it used to come in between 3.4 and 3). It does not depend on whether the
 * writing is shown, so hiding the writing moves nothing. */
const CLEAR_OF_ROWS: readonly [number, number] = [2.5, 4.2];
export function clearOfRows(pxPerBp: number, aminoAcids: boolean | undefined, openPx?: number): number {
  if (!aminoAcids) return 0;
  return smoothstep(Math.log(CLEAR_OF_ROWS[0]), Math.log(CLEAR_OF_ROWS[1]), Math.log(Math.max(pxPerBp, 1e-9))) * rowsBelowOpening(pxPerBp, openPx);
}
/** At the opening view only the sequence's own letters are written; the amino acids' rows come
 * in soon after zooming out begins (the owner, 29 Dec 2026): between these shares of the opening
 * width zoom (all there at the lower). With no opening zoom given they are simply there. */
const ROWS_ARRIVE: readonly [number, number] = [0.78, 0.96];
export function rowsBelowOpening(pxPerBp: number, openPx: number | undefined): number {
  return openPx === undefined ? 1 : 1 - smoothstep(ROWS_ARRIVE[0] * openPx, ROWS_ARRIVE[1] * openPx, pxPerBp);
}
const GENE_MARGIN = 44;

/** A flat piece of a turned molecule (or a name written on one), to be painted in order of
 * depth, the farthest first: a four-cornered patch between positions a and b along the rim,
 * from (o0, k0) to (o1, k1) across it (px outward, px behind the face). */
interface Piece {
  /** (A cap that is not square to the rim: its second and fourth corners, out and back.) */
  readonly quad?: readonly [number, number, number, number];
  readonly z: number;
  readonly gene: boolean;
  readonly alpha: number;
  readonly colour: string;
  readonly a: number;
  readonly b: number;
  readonly o0: number;
  readonly k0: number;
  readonly o1: number;
  readonly k1: number;
  /** A name written on a bar, in place of a patch. */
  readonly label?: BarLabel;
  /** A line from (a, o0, k0) to (b, o0, k0), in place of a patch. */
  readonly line?: boolean;
  /** A patch across the rim at position a (b is not used), from (o0, k0) to (o1, k1): the end of a bar. */
  readonly cap?: boolean;
}

/** The typeface of the genes' names: the one the sequence's letters and the amino acids are
 * written in, at their size (the owner, 29 Dec 2026; it was Barlow Semi Condensed, smaller,
 * which is still carried with the app and no longer used on the canvas). */
export const GENE_FONT = 'ui-monospace, SFMono-Regular, Menlo, monospace';
const geneFont = (size: number): string => `600 ${size}px ${GENE_FONT}`;
/** A name on a bar is set at up to LABEL_MAX px, shrunk to fit down to LABEL_MIN, and must
 * be seen at least LABEL_SEEN px tall and not squeezed along to under half its width;
 * otherwise it is written beside the bar instead. */
const LABEL_MAX = 13;
const LABEL_MIN = 10;
/** On a turned bar a name is shrunk to fit down to this. */
const LABEL_LEAST = 9;
const LABEL_SEEN = 9;
const LABEL_BESIDE = 14;

/** A side of a bar to write on: its face (at `o` px outward, `k` px behind the rim's face,
 * across which outward varies) or a tread (across which depth varies). */
/** A side of a bar to write on: a point of it (out, back), and which way in the rim's section is the writing's top. */
interface Surface { readonly o: number; readonly k: number; readonly uo: number; readonly uk: number; readonly level?: Level }
/** What stands off the rim keeps level over it when the wheel is seen from its edge (the owner,
 * 29 Dec 2026: going away round the ring, the genes' bars and the ruler came down toward the
 * rim as they grew smaller, in a curve over a rim that is seen straight). A point of the rim's
 * section at index i is moved out from the middle of the band (`ck` back) by as much as it is
 * drawn smaller there. */
interface Level { readonly ck: number; readonly tip: number }
function levelAt(wh: Wheel, cam: Camera, i: number, lv: Level | undefined): number {
  if (!lv || lv.tip <= 0) return 1;
  return 1 + lv.tip * (1 / Math.max(0.3, Math.min(1.5, rimScale(wh, cam, i))) - 1);
}
/** How much of what stands off the rim at index i is drawn: tipped, the far half of a ring lies behind the near one, and is left out. */
function nearHalf(wh: Wheel, cam: Camera, i: number, tip: number): number {
  if (wh.k === 0 || tip <= 0) return 1;
  const d = rimAngle(wh, cam, i) - rimAngle(wh, cam, cam.centre);
  return 1 - tip * smoothstep(0.3 * Math.PI, 0.45 * Math.PI, Math.abs(Math.atan2(Math.sin(d), Math.cos(d))));
}
interface BarLabel { readonly text: string; readonly size: number; readonly mid: number; readonly on: Surface; readonly ppi: number; readonly share: number }

/** While a frame is being drawn: how far the picture is turned on the screen, radians clockwise
 * (a quarter when upright; and the standing wheel's own turn). Set and unset by drawFrame.
 * Writing is turned back by it; a gene's name, which follows its bar, goes by it to stay the
 * right way up as it is seen. */
let turnedBy = 0;
/** While a frame is being drawn: how many times its own size writing is set in the picture, so
 * that it keeps its size on the screen when the viewer has flown nearer or farther and the
 * picture is drawn larger or smaller (the owner, 29 Dec 2026: letters, amino acids, numbers and
 * names stay the same legible size at every zoom; the genes' bars keep their thickness). Not
 * past half as large again, backing away, where writing would run into itself. */
let textScale = 1;

/** How that side lies on the screen at index i: where, and the screen vectors of one px
 * along the bar and one px across it, turned so that writing reads left to right, the right way up. */
function surfaceAt(wh: Wheel, cam: Camera, i: number, on: Surface, ppi: number, like?: { rev: boolean; flip: boolean }): { x: number; y: number; ax: number; ay: number; bx: number; by: number; rev: boolean; flip: boolean; along: number; tall: number } {
  const d = 1.5 / ppi;
  if (on.level) {
    const g = levelAt(wh, cam, i, on.level);
    on = { o: on.o * g, k: on.level.ck + (on.k - on.level.ck) * g, uo: on.uo, uk: on.uk };
  }
  const [x, y] = rimPoint(wh, cam, i, on.o, on.k);
  const p0 = rimPoint(wh, cam, i - d, on.o, on.k);
  const p1 = rimPoint(wh, cam, i + d, on.o, on.k);
  const q0 = rimPoint(wh, cam, i, on.o + 3 * on.uo, on.k + 3 * on.uk);
  const q1 = rimPoint(wh, cam, i, on.o - 3 * on.uo, on.k - 3 * on.uk);
  let ax = (p1[0] - p0[0]) / 3;
  let ay = (p1[1] - p0[1]) / 3;
  let bx = (q1[0] - q0[0]) / 6;
  let by = (q1[1] - q0[1]) / 6;
  // The foot of the writing is always toward the molecule, its top away from it (the owner,
  // 29 Dec 2026: going round an upright molecule or a wheel, a name used to turn over to stay
  // the right way up on the screen). Which way it runs along the bar follows from that: the
  // way in which it is not mirrored.
  // (The owner, 30 Dec 2026: that put the names of the genes under the molecule upside down.
  // So: where the bar runs more across the screen than up it, the foot of the writing is toward
  // the bottom of the screen, whichever side of the molecule the bar is on; where the bar runs
  // more up the screen than across, the foot is toward the molecule, as before, so that going
  // round an upright stretch a name does not turn over. A name turns over, all at once, where
  // its bar passes 45°.)
  const cs = Math.cos(turnedBy);
  const sn = Math.sin(turnedBy);
  const across = Math.abs(ax * cs - ay * sn) >= Math.abs(ax * sn + ay * cs);
  const flip = like ? like.flip : across && bx * sn + by * cs < 0;
  const rev = like ? like.rev : (ax * by - ay * bx < 0) !== flip;
  if (rev) { ax = -ax; ay = -ay; }
  if (flip) { bx = -bx; by = -by; }
  const along = Math.hypot(ax, ay);
  return { x, y, ax, ay, bx, by, rev, flip, along, tall: along < 1e-6 ? 0 : Math.abs(ax * by - ay * bx) / along };
}

/** The first of `texts` that can be set on a bar with `room` px along it, and the size to set it at. */
function fitOnBar(ctx: CanvasRenderingContext2D, texts: readonly string[], room: number, at: { along: number; tall: number }, always = false, unit = textScale): { text: string; size: number } | null {
  // (`always`: on a turned bar the name is written on the side nearest the viewer however that
  // side is seen, thin or slanted, so long as the bar is long enough to hold it.)
  if (always ? at.along <= 0 : at.along < 0.5 || at.tall <= 0) return null;
  const least = always ? LABEL_LEAST : Math.max(LABEL_MIN, LABEL_SEEN / at.tall);
  if (least > LABEL_MAX) return null;
  // (Sizes are in the picture's own px: `unit` times what is seen.)
  const most = LABEL_MAX * unit;
  ctx.font = geneFont(most);
  for (const text of texts) {
    const w = ctx.measureText(text).width;
    const size = Math.min(most, (most * room) / Math.max(w, 1));
    if (size >= least * unit) return { text, size };
  }
  return null;
}

/** Writes a name on a bar, letter by letter, each lying in the bar's side where it is: the
 * writing follows the rim's curve and is foreshortened with the bar. */
function drawBarLabel(ctx: CanvasRenderingContext2D, wh: Wheel, cam: Camera, l: BarLabel, colour: string): void {
  const centre = surfaceAt(wh, cam, l.mid, l.on, l.ppi);
  // Writing is turned to read left to right, the right way up, so on a wheel seen face-on it has
  // to turn over where its bar passes upright, at the wheel's two sides. It is faint there, and
  // gone at the turn itself: it fades out and comes back, and is not seen to flip. On a wheel
  // turned in space nothing is faded: what is nearest the viewer is written at full strength,
  // however its bar lies (the owner, 29 Dec 2026).
  // (Along a straight molecule shown upright a name runs down its bar, the one piece of writing
  // that is read sideways: it is not faded there.)
  const upright = centre.along < 1e-6 ? 0 : Math.abs(centre.ax * Math.cos(turnedBy) - centre.ay * Math.sin(turnedBy)) / centre.along;
  const seen = l.share * (wh.yaw === 0 && wh.pitch === 0 && wh.k > 0 ? smoothstep(0.03, 0.12, upright) : 1);
  if (seen < 0.01) return;
  ctx.save();
  ctx.globalAlpha *= seen;
  ctx.font = geneFont(l.size);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.fillStyle = colour;
  const letters = Array.from(l.text);
  const widths = letters.map((ch) => ctx.measureText(ch).width);
  let x = -widths.reduce((sum, w) => sum + w, 0) / 2;
  // A name is seen at its own size wherever its bar is: it is not drawn larger with the bar
  // where that comes near the viewer (the owner, 30 Dec 2026: round a turned wheel the names
  // nearest the viewer were "absurdly magnified"). So each letter is set smaller by as much as
  // its place is drawn larger, and the letters are set as much closer together: their places
  // along the bar are counted out from the name's middle, letter by letter.
  // (Never larger than it is set: far off, a name grows smaller with its bar, and stays within it.)
  const small = (i: number): number => 1 / Math.max(1, rimLarger(wh, cam, i, l.on.o, l.on.k));
  const dir = centre.rev ? -1 : 1;
  const middles = letters.map((_, k) => { const xc = x + widths[k]! / 2; x += widths[k]!; return xc; });
  const places = new Array<number>(letters.length).fill(l.mid);
  const first = middles.findIndex((xc) => xc >= 0);
  const split = first < 0 ? letters.length : first;
  let at = l.mid;
  let was = 0;
  for (let k = split; k < letters.length; k++) { at += (dir * (middles[k]! - was) * small(at)) / l.ppi; was = middles[k]!; places[k] = at; }
  at = l.mid;
  was = 0;
  for (let k = split - 1; k >= 0; k--) { at += (dir * (middles[k]! - was) * small(at)) / l.ppi; was = middles[k]!; places[k] = at; }
  letters.forEach((ch, k) => {
    if (ch === ' ') return;
    const s = small(places[k]!);
    const f = surfaceAt(wh, cam, places[k]!, l.on, l.ppi, centre);
    ctx.save();
    ctx.transform(f.ax * s, f.ay * s, f.bx * s, f.by * s, f.x, f.y);
    // (A name lies in its bar's side: it is not turned level, as other writing is in an upright frame.)
    // (And it is already set at the size it is to be seen at.)
    if (typeof CanvasRenderingContext2D !== 'undefined') CanvasRenderingContext2D.prototype.fillText.call(ctx, ch, 0, 0.5);
    else ctx.fillText(ch, 0, 0.5);
    ctx.restore();
  });
  ctx.restore();
}

/** A name to be written beside its bar. */
interface Beside { readonly arc: number; readonly mid: number; readonly o: number; readonly k: number; readonly text: string; readonly colour: RGBA }


/** Turned by hand, the half of the wheel that is farther from the viewer than its hub is shaded
 * toward the background, the more the farther (up to FAR_SHADE), and the nearer half is left
 * bright: what is behind is there, and does not draw the eye (the owner, 30 Dec 2026). Face-on,
 * and along the straight molecule, nothing is shaded. */
const FAR_SHADE = 0.6;
function farShade(wh: Wheel, cam: Camera, i: number): number {
  if (wh.k === 0 || (wh.yaw === 0 && wh.pitch === 0)) return 0;
  return FAR_SHADE * smoothstep(0.05, 0.6, -rimDepth(wh, cam, i, 0, 0) / wh.rho);
}

function paintPieces(ctx: CanvasRenderingContext2D, wh: Wheel, cam: Camera, pieces: readonly Piece[], pick: (q: Piece) => boolean, ground: string): void {
  ctx.save();
  for (const q of pieces) {
    if (!pick(q)) continue;
    const dim = farShade(wh, cam, (q.a + q.b) / 2);
    // (A patch is painted, and then the background's colour over it, as strongly as it is shaded.)
    const shaded = (): void => {
      ctx.fill();
      if (dim > 0.01) {
        ctx.fillStyle = ground;
        ctx.globalAlpha = q.alpha * dim;
        ctx.fill();
      }
    };
    ctx.globalAlpha = q.label || q.line ? q.alpha * (1 - dim * 0.8) : q.alpha;
    ctx.fillStyle = q.colour;
    if (q.label) {
      drawBarLabel(ctx, wh, cam, q.label, q.colour);
      continue;
    }
    ctx.beginPath();
    if (q.cap) {
      ctx.moveTo(...rimPoint(wh, cam, q.a, q.o0, q.k0));
      ctx.lineTo(...rimPoint(wh, cam, q.a, q.quad ? q.quad[0] : q.o1, q.quad ? q.quad[1] : q.k0));
      ctx.lineTo(...rimPoint(wh, cam, q.a, q.o1, q.k1));
      ctx.lineTo(...rimPoint(wh, cam, q.a, q.quad ? q.quad[2] : q.o0, q.quad ? q.quad[3] : q.k1));
      ctx.closePath();
      shaded();
      continue;
    }
    ctx.moveTo(...rimPoint(wh, cam, q.a, q.o0, q.k0));
    ctx.lineTo(...rimPoint(wh, cam, q.b, q.o0, q.k0));
    if (q.line) {
      ctx.strokeStyle = q.colour;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      continue;
    }
    ctx.lineTo(...rimPoint(wh, cam, q.b, q.o1, q.k1));
    ctx.lineTo(...rimPoint(wh, cam, q.a, q.o1, q.k1));
    ctx.closePath();
    shaded();
  }
  ctx.restore();
}

/** The window's top and bottom are kept for the controls: the title and the round buttons above,
 * the dock and the scale below. (What is used where the caller has not measured them.) */
/** How much higher than the middle of the free space the standing circle is, as a share of the window's height. */
const WHEEL_HIGHER = 0.1;
export const SAFE_TOP = 92;
export const SAFE_BOTTOM = 72;
/** Fitting, the molecule is not made shorter than this (its outer radius, px), nor the wheel smaller than this share of its usual size. */
const FIT_MIN_RADIUS = 16;
const FIT_MIN_WHEEL = 0.6;
const FIT_EDGE = 10;

const levelCache = new WeakMap<Sequence, { apart: [number, number]; together: [number, number] }>();
/** How many levels of genes a sequence has on each side of the molecule (above, below), and its other rings above. */
function geneLevels(seq: Sequence, byStrand: boolean): [number, number] {
  let c = levelCache.get(seq);
  if (!c) {
    const count = (apart: boolean): [number, number] => {
      const lanes = lanesOf(seq, apart);
      let up = 0;
      let down = 0;
      seq.genes.forEach((g, k) => {
        if (!apart || g.strand === 1) up = Math.max(up, (lanes[k] ?? 0) + 1);
        else down = Math.max(down, (lanes[k] ?? 0) + 1);
      });
      return [up + (seq.overlays?.length ?? 0), down];
    };
    levelCache.set(seq, (c = { apart: count(true), together: count(false) }));
  }
  return byStrand ? c.apart : c.together;
}

type Fitted = Pick<FrameInput, 'camera' | 'seq' | 'aminoAcids' | 'geneSides' | 'openPx'>;

/** How far all that is drawn with the straight molecule reaches above and below its axis at this
 * zoom, were the molecule that tall (px per ångström): its letters, the ruler's numbers, the
 * amino acids' rows, and every level of genes it has on each side. Reckoned as if the writing
 * were shown (so hiding it moves nothing) and from the whole sequence's genes (so travelling
 * along it moves nothing); it changes smoothly as things come and go with the zoom. */
function reach(input: Fitted, lv: Levels, pxPerAng: number): [number, number] {
  const p = input.camera.pxPerBp;
  const R = OUTER_RADIUS * pxPerAng;
  const thin = P_RADIUS * pxPerAng;
  // The molecule's own half-height: the atoms or the ladder, or the band of blocks.
  const Rg = lv.atoms > 0 ? R : Math.max(thin, lv.ladder * R);
  const clearW = clearOfRows(p, input.aminoAcids, input.openPx);
  const lift = (to: number, from: number, w: number): number => from + Math.max(0, to - from) * w;
  let up = lift(R + 14 + 3 * AMINO_ROW + 8 + 28, Rg + 28 + 12 * lv.atoms, clearW);
  let down = lift(R + 18 + 3 * AMINO_ROW + 8 + 18, Rg + 16 + 18 * lv.atoms, clearW);
  const genes = genesArrive(p);
  if (genes > 0) {
    const [above, below] = geneLevels(input.seq, input.geneSides === 'strand');
    const base = Rg + GENE_LIFT + genesBeyond(lv.atoms, clearW, R, Rg);
    if (above > 0) up = lift(base + above * (GENE_LANE + GENE_LEVEL_GAP) + 6, up, genes);
    if (below > 0) down = lift(base + below * (GENE_LANE + GENE_LEVEL_GAP) + 6, down, genes);
  }
  return [up, down];
}

/** The molecule's height, made less than the camera's where all that is drawn with it would not
 * otherwise fit in `room` px (but not below FIT_MIN_RADIUS, nor below the camera's own if that is less). */
function fittedHeight(input: Fitted, lv: Levels, room: number): number {
  const own = input.camera.pxPerAng;
  const sum = (pa: number): number => { const [u, d] = reach(input, lv, pa); return 2 * Math.max(u, d); };
  if (sum(own) <= room) return own;
  let lo = Math.min(own, FIT_MIN_RADIUS / OUTER_RADIUS);
  if (sum(lo) >= room) return lo;
  let hi = own;
  for (let k = 0; k < 24; k++) {
    const mid = (lo + hi) / 2;
    if (sum(mid) <= room) lo = mid;
    else hi = mid;
  }
  return lo;
}

/** How the picture is fitted to a window, so that nothing drawn reaches the top or the bottom of
 * the free space at any zoom, nor any edge when the whole wheel stands in it:
 * `scale` (1 or less): the whole picture is drawn that much smaller, as into a window that much
 * larger, when making the molecule shorter (drawFrame does that itself) is not enough, or the
 * wheel's genes would not fit round the smallest wheel allowed;
 * `wheelRadius`: the standing wheel's radius in the picture's own px, smaller than usual where
 * the wheel with its genes outside it would not fit.
 * The caller draws into width / scale by height / scale with the canvas scaled by `scale`, and
 * passes safeTop / scale, safeBottom / scale and this wheelRadius to drawFrame. */
export function fitFor(a: Fitted & { width: number; height: number; round: boolean; safeTop?: number; safeBottom?: number }): { scale: number; wheelRadius: number } {
  const { width: W, height: H } = a;
  const top = a.safeTop ?? SAFE_TOP;
  const room = Math.max(H * 0.35, H - top - (a.safeBottom ?? SAFE_BOTTOM));
  const p = a.camera.pxPerBp;
  const lv = levels(p);
  // The whole wheel: its rim (as thick as it may be), the genes outside it, and a little clear, within the free space and the window's width.
  const usual = wheelRadius(a.round ? Math.min(W, H) - 12 : W, H);
  const [above] = geneLevels(a.seq, a.geneSides === 'strand');
  const outside = above > 0 ? GENE_LIFT + above * (GENE_LANE + GENE_LEVEL_GAP) + 36 : 34; // (and the ruler's numbers beyond them)
  const circle = Math.min(W, H) - 12 - 2 * Math.abs(top + room / 2 - H / 2);
  const half = Math.max(40, Math.min(room, a.round ? circle : W) / 2 - FIT_EDGE);
  const thick = 1 + RIM_MAX / 2;
  let radius = Math.min(usual, (half - outside) / thick);
  let wheelScale = 1;
  const least = Math.min(usual, FIT_MIN_WHEEL * usual);
  if (radius < least) {
    radius = Math.min(least, (0.55 * half) / thick);
    wheelScale = Math.min(1, Math.max(0.2, (half - thick * radius) / outside));
  }
  const inPicture = radius / wheelScale;
  // Straight: with the molecule at its shortest, does it all fit top to bottom?
  const [u, d] = reach(a, lv, Math.min(a.camera.pxPerAng, FIT_MIN_RADIUS / OUTER_RADIUS));
  const straight = Math.min(1, room / (u + d));
  const bend = bendFor(p, a.seq.bases.length, inPicture);
  return { scale: straight + (wheelScale - straight) * bend, wheelRadius: inPicture };
}

/** Draws a frame. Upright, the same picture is turned a quarter, so that the molecule runs from
 * the top of the window to the bottom; and the standing wheel is turned in its own plane
 * (wheel.ts, `turn`). Every piece of writing is turned back about the place it is written at, so
 * that none is read sideways (the owner, 29 Dec 2026). */
export function drawFrame(ctx: CanvasRenderingContext2D, asked: FrameInput): FrameInfo {
  // (Where there is no canvas of the browser's, as in the tests, nothing is turned back.)
  const own = typeof CanvasRenderingContext2D === 'undefined' ? null : CanvasRenderingContext2D.prototype;
  const write = (how: 'fillText' | 'strokeText') => (text: string, x: number, y: number, most?: number): void => {
    if (!own) return;
    if (turnedBy === 0 && textScale === 1) {
      if (most === undefined) own[how].call(ctx, text, x, y);
      else own[how].call(ctx, text, x, y, most);
      return;
    }
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-turnedBy);
    ctx.scale(textScale, textScale);
    if (most === undefined) own[how].call(ctx, text, 0, 0);
    else own[how].call(ctx, text, 0, 0, most);
    ctx.restore();
  };
  ctx.save();
  if (asked.upright) {
    ctx.translate(asked.height, 0);
    ctx.rotate(Math.PI / 2);
  }
  if (own) {
    ctx.fillText = write('fillText');
    ctx.strokeText = write('strokeText');
  }
  turnedBy = asked.upright ? Math.PI / 2 : 0;
  try {
    return drawFrameLying(ctx, asked);
  } finally {
    turnedBy = 0;
    textScale = 1;
    if (own) {
      // (The context's own ways of writing are its prototype's again.)
      delete (ctx as { fillText?: unknown }).fillText;
      delete (ctx as { strokeText?: unknown }).strokeText;
    }
    ctx.restore();
  }
}

function drawFrameLying(ctx: CanvasRenderingContext2D, asked: FrameInput): FrameInfo {
  const { width: W, height: H, theme, round, seq } = asked;
  const p = asked.camera.pxPerBp;
  const lv = levels(p);
  const n = seq.bases.length;
  // Fitting. Lying straight, the molecule is put (top to bottom) so that all that is drawn with it
  // is in the middle of the free space between the controls, and is made shorter if that is
  // what it takes for it all to fit there. As the rim bends into the wheel the wheel takes over
  // (its own size fitted by fitFor), standing in the middle of the same free space.
  const safeTop = asked.safeTop ?? SAFE_TOP;
  const room = Math.max(H * 0.35, H - safeTop - (asked.safeBottom ?? SAFE_BOTTOM));
  const wheelR = asked.wheelRadius ?? wheelRadius(round ? Math.min(W, H) - 12 : W, H);
  const bent = bendFor(p, n, wheelR);
  const fitted = fittedHeight(asked, lv, room);
  const cam: Camera = { ...asked.camera, pxPerAng: fitted + (asked.camera.pxPerAng - fitted) * bent };
  const input: FrameInput = { ...asked, camera: cam };
  const [reachUp, reachDown] = reach(input, lv, cam.pxPerAng);
  // (The molecule is always in the middle of that space, and does not move as what is drawn
  // with it comes and goes: the owner, 29 Dec 2026. It is made shorter until the taller of
  // what is over it and what is under it fits its half, so nothing reaches the controls.)
  void reachUp; void reachDown;
  const midY = safeTop + room / 2;
  const pan = input.pan ?? { x: 0, y: 0 };
  // The window's edges in the picture's own co-ordinates, and how much of the picture may be in it.
  const away = Math.max(1 / 8, input.away ?? 1); // (under 1: the viewer has flown nearer, and the picture is drawn larger)
  const winTop = H / 2 + (-pan.y - H / 2) * away;
  const winBottom = H / 2 + (H - pan.y - H / 2) * away;
  const winLeft = W / 2 + (-pan.x - W / 2) * away;
  const reachW = (W + 2 * Math.abs(pan.x)) * away;
  const reachH = (H + 2 * Math.abs(pan.y)) * away;

  // Window: the round window clips to a circle (a full window uses the whole canvas).
  ctx.save();
  ctx.fillStyle = round ? theme.outside : theme.background;
  ctx.fillRect(0, 0, W, H);
  const radius = Math.min(W, H) / 2 - 6;
  if (round) {
    ctx.beginPath();
    ctx.arc(W / 2, H / 2, radius, 0, Math.PI * 2);
    ctx.fillStyle = theme.background;
    ctx.fill();
    ctx.clip();
  }
  ctx.translate(pan.x, pan.y);
  if (away !== 1) {
    ctx.translate(W / 2, H / 2);
    ctx.scale(1 / away, 1 / away);
    ctx.translate(-W / 2, -H / 2);
  }
  // (And where the whole picture is drawn smaller to fit the window, writing and the genes' bars
  // are not made smaller with it, down to three fifths.)
  textScale = Math.min(away, 1.5) / Math.max(0.6, Math.min(1, input.shrunk ?? 1));
  const halfChord = (y: number): number =>
    round ? Math.sqrt(Math.max(0, radius * radius - (y - H / 2) * (y - H / 2))) : W / 2;

  // Below the Atoms level the molecule is the rim of a wheel (wheel.ts): curved when zoomed
  // out, straight when zoomed in, and seen from the camera's direction either way.
  const visibleW = round ? Math.min(W, H) - 12 : W;
  // (The standing circle is a tenth of the window higher than the middle of the free space: clear
  // of the dock under it. The owner, 30 Dec 2026. Not upright, where up the window is along the picture.)
  const wheelHome = safeTop + room / 2 - (asked.upright ? 0 : WHEEL_HIGHER * H);
  const wh = wheelFor(cam, n, W, H, visibleW, midY, wheelR, wheelHome);
  const cy = wh.axisY;
  // The standing wheel is turned in its own plane, about its hub (wheel.ts, `turn`).
  if (wh.turn !== 0) {
    ctx.translate(wh.cx, wh.cy);
    ctx.rotate(wh.turn);
    ctx.translate(-wh.cx, -wh.cy);
    turnedBy += wh.turn;
  }
  const R = OUTER_RADIUS * cam.pxPerAng;
  // The rows of letters lie just clear of the molecule; when it is taller than the window they
  // stay in the window, near its top and bottom, over the molecule.
  // (The amino acids' rows lie beyond the letters', and come and go with them: the ruler and the
  // marks at the middle stand clear of whichever is outermost.)
  const aminoW = input.aminoAcids && input.labels ? smoothstep(AMINO_FADE[0], AMINO_FADE[1], p) * rowsBelowOpening(p, input.openPx) : 0;
  const aminoRows = (3 * AMINO_ROW + 8) * aminoW;
  // (What stands clear of the rows, the ruler's numbers and the genes, stays clear while they are
  // there and comes in slowly afterwards. A beam's foot leaves its row as the rows go.)
  const clearW = clearOfRows(p, input.aminoAcids, input.openPx);
  const footW = smoothstep(0, 0.45, aminoW);
  // (Flown nearer, the picture is seen larger just as it is: the rows stay where they are by the
  // molecule, and are not brought into what is then a smaller window.)
  let rowTop = away < 1 ? cy - R - 14 : Math.max(cy - R - 14, winTop + LETTER_MARGIN + aminoRows);
  let rowBottom = away < 1 ? cy + R + 18 : Math.min(cy + R + 18, winBottom - LETTER_MARGIN - aminoRows);
  // Moved toward an edge of the window until it leaves from between its rows, the molecule
  // goes on alone: the two rows of letters stay together at that edge, one beside the other,
  // each with its amino acids on its own outer side, and the molecule comes out beyond them
  // (the owner, 29 Dec 2026).
  if (away >= 1 && rowBottom - rowTop < ROWS_TOGETHER) {
    const bottomHeld = cy + R + 18 > winBottom - LETTER_MARGIN - aminoRows;
    const topHeld = cy - R - 14 < winTop + LETTER_MARGIN + aminoRows;
    if (bottomHeld && !topHeld) rowTop = rowBottom - ROWS_TOGETHER;
    else if (topHeld && !bottomHeld) rowBottom = rowTop + ROWS_TOGETHER;
  }
  const rowsOver = rowTop > cy - R - 13.5 || rowBottom < cy + R + 17.5;
  // How far the picture may be moved about the window. It is never moved right out of it (the
  // owner, 29 Dec 2026). Lying straight at the letters, the molecule may go up or down until it
  // has left the window from between its two rows of letters, which stay in the window and end
  // one beside the other at that edge; no farther. Otherwise some of it always stays in view.
  // (Sideways the straight molecule has no end; a wheel that is all in view keeps a part in the window.)
  const panBox = ((): FrameInfo['panBox'] => {
    const wide = 1.5 * W * Math.max(1, 1 / away);
    const tall = 1.2 * H * Math.max(1, 1 / away);
    // (The pan that brings the picture's height y to m px inside the window's bottom edge, or its top one.)
    const toBottom = (y: number, m: number): number => H / 2 - (y + m - H / 2) / away;
    const toTop = (y: number, m: number): number => (H / 2 - y + m) / away - H / 2;
    const yawNow = cam.yaw ?? 0;
    const lettered = lv.atoms > 0 && wh.k === 0 && away >= 1 && yawNow === 0;
    const keep = 48 * away;
    let minX = -wide, maxX = wide, minY: number, maxY: number;
    if (lettered) {
      // (As far as the molecule's edge just clear of the rows gathered at that edge: the
      // letters' two rows, and the amino acids' beyond them where they are shown.)
      maxY = toBottom(cy - R, LETTER_MARGIN + 10 - 26 * aminoW);
      minY = toTop(cy + R, LETTER_MARGIN + 6 - 22 * aminoW);
    } else if (wh.k > 0 && wh.rho <= 0.75 * Math.max(W, H)) {
      maxY = toBottom(wh.cy - wh.rho, keep);
      minY = toTop(wh.cy + wh.rho, keep);
      maxX = Math.min(wide, W / 2 - (wh.cx - wh.rho + keep - W / 2) / away);
      minX = Math.max(-wide, (W / 2 - (wh.cx + wh.rho) + keep) / away - W / 2);
    } else {
      const body = lv.atoms > 0 ? R : Math.max(12, Math.min(P_RADIUS * cam.pxPerAng, wh.rimMax));
      maxY = toBottom(cy - body, keep);
      minY = toTop(cy + body, keep);
    }
    // (Never so tight that the picture cannot be where it is put by default.)
    return { minX: Math.min(minX, 0), maxX: Math.max(maxX, 0), minY: Math.min(Math.max(minY, -tall), 0), maxY: Math.max(Math.min(maxY, tall), 0) };
  })();
  let blockBp = 1;
  let partHits: PartHit[] = [];
  // With the amino acids shown the genes come in sooner, while the rows are there, and float
  // clear of the rows: each gene's beam rises from the row it is read in. As the rows go the
  // genes settle toward the molecule, and their beams come down to the strand they are on.
  // (The genes come in as the atoms go, zooming out, and not before: the owner, 29 Dec 2026.)
  const earlyGenes = genesArrive(p);
  const hasGenes = seq.genes.length > 0 || (seq.overlays?.length ?? 0) > 0;
  const rowsFor = (Rg: number): GeneRows | null => aminoW > 0.001 || clearW > 0.001 || lv.atoms > 0.001
    ? { w: footW, lift: genesBeyond(lv.atoms, clearW, R, Rg), top: cy - rowTop, bottom: rowBottom - cy }
    : null;

  if (lv.atoms <= 0) {
    let [from, to] = rimRange(wh, cam, n, seq.circular, reachW, reachH);
    const Rb = Math.min(P_RADIUS * cam.pxPerAng, wh.rimMax);
    const turned = wh.yaw !== 0 || wh.pitch !== 0;
    // Swung round, what has gone past the viewer is not drawn (wheel.ts, notPast), and the far
    // side is followed until it leaves the window or is lost in the distance.
    if (turned && !(seq.circular && wh.k > 0 && to - from >= n - 1e-6)) {
      const far = rimFarReach(wh, cam, winLeft, winTop, winLeft + W * away, winBottom);
      // (Tipped to face the rim, both sides go away from the viewer alike, and meet at the far
      // side: each is followed as far, so that the ring has no gap there. What comes toward the
      // viewer and passes them is left out piece by piece, as before.)
      // (While the rim is still closing, a turn of it is longer than the sequence, which goes
      // round again: `far` is by the rim, to its foot, not by the sequence's length.)
      from = Math.min(from, cam.centre - far);
      to = Math.max(to, cam.centre + far);
    } else if (turned) {
      // All of it is in view, turned. While the rim is still closing, a whole turn of it is
      // longer than the sequence: the turn is drawn whole, the sequence going round again, so
      // that the ring has no gap at its far side (the owner, 29 Dec 2026).
      const half = (Math.PI * wh.rho) / p;
      from = Math.min(from, cam.centre - half);
      to = Math.max(to, cam.centre + half);
    }
    // (The ruler's numbers stand outside the amino acids' rows while those are there.)
    const Rr = Math.max(Rb, lv.ladder * R);
    // (And beyond the genes, which lie close to the rim, once the rows have gone.)
    const genesShown = hasGenes ? Math.max(lv.blocks, earlyGenes) : 0;
    const genesOut = seq.genes.length > 0 ? GENE_LIFT + geneLevels(seq, input.geneSides === 'strand')[0] * (GENE_LANE + GENE_LEVEL_GAP) * textScale + 2 : 0;
    // (Drawn first: its lines come down to the molecule's edge behind the genes' bars.)
    // (Its numbers stand outside the amino acids' rows while those are there, and outside the
    // genes' bars, which are lifted clear of the rows, once those are.)
    const rulerOut = Math.max(clearW * Math.max(0, cy - rowTop + 3 * AMINO_ROW + 6 - Rr), genesShown * ((rowsFor(Rr)?.lift ?? 0) + genesOut));
    drawRulerRim(ctx, input, wh, from, to, Rr, rulerOut, turned);
    drawEndsRim(ctx, input, wh, from, to, Math.max(Rb, lv.ladder * R));
    // The genes come in as the ladder of base pairs goes: none at the Base pairs or Atoms levels.
    const geneAlpha = Math.max(lv.blocks, earlyGenes);
    const showGenes = geneAlpha > 0.001 && hasGenes;
    const Rg = Math.max(Rb, lv.ladder * R);
    const rows = rowsFor(Rg);
    let besideGenes: (() => void) | null = null;
    // Straight, the molecule and its genes are drawn flat. Round the curved rim they are solid:
    // the molecule a hoop of square section, a gene a box, with a little depth to be seen
    // (wheel.ts, `seen`); they come in over the flat ones as the rim begins to curve (the owner,
    // 30 Dec 2026). Turned by hand they are solid at once.
    const solidW = turned ? 1 : smoothstep(0, 0.12, wh.bend);
    if (solidW < 1) {
      if (lv.blocks > 0.001) blockBp = drawBlocksRim(ctx, input, wh, from, to, lv.blocks, null);
      if (lv.ladder > 0.001) drawLadderRim(ctx, input, wh, from, to, lv.ladder);
      if (showGenes) besideGenes = drawGenesRim(ctx, input, wh, from, to, Rg, geneAlpha, null, true, rows);
    }
    if (solidW > 0.001) {
      // Turned, the pieces are painted from the farthest to the nearest, the genes' first and
      // then the rim's over them, and the genes' names last: a gene's bar is solid and hides a
      // gene behind it (the owner, 17 Dec 2026), but nothing stands in front of the rim: the
      // whole ring is always to be seen (the owner, 29 Dec 2026; a bar near the viewer was a
      // large dark box with the ring gone behind it).
      const pieces: Piece[] = [];
      if (lv.blocks > 0.001) blockBp = drawBlocksRim(ctx, input, wh, from, to, lv.blocks * solidW, pieces);
      if (showGenes) besideGenes = drawGenesRim(ctx, input, wh, from, to, Rg, geneAlpha * solidW, pieces, true, rows);
      pieces.sort((u, v) => u.z - v.z);
      const ladder = lv.ladder > 0.001 && solidW >= 1;
      if (ladder) drawLadderRim(ctx, input, wh, from, to, lv.ladder);
      // (By depth, the genes' bars and the rim together: a bar stands up from the rim as it is
      // seen, never before its own stretch of it, and inside a tipped ring it is in front of the
      // far side, which rises behind it. The owner's convention of 29 Dec 2026, evening.)
      // (And the names with them, each just over its own bar's side, so that what is nearer hides it.)
      paintPieces(ctx, wh, cam, pieces, () => true, theme.background);
    }
    if (seq.parts) {
      partHits = drawPartsRim(ctx, input, wh, from, to, Rb, 0, 0);
      if (turned) partHits = []; // a turned molecule is not clicked on for its parts; the bar at the top is
    }
    drawPointerRim(ctx, input, wh, Math.max(Rb, lv.ladder * R), 16);
    besideGenes?.();
    if (input.labels && wh.k === 0 && !turned) drawEndTags(ctx, input, rowTop, rowBottom, halfChord, false);
    // The amino acids' rows outlast the letters: here they are with the genes, each gene's own row marked.
    if (aminoW > 0.001 && !turned) drawAminoAcids(ctx, input, from, to, rowTop, rowBottom, aminoW, 0, halfChord, showGenes && seq.genes.length > 0 ? geneAlpha : 0, wh, cy);
  } else {
    // (Backed away, more of the molecule is in the window.)
    const from = xToBp(cam, W / 2 - (W / 2 + Math.abs(pan.x)) * Math.max(1, away), W) - 2;
    const to = xToBp(cam, W / 2 + (W / 2 + Math.abs(pan.x)) * Math.max(1, away), W) + 2;
    // Swung round, the ruler and the end tags follow the axis as it foreshortens, and are dropped
    // as the molecule nears end-on, where positions along it can no longer be told apart.
    // (The letters follow it too, and thin to the middle pair's: see drawLetters.)
    const yaw = cam.yaw ?? 0;
    const across = Math.abs(Math.cos(yaw));
    const flat = across >= 0.85 ? 1 : across <= 0.55 ? 0 : (across - 0.55) / 0.3;
    // Past a quarter turn the molecule is seen from behind: positions then run right to left.
    const behind = Math.cos(yaw) < 0;
    const flatInput: FrameInput = yaw === 0 ? input : { ...input, camera: { ...cam, pxPerBp: p * Math.max(across, 0.05) * (behind ? -1 : 1) } };
    const edgeA = xToBp(flatInput.camera, 0, W);
    const edgeB = xToBp(flatInput.camera, W, W);
    const flatFrom = yaw === 0 ? from : Math.min(edgeA, edgeB) - 2;
    const flatTo = yaw === 0 ? to : Math.max(edgeA, edgeB) + 2;
    if (flat > 0.5) {
      drawRuler(ctx, flatInput, flatFrom, flatTo, rowTop - aminoRows - 20);
      if (seq.linear || seq.parts) drawEnds(ctx, flatInput, flatFrom, flatTo, cy, R);
      if (seq.parts) drawParts(ctx, flatInput, flatFrom, flatTo, rowTop - aminoRows - 38, rowBottom + aminoRows + 22);
    }
    if (lv.atoms < 1) {
      // Fading between the ladder of base pairs and the atoms: the ladder is drawn through the
      // atoms' own positions (turned about the axis and swung as they are), under the atoms,
      // so the two pictures are one molecule and turn together.
      const sx = p / RISE;
      const sn = Math.sin(yaw);
      const cs = Math.cos(yaw);
      const swung = Math.abs(sn);
      const place = (t: TemplateAtom, bp: number): [number, number, number] => {
        const whole = Math.floor(bp);
        const ang = t.phi - (TWIST * (wrapIndex(whole, BP_PER_TURN) + (bp - whole)) - cam.roll);
        const along = (bp - cam.centre) * RISE + t.s;
        const out0 = t.r * Math.cos(ang);
        const depth = out0 * cs - along * sn;
        const q = 1 / Math.max(0.2, 1 - (depth / EYE_DISTANCE) * swung);
        return [W / 2 + (along * cs + out0 * sn) * sx * q, cy - t.r * Math.sin(ang) * cam.pxPerAng * q, depth];
      };
      const reach = swung > 1e-4
        ? Math.min((W / 2 + 60) / (sx * Math.max(Math.abs(cs), 1e-3)) / RISE, (END_ON_DEPTH + OUTER_RADIUS) / swung / RISE, 160)
        : Infinity;
      drawLadderRim(ctx, input, wh, Math.max(from, cam.centre - reach), Math.min(to, cam.centre + reach), 1 - lv.atoms, place);
    }
    drawAtoms(ctx, input, from, to, cy, lv.atoms);
    if (input.labels) {
      if (rowsOver) {
        // (Over the molecule, the letters stand on a band of the background's colour.)
        ctx.fillStyle = css(parseColour(theme.background), 0.72);
        ctx.fillRect(-Math.abs(pan.x) - 2, rowTop - 12 - aminoRows, reachW + 4, 24 + aminoRows);
        ctx.fillRect(-Math.abs(pan.x) - 2, rowBottom - 12, reachW + 4, 24 + aminoRows);
      }
      drawLetters(ctx, input, from, to, rowTop, rowBottom, lv.atoms, yaw);
    }
    // The genes, arriving among the atoms while the sequence's letters can still just be seen
    // (only with the amino acids shown, and only seen level and face-on).
    const genesHere = earlyGenes > 0.001 && hasGenes && yaw === 0 && wh.k === 0 && wh.yaw === 0 && wh.pitch === 0;
    const besideGenes = genesHere ? drawGenesRim(ctx, input, wh, from, to, R, earlyGenes, null, true, rowsFor(R)) : null;
    if (input.labels && aminoW > 0) drawAminoAcids(ctx, input, from, to, rowTop, rowBottom, aminoW, yaw, halfChord, genesHere && seq.genes.length > 0 ? earlyGenes : 0, null, cy);
    besideGenes?.();
    if (input.labels && flat > 0.5) drawEndTags(ctx, flatInput, rowTop, rowBottom, halfChord, behind);
    drawCentreMarks(ctx, input, rowTop - aminoRows - 10, rowBottom + aminoRows + 10);
  }
  if (wh.turn !== 0) {
    ctx.translate(wh.cx, wh.cy);
    ctx.rotate(-wh.turn);
    ctx.translate(-wh.cx, -wh.cy);
    turnedBy -= wh.turn;
  }
  textScale = 1;
  // The map of a file's sequences, at the top edge of the window at every zoom. Its pieces
  // come first, so they win a click.
  if (away !== 1) {
    ctx.translate(W / 2, H / 2);
    ctx.scale(away, away);
    ctx.translate(-W / 2, -H / 2);
  }
  ctx.translate(-pan.x, -pan.y);
  // An unknown base (N) has no atoms of its own to draw: where one is in view as atoms, say
  // what its grey shape is.
  if (input.labels && lv.atoms > 0.5) {
    const a = Math.floor(xToBp(cam, -pan.x, W));
    const b = Math.min(a + 400, Math.ceil(xToBp(cam, W - pan.x, W)));
    let unknown = false;
    for (let i = a; i <= b && !unknown; i++) unknown = baseAt(seq, i) === 'N';
    if (unknown) {
      ctx.font = '500 11.5px ui-sans-serif, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.globalAlpha = Math.min(1, (lv.atoms - 0.5) * 2);
      ctx.fillStyle = theme.gridLabel;
      ctx.fillText('N: a base that is not known. Its grey shape stands in for it (the atoms of an A·T pair), with no bonds between the two.', W / 2, H - 92);
      ctx.globalAlpha = 1;
    }
  }
  if (seq.parts && input.labels) partHits = [...drawPartBar(ctx, input, round, halfChord), ...partHits];

  ctx.restore();
  if (round) {
    ctx.beginPath();
    ctx.arc(W / 2, H / 2, radius, 0, Math.PI * 2);
    ctx.strokeStyle = theme.panelBorder;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  return {
    level: levelName(p), centreIndex: Math.round(cam.centre), stretch: stretch(lv.atoms <= 0 ? { ...cam, pxPerAng: Math.min(cam.pxPerAng, wh.rimMax / P_RADIUS) } : cam), blockBp, partHits,
    wheel: lv.atoms <= 0 && wh.k > 0 ? wh : null,
    panBox,
  };
}

// ---------------------------------------------------------------------------------------
// Base pairs: the two backbones through the phosphorus atoms, and a two-coloured rung for
// each pair (C1' to C1'), in space on the rim and drawn back to front.

function drawLadderRim(ctx: CanvasRenderingContext2D, input: FrameInput, wh: Wheel, from: number, to: number, alpha: number, placeAtom?: (t: TemplateAtom, bp: number) => [number, number, number]): void {
  const { camera: cam, theme, seq } = input;
  const p = cam.pxPerBp;
  // The ladder lies inside the rim's band, which is the box it fades into as the view widens:
  // no wider than the band (which is no thicker than the wheel allows), and at the middle of
  // its depth, so that seen from the wheel's edge the coils do not stand out of the box on one
  // side (the owner, 29 Dec 2026). (Fading into the atoms it is placed as the atoms are.)
  const sy = placeAtom ? cam.pxPerAng : Math.min(cam.pxPerAng, wh.rimMax / P_RADIUS);
  // (Face-on, depth is not seen, and is left alone; it goes to the middle of the band as soon as
  // the wheel is tipped at all, quickly enough that the coils are within the band's outline at
  // every angle on the way.)
  const faceOn = Math.cos(wh.pitch) * Math.cos(wh.yaw);
  const inBand = placeAtom ? 0 : P_RADIUS * sy * Math.min(1, 3 * Math.sqrt(Math.max(0, 1 - faceOn * faceOn)));
  const n = seq.bases.length;
  const lo = seq.circular ? Math.floor(from) : Math.max(Math.floor(from), 0);
  const hi = seq.circular ? Math.ceil(to) : Math.min(Math.ceil(to), n - 1);
  if (hi < lo) return;
  // The turn about the molecule's own axis is the camera's roll, which the rim's placing applies.
  // (Fading into the atoms, the caller places the points as the atoms are placed instead.)
  const at = placeAtom ?? ((t: TemplateAtom, bp: number): [number, number, number] => {
    const ang = t.phi - TWIST * (wrapIndex(Math.floor(bp), BP_PER_TURN) + (bp - Math.floor(bp)));
    return rimPlace(wh, cam, bp + t.s / RISE, t.r * Math.sin(ang) * sy, inBand - t.r * Math.cos(ang) * sy);
  });
  // Every stroke with its depth and colour slot (0–4 a nucleotide's bar, 5 backbone).
  const segs: number[] = []; // x0, y0, x1, y1, z, slot, set
  let zMin = Infinity;
  let zMax = -Infinity;
  // Going away, the molecule is drawn smaller, finer, fainter and in less detail, and at last
  // thins to nothing (wheel.ts, farFade), so that a long one closes on a point. Its strokes are
  // sorted into sets by how large they are drawn: 1 what is at its own size or larger (drawn as
  // it always was), then smaller and smaller, and last PASSING sets for what is going past the
  // viewer (thinning; wheel.ts, notPast). 0: not drawn.
  const FAR_SCALES = [1, 0.8, 0.64, 0.5, 0.4, 0.3, 0.22, 0.15, 0.1, 0.06, 0.04];
  const PASSING = 3;
  const SETS = FAR_SCALES.length + PASSING;
  const far = !placeAtom && (wh.yaw !== 0 || wh.pitch !== 0);
  const scaleAt = (i: number): number => (far ? rimScale(wh, cam, i) : 1);
  // (Each set is sorted by depth within itself when there is more than the first: far sets lie wholly behind near ones.)
  const zLow = new Float64Array(SETS + 1).fill(Infinity);
  const zHigh = new Float64Array(SETS + 1).fill(-Infinity);
  const shadeOf = (i: number, scale: number): number => {
    if (!far || (scale >= 0.9 && scale < 2)) return 1;
    if (scale >= 2) {
      const front = rimInFront(wh, cam, i);
      return front >= 0.999 ? 1 : front < 0.05 ? 0 : FAR_SCALES.length + 1 + Math.min(PASSING - 1, Math.floor((1 - front) * PASSING));
    }
    if (scale < FAR_GONE) return 0;
    let set = 1;
    while (set < FAR_SCALES.length && scale < (FAR_SCALES[set - 1]! + FAR_SCALES[set]!) / 2) set++;
    return set;
  };
  const add = (a: [number, number, number], b: [number, number, number], slot: number, shadeIn: number): void => {
    if (shadeIn <= 0) return;
    const z = (a[2] + b[2]) / 2;
    if (z < zMin) zMin = z;
    if (z > zMax) zMax = z;
    if (z < zLow[shadeIn]!) zLow[shadeIn] = z;
    if (z > zHigh[shadeIn]!) zHigh[shadeIn] = z;
    segs.push(a[0], a[1], b[0], b[1], z, slot, shadeIn);
  };
  // The two backbones are smooth cords through the phosphates: enough points that no bend shows.
  const steps = Math.max(3, Math.min(8, Math.ceil(p / 1.5)));
  // (Far off, a base pair is a pixel or less: fewer points to a turn of the cords there, and not every rung.)
  const scales = new Float32Array(hi - lo + 3);
  for (let i = lo - 1; i <= hi + 1; i++) scales[i - lo + 1] = scaleAt(i);
  for (const strand of [1, 2] as Strand[]) {
    const P = template('A', strand).atoms[0]!;
    let prev = at(P, lo - 1);
    for (let i = lo - 1; i <= hi; i++) {
      const scale = scales[i - lo + 1]!;
      const shadeIn = shadeOf(i + 0.5, scale);
      const fine = scale > 0.5 ? steps : scale > 0.2 ? Math.min(steps, 3) : Math.min(steps, 2);
      if (shadeIn <= 0) {
        prev = at(P, i + 1);
        continue;
      }
      for (let k = 1; k <= fine; k++) {
        const cur = at(P, i + k / fine);
        add(prev, cur, 5, shadeIn);
        prev = cur;
      }
    }
  }
  const c1 = (strand: Strand): TemplateAtom => template('A', strand).atoms[template('A', strand).index["C1'"]!]!;
  const c1a = c1(1);
  const c1b = c1(2);
  for (let i = lo; i <= hi; i++) {
    const b = baseAt(seq, i);
    if (b === null) continue;
    const scale = scales[i - lo + 1]!;
    const shadeIn = shadeOf(i, scale);
    if (shadeIn <= 0 || (scale < 0.3 && wrapIndex(i, scale < 0.12 ? 4 : 2) !== 0)) continue;
    const a = at(c1a, i);
    const c = at(c1b, i);
    // The pair: two rounded bars, one for each base in its colour, from its sugar's C1′ almost
    // to the middle, where a small gap is left for the hydrogen bonds between them.
    const part = (t: number): [number, number, number] => [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t, a[2] + (c[2] - a[2]) * t];
    add(a, part(0.5 - RUNG_GAP), NT_INDEX[b], shadeIn);
    add(part(0.5 + RUNG_GAP), c, NT_INDEX[complement(b)], shadeIn);
  }
  // (A set of paths for each: what is whole, what is being lost in the distance, what is going past.)
  const sets = SETS;
  const paths: Path2D[][] = Array.from({ length: BINS * sets }, () => Array.from({ length: 6 }, () => new Path2D()));
  const used = new Uint8Array(sets);
  let several = false;
  for (let k = 6; k < segs.length && !several; k += 7) several = segs[k] !== 1;
  for (let k = 0; k < segs.length; k += 7) {
    const lowest = several ? zLow[segs[k + 6]!]! : zMin;
    const span = Math.max(1e-6, (several ? zHigh[segs[k + 6]!]! : zMax) - lowest);
    const bin = Math.min(BINS - 1, Math.floor(((segs[k + 4]! - lowest) / span) * BINS));
    used[segs[k + 6]! - 1] = 1;
    const path = paths[bin + BINS * (segs[k + 6]! - 1)]![segs[k + 5]!]!;
    path.moveTo(segs[k]!, segs[k + 1]!);
    path.lineTo(segs[k + 2]!, segs[k + 3]!);
  }
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const rungWidth = Math.max(1.8, Math.min(p * 0.72, 4 * sy));
  const bbWidth = Math.max(2.2, Math.min(p * 0.8, 3 * sy));
  const backbone = parseColour(theme.backbone);
  const colours = [...(['A', 'C', 'G', 'T', 'N'] as Base[]).map((x) => parseColour(theme.nucleotides[x])), backbone];
  // From the back to the front; nearer pieces are a little thicker. Each piece is drawn as a
  // rounded rod: a darker body, its colour, and a thin light along it.
  // The farthest set first, and what is going past the viewer (the nearest) last.
  for (const set of [...Array.from({ length: FAR_SCALES.length }, (_, k) => FAR_SCALES.length - 1 - k), ...Array.from({ length: PASSING }, (_, k) => FAR_SCALES.length + k)]) for (let bin = 0; bin < BINS && used[set]; bin++) {
    const near = 0.78 + (0.44 * (bin + 0.5)) / BINS;
    // (What is far off is drawn as much finer as it is smaller, and dimmer as it goes.)
    const passing = set >= FAR_SCALES.length ? set - FAR_SCALES.length + 1 : 0;
    const small = passing ? 1 : FAR_SCALES[set]!;
    // (The mist thickens with the distance, evenly from one set to the next.)
    const misted = !several ? bin : passing ? BINS - 1 : set === 0 ? BINS / 2 + bin / 2 : (BINS / 2) * small - 0.5;
    ctx.globalAlpha = alpha * (passing ? 1 - (passing - 0.5) / PASSING : farFade(small) * (0.2 + 0.8 * smoothstep(0.07, 0.62, small)));
    for (const slot of [0, 1, 2, 3, 4, 5]) {
      const path = paths[bin + BINS * set]![slot]!;
      const w = Math.max(0.5, (slot === 5 ? bbWidth : rungWidth) * near * small);
      const c = colours[slot]!;
      ctx.lineWidth = w;
      // (A stroke too fine for its three layers is drawn in its own colour; at its full size, as it was.)
      ctx.strokeStyle = css(fogged(theme, small < 1 && w < 2.2 ? c : shade(c, -0.38), misted));
      ctx.stroke(path);
      if (w < 2.2) continue;
      ctx.lineWidth = w * 0.64;
      ctx.strokeStyle = css(fogged(theme, c, misted));
      ctx.stroke(path);
      ctx.lineWidth = Math.max(0.6, w * 0.2);
      ctx.strokeStyle = css(fogged(theme, shade(c, 0.4), misted));
      ctx.stroke(path);
    }
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------------------
// The layers below the Atoms level, placed on the rim (curved or straight). Outward from the
// rim's middle line is the upper strand's side.

/** The parts in a stretch of sequence (unwrapped indices), each with where it starts there:
 * round a circle, a part can come up once in each lap in view. */
function partsIn(seq: Sequence, from: number, to: number): { k: number; part: SequencePart; start: number }[] {
  const out: { k: number; part: SequencePart; start: number }[] = [];
  const parts = seq.parts;
  if (!parts) return out;
  const n = seq.bases.length;
  const lap0 = seq.circular ? Math.floor(from / n) : 0;
  const lap1 = seq.circular ? Math.floor(to / n) : 0;
  for (let lap = lap0; lap <= lap1; lap++) {
    for (let k = lap === lap0 ? Math.max(0, partIndexAt(seq, Math.max(from, lap * n))) : 0; k < parts.length; k++) {
      const part = parts[k]!;
      const start = part.start + lap * n;
      if (start > to) break;
      if (start + part.length >= from) out.push({ k, part, start });
    }
  }
  return out;
}

/** The ruler's marks for a stretch of sequence: each part numbered from its own 1. */
function rulerTicks(input: FrameInput, from: number, to: number, step: number, room: number): { index: number; label: number; origin: boolean }[] {
  const { camera: cam, seq } = input;
  const all: { index: number; label: number; origin: boolean }[] = [];
  if (seq.parts) {
    for (const { part, start } of partsIn(seq, from, to)) {
      if (part.length * Math.abs(cam.pxPerBp) < room) continue;
      for (const t of ticks(from - start, to - start, step, part.length, false)) all.push({ ...t, index: t.index + start });
    }
  } else all.push(...ticks(from, to, step, seq.bases.length, seq.circular));
  return all;
}

/** How much of a mark or a number (which is written at one size, however far off) is drawn at index i: all of it down to half size, none under a quarter. */
function marksAt(wh: Wheel, cam: Camera, i: number): number {
  return smoothstep(0.25, 0.5, rimScale(wh, cam, i));
}

/** The rim's section (out, back) as it is seen where the viewer is looking: `u` the way that is
 * up on the screen, `v` the way toward the viewer (face-on, or not `turned`: u is outward);
 * `Ck` how far back the middle of the rim's band is taken to be (its face when face-on, where
 * depth is not seen; the middle of its depth once tipped, as the ladder is); and `reach`, how
 * far the band of half-thickness `Rb` goes from that middle in a direction of the section. */
function sectionFrame(wh: Wheel, Rb: number, turned: boolean): { uo: number; uk: number; vo: number; vk: number; Ck: number; tip: number; edge: number; reach: (dO: number, dK: number) => number } {
  const eo = turnPoint(0, -1, 0, wh.yaw, wh.pitch);
  const ek = turnPoint(0, 0, -1, wh.yaw, wh.pitch);
  let uo = -eo[1];
  let uk = -ek[1];
  const uLen = Math.hypot(uo, uk);
  if (!turned || uLen < 1e-3) { uo = 1; uk = 0; } else { uo /= uLen; uk /= uLen; }
  let vo = -uk;
  let vk = uo;
  if (vo * eo[2] + vk * ek[2] < 0) { vo = -vo; vk = -vk; }
  const tipW = turned ? Math.min(1, 3 * Math.abs(ek[1])) : 0;
  // (How nearly from its very edge the wheel is seen: there its far half lies behind its near one.)
  const edge = turned ? smoothstep(0.9, 0.995, Math.abs(ek[1])) : 0;
  const Ck = Rb * tipW;
  return { uo, uk, vo, vk, Ck, tip: tipW, edge, reach: (dO, dK) => Rb * Math.abs(dO) + (dK < 0 ? Ck : 2 * Rb * tipW - Ck) * Math.abs(dK) };
}

/** The ruler round the rim, at every width (the owner, 29 Dec 2026): each mark a very thin
 * white line from the molecule's edge out to its number, `beyond` px out from the molecule's
 * surface (just outside where the genes' bars are). The molecule's band is `Rb` px thick each
 * way; turned, marks and numbers stand up from the rim as the genes' bars do (sectionFrame). */
function drawRulerRim(ctx: CanvasRenderingContext2D, input: FrameInput, wh: Wheel, from: number, to: number, Rb: number, beyond: number, turned: boolean): void {
  const { camera: cam, theme, seq } = input;
  const { uo, uk, Ck, edge, reach } = sectionFrame(wh, Rb, turned);
  const up = reach(uo, uk);
  // (It goes as the molecule curves, and is gone before the circle: the owner, 29 Dec 2026.)
  const stays = 1 - smoothstep(0.1, 0.55, wh.bend);
  if (stays < 0.01) return;
  const level: Level = { ck: Ck, tip: edge };
  const at = (i: number, t: number): [number, number] => {
    const g = levelAt(wh, cam, i, level);
    return rimPoint(wh, cam, i, uo * t * g, Ck + uk * t * g);
  };
  // (White on a dark ground; on a light one, the ruler's own colour.)
  const bg = parseColour(theme.background);
  const light = (0.299 * bg[0] + 0.587 * bg[1] + 0.114 * bg[2]) / (Math.max(bg[0], bg[1], bg[2]) > 1.5 ? 255 : 1) > 0.6;
  const hair = light ? theme.gridLabel : 'rgba(255, 255, 255, 0.7)';
  const step = niceStep(cam.pxPerBp, 90);
  ctx.save();
  ctx.lineWidth = 1;
  ctx.font = '11px ui-sans-serif, system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  // No two numbers are written over each other (the owner, 29 Dec 2026): seen at a slant the
  // marks close up, and there a number is left out wherever it would touch one already written.
  // The origin's is written first, then the others from the title's position outward, so the
  // ones kept are those nearest the viewer; a mark without its number is a shorter, fainter one.
  const written: [number, number, number, number][] = [];
  const cosT = Math.cos(turnedBy);
  const sinT = Math.sin(turnedBy);
  const marks = rulerTicks(input, from, to, step, 70).sort((u, v) => Number(v.origin) - Number(u.origin) || Math.abs(u.index - cam.centre) - Math.abs(v.index - cam.centre));
  for (const t of marks) {
    const i = t.origin ? t.index - 0.5 : t.index;
    // (A mark that has gone past the viewer is not drawn; far off, where the numbers would crowd on each other, they thin and go.)
    // (Tipped, the far half of a ring lies behind the near one as it is seen, and its marks
    // would stand among the near half's genes: only the near half is marked.)
    const seenHere = rimInFront(wh, cam, i) * marksAt(wh, cam, i) * nearHalf(wh, cam, i, edge);
    if (seenHere < 0.02) continue;
    const text = t.origin ? (seq.linear ? 'end · 1' : '1 · origin') : formatInt(t.label);
    const [lx, ly] = at(i, up + beyond + 22);
    const sideways = Math.sin(rimAngle(wh, cam, i)) * uo;
    const align = sideways > 0.3 ? 'left' : sideways < -0.3 ? 'right' : 'center';
    let room = true;
    if (input.labels) {
      // (As it is seen: the picture may be turned, and writing is level and at its own size.)
      const wide = ctx.measureText(text).width * textScale + 10 * textScale;
      const high = 15 * textScale;
      const sx = lx * cosT - ly * sinT + (align === 'left' ? wide / 2 : align === 'right' ? -wide / 2 : 0);
      const sy = lx * sinT + ly * cosT;
      const box: [number, number, number, number] = [sx - wide / 2, sy - high / 2, sx + wide / 2, sy + high / 2];
      room = !written.some((r) => box[0] < r[2] && r[0] < box[2] && box[1] < r[3] && r[1] < box[3]);
      if (room) written.push(box);
    }
    ctx.globalAlpha = stays * seenHere * (room ? 1 : 0.5);
    // A hair's breadth, from the molecule's edge out to the number: it passes behind the genes'
    // bars, and is not drawn over the molecule (the owner, 29 Dec 2026).
    ctx.strokeStyle = t.origin ? css(parseColour(theme.origin), 0.8) : hair;
    ctx.setLineDash(t.origin ? [4, 3] : []);
    ctx.lineWidth = 0.6 * textScale;
    ctx.beginPath();
    ctx.moveTo(...at(i, up));
    ctx.lineTo(...at(i, up + beyond + (room ? 12 : 6)));
    ctx.stroke();
    if (input.labels && room) {
      // Numbers stand upright, set off from the rim on the side they are on.
      ctx.textAlign = align;
      ctx.fillStyle = t.origin ? theme.origin : theme.gridLabel;
      ctx.fillText(text, lx, ly);
    }
  }
  ctx.restore();
}

function drawEndsRim(ctx: CanvasRenderingContext2D, input: FrameInput, wh: Wheel, from: number, to: number, Rb: number): void {
  const { camera: cam, theme, seq } = input;
  // Where a linear sequence's ends meet on the closed rim, and where each part of a file begins.
  const lap = Math.round(cam.centre / seq.bases.length) * seq.bases.length;
  const edges: number[] = seq.linear ? [lap - 0.5] : [];
  for (const { part, start } of partsIn(seq, from - 1, to + 1)) {
    if (part.length * cam.pxPerBp >= 3 && (seq.circular || start > 0)) edges.push(start - 0.5);
  }
  ctx.save();
  ctx.strokeStyle = theme.muted;
  ctx.lineWidth = 1.5;
  for (const edge of edges) {
    const seenHere = rimInFront(wh, cam, edge) * farFade(rimScale(wh, cam, edge));
    if (seenHere < 0.02) continue;
    ctx.globalAlpha = seenHere;
    const [x0, y0] = rimPoint(wh, cam, edge, -Rb * 1.35 - 3);
    const [x1, y1] = rimPoint(wh, cam, edge, Rb * 1.35 + 3);
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  }
  ctx.restore();
}

/** The band of colour blocks. Seen flat it is painted here; turned, its pieces go to `sink`. */
function drawBlocksRim(ctx: CanvasRenderingContext2D, input: FrameInput, wh: Wheel, from: number, to: number, alpha: number, sink: Piece[] | null): number {
  const { camera: cam, theme, seq, comp } = input;
  const p = cam.pxPerBp;
  const n = seq.bases.length;
  const N = niceStep(p, 3.5);
  const Rb = Math.min(P_RADIUS * cam.pxPerAng, wh.rimMax);
  const nts = (['A', 'C', 'G', 'T', 'N'] as Base[]).map((x) => parseColour(theme.nucleotides[x]));
  const lo = seq.circular ? from : Math.max(from, 0);
  const hi = seq.circular ? to : Math.min(to, n);
  const lap = 0.35 / p; // a hair of overlap, so no seams show between blocks
  // A piece of the rim between two positions, from (out0, back0) to (out1, back1) across it.
  const slab = (a: number, b: number, o0: number, k0: number, o1: number, k1: number, colour: string): void => {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.moveTo(...rimPoint(wh, cam, a - 0.5, o0, k0));
    ctx.lineTo(...rimPoint(wh, cam, b - 0.5 + lap, o0, k0));
    ctx.lineTo(...rimPoint(wh, cam, b - 0.5 + lap, o1, k1));
    ctx.lineTo(...rimPoint(wh, cam, a - 0.5, o1, k1));
    ctx.closePath();
    ctx.fill();
  };
  // Turned, the rim is a hoop as thick as it is wide: the face (the two strands, as face-on),
  // the same behind, and a tread outside and inside.
  const thick = 2 * Rb;
  const frame = sectionFrame(wh, Rb, !!sink);
  const level: Level = { ck: frame.Ck, tip: 0 }; // (no levelling now: the rim is seen as it is)
  ctx.save();
  ctx.globalAlpha = alpha;
  // Turned, a block far off is drawn small: there the blocks are of more base pairs each, so
  // that none is under a few px long as seen, however far the rim is followed; and at last
  // they thin and are lost in the distance (wheel.ts, farFade).
  for (let a = lo, guard = 0; a < hi && guard < 200_000; guard++) {
    const scale = sink ? rimScale(wh, cam, a + N / 2) : 1;
    const size = scale >= 1 ? N : Math.max(N, niceStep(p * scale, 2.4)); // (the same blocks down to about two thirds of their size)
    const b = Math.min((Math.floor(a / size + 1e-9) + 1) * size, hi);
    // (And what has gone past the viewer is not drawn.)
    const fade = sink ? farFade(scale) * rimInFront(wh, cam, (a + b) / 2 - 0.5) : 1;
    if (b > a && fade >= 0.02) drawBlock(a, b, fade);
    a = Math.max(b, a + 1e-6);
  }
  function drawBlock(a: number, b: number, fade: number): void {
    const [cA, cC, cG, cT, cN] = countRange(comp, a, b) as [number, number, number, number, number];
    const upper = weighted(nts, [cA, cC, cG, cT, cN]);
    const lower = weighted(nts, [cT, cG, cC, cA, cN]); // the complement, on the hub's side
    if (!sink) {
      slab(a, b, 0, 0, Rb, 0, css(upper));
      slab(a, b, -Rb, 0, 0, 0, css(lower));
      return;
    }
    const mid = (a + b) / 2 - 0.5;
    const add = (o0: number, k0: number, o1: number, k1: number, c: RGBA): void => {
      // (Seen from its edge the rim is as thick all the way across the window: see Level.)
      const g = levelAt(wh, cam, mid, level);
      sink.push({ z: rimDepth(wh, cam, mid, (o0 + o1) / 2, (k0 + k1) / 2), gene: false, alpha: alpha * fade, colour: css(c), a: a - 0.5, b: b - 0.5 + lap, o0: o0 * g, k0: level.ck + (k0 - level.ck) * g, o1: o1 * g, k1: level.ck + (k1 - level.ck) * g });
    };
    add(0, 0, Rb, 0, upper);
    add(-Rb, 0, 0, 0, lower);
    add(0, thick, Rb, thick, shade(upper, -0.3));
    add(-Rb, thick, 0, thick, shade(lower, -0.3));
    add(Rb, 0, Rb, thick, shade(upper, -0.16));
    add(-Rb, 0, -Rb, thick, shade(lower, -0.16));
  }
  ctx.restore();
  return N;
}

/** The pointer at the top of the wheel: the base pair read out in the title. */
function drawPointerRim(ctx: CanvasRenderingContext2D, input: FrameInput, wh: Wheel, Rb: number, clear: number): void {
  const { camera: cam, theme } = input;
  const half = 5 / cam.pxPerBp; // 5 px either way along the rim
  ctx.save();
  ctx.fillStyle = css(parseColour(theme.accent), 0.9);
  // The outer mark stands clear of genes drawn outside the rim.
  for (const [tip, base] of [[Rb + clear - 11, Rb + clear - 3], [-Rb - 5, -Rb - 13]] as const) {
    ctx.beginPath();
    ctx.moveTo(...rimPoint(wh, cam, cam.centre, tip));
    ctx.lineTo(...rimPoint(wh, cam, cam.centre - half, base));
    ctx.lineTo(...rimPoint(wh, cam, cam.centre + half, base));
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/** The amino acids' rows as the genes need them: how present they are (0…1), how much farther
 * out the genes float to clear them, and how far from the axis the letters' rows are above and below. */
interface GeneRows { readonly w: number; readonly lift: number; readonly top: number; readonly bottom: number }
/** The first row of amino acids is this far beyond the letters' row, and each next one AMINO_ROW farther. */
const AMINO_ROW_OFF = 1;

const pieceCache = new WeakMap<Sequence, CodingPiece[][]>();
function piecesOf(seq: Sequence): CodingPiece[][] {
  let c = pieceCache.get(seq);
  if (!c) pieceCache.set(seq, (c = seq.genes.map((g) => codingPieces(g, seq.bases.length))));
  return c;
}
/** The row (0, 1, 2 on its strand's side) that gene k is read in where index i is, or null where it is not read. */
function geneRowAt(seq: Sequence, k: number, i: number): 0 | 1 | 2 | null {
  const g = seq.genes[k];
  const pcs = piecesOf(seq)[k];
  if (!g || !pcs) return null;
  const n = seq.bases.length;
  for (const pc of pcs) {
    const lap = seq.circular ? Math.floor((i - pc.start) / n) : 0;
    const at = i - lap * n;
    if (at < pc.start || at >= pc.end) continue;
    // The codon of this piece that index is in (or the nearest whole one).
    const steps = Math.floor((g.strand === 1 ? at - pc.first : pc.first - at) / 3);
    const c = codonAt(seq, pc.first + g.strand * 3 * Math.max(0, steps) + lap * n, g.strand);
    if (c) return c.row;
  }
  return null;
}

/** The genes, as if thrown up from the molecule in light. Each floats a little way off the
 * surface of the stretch that codes for it, joined to that stretch by a faint beam: off the
 * outer side (strand I's) for a gene read along the sequence as given, off the inner side (the
 * complement's) for one read the other way. Where genes on the same side overlap they take
 * different levels (geneLanes), so each is whole and none hides another. A gene is see-through,
 * in its own colour with a brighter edge, and under the straight molecule and on the wheel
 * alike it is a bar of square section, so that it shows from every side. Seen flat they are
 * painted here (arrows, pointing the way each gene is read); turned, their pieces go to `sink`.
 *
 * Names. A name is written on its bar, on whichever of its sides is nearest the viewer,
 * following the rim and lying in that side, shrunk to fit: the gene's name and what it makes,
 * or its name alone. Where it cannot be read there (the bar too short, too thin as seen, or
 * too slanted) it is written level beside the bar instead, with a line to it. What is returned
 * writes those; it is to be called once everything else is painted. */
function drawGenesRim(ctx: CanvasRenderingContext2D, input: FrameInput, wh: Wheel, from: number, to: number, Rb: number, alpha: number, sink: Piece[] | null, beam = true, rows: GeneRows | null = null): () => void {
  const { camera: cam, theme, seq } = input;
  const p = cam.pxPerBp;
  const n = seq.bases.length;
  const spans = spansOf(seq);
  const byStrand = input.geneSides === 'strand';
  const lanes = lanesOf(seq, byStrand);
  const palette = theme.genes.map((c) => parseColour(c));
  // A bar is solid, and hides what is behind it; its colour is the gene's, quietened toward the
  // background (as it looked when it was see-through over it), so the molecule stays the brighter thing.
  const ground = parseColour(theme.background);
  const solid = (c: RGBA, share: number): string => css(mix(ground, c, share));
  // A name is written in black or in white, whichever reads better on its bar's colour (RGB
  // of 0 … 255; the bar's lightness as the eye weighs it).
  const inkOn = (c: RGBA, share: number): string => {
    const [r, g, b] = mix(ground, c, share);
    const top = Math.max(r, g, b) > 1.5 ? 255 : 1;
    return (0.299 * r + 0.587 * g + 0.114 * b) / top > 0.6 ? '#0b0d12' : '#ffffff';
  };
  // (Flown nearer or farther, a bar keeps its thickness on the screen, as writing keeps its size: textScale.)
  // (But not round the standing wheel, backed away from: there the bars grow smaller with the
  // circle, and a name goes when it can no longer be read. The owner, 29 Dec 2026.)
  const backed = Math.max(1, input.away ?? 1);
  const geneScale = textScale / (1 + wh.standing * (Math.min(backed, 1.5) - 1));
  const seenAt = 1 / (1 + wh.standing * (backed - 1)); // (how large a name set for the bar is seen)
  const LANE = GENE_LANE * geneScale;
  const GAP = GENE_LEVEL_GAP * geneScale;
  const half = LANE / 2;
  // The beams that tie a bar to the molecule are not there while the bars float over the amino
  // acids' rows: they come in as the bars come down to the molecule (the owner, 29 Dec 2026).
  const tied = 1 - clearOfRows(p, input.aminoAcids, input.openPx);
  // Turned, a bar keeps upright as it is seen, whatever way the wheel is tipped (the owner,
  // 29 Dec 2026: the bars used to tip with the wheel, lean forward, and then swing over to its
  // upper face). In the rim's section (out, back) `u` is the way that is up on the screen where
  // the viewer is looking, and `v` the way toward them: a bar stands off the rim along u, is as
  // tall along u and as deep along v, and has its name on the side toward the viewer. Forward
  // genes are over the rim as it is seen, reverse genes under it. Face-on, u is outward.
  const { Ck } = sectionFrame(wh, Rb, !!sink);
  const edge = 0; // (no levelling and no hiding of the far half now: see the swing below)
  // Turned by hand (the owner, 30 Dec 2026, the eighth point). Face-on a box stands off the
  // rim's edge, in the wheel's plane: 5′ boxes outside the circle, 3′ boxes inside, fronts flush
  // with the rim's front. Through most of a turn they stay so. Near edge-on (from 70° of the
  // way, done by 85°) they go quickly round the rim's corner to stand off its two faces
  // instead, in tight stacks flush with the rim's outer side (3′: its inner side): 5′ boxes off
  // whichever face is uppermost as it is seen, 3′ boxes off the other; and each box turns a
  // quarter as it goes, so that its name, which is on its side toward the viewer, is then on
  // what was its top. `swing` is how far that has gone.
  const frontN = turnPoint(0, 0, 1, wh.yaw, wh.pitch);
  const frontNear = frontN[2] >= 0;
  const frontUp = frontN[1] <= 1e-9;
  const swing = sink ? 1 - smoothstep(Math.cos((85 * Math.PI) / 180), Math.cos((70 * Math.PI) / 180), Math.abs(frontN[2])) : 0;
  const outSeen = turnPoint(0, -1, 0, wh.yaw, wh.pitch)[2]; // (how far outward is toward the viewer, and back)
  const backSeen = turnPoint(0, 0, -1, wh.yaw, wh.pitch)[2];

  const level: Level = { ck: Ck, tip: edge };
  const deep = sink ? LANE / 2 : 0;
  // Straight and level, with the molecule taller than the window, the genes stay in the
  // window, near its top and bottom (over the molecule), three levels deep.
  const pan = input.pan ?? { x: 0, y: 0 };
  const room = (side: 1 | -1): number => wh.k !== 0 || wh.pitch !== 0 ? Infinity
    : Math.max(60, (side > 0 ? wh.axisY + pan.y : input.height - wh.axisY - pan.y) - GENE_MARGIN - half - 2 * (LANE + GAP));
  const baseOf = (side: 1 | -1): number => Math.min(Rb + GENE_LIFT + (rows?.lift ?? 0), room(side));
  const outOf = (side: 1 | -1, lane: number): number => side * (baseOf(side) + lane * (LANE + GAP) + half);
  const stretchAt = (o: number): number => 1 + (wh.k === 0 ? 0 : o / wh.rho);
  const beside: Beside[] = [];
  const written = new Set<string>(); // (a name is not written twice in one view)
  // What is to be drawn: each gene in view. Genes under 2 px long are run together with their
  // neighbours on the same side into pieces about that long, in the mix of their colours (a
  // whole genome's genes are each a pixel or less, and thousands of them).
  // What is laid on the sequence: its genes, and after them each other overlay as a ring of
  // its own, outside the genes' outermost level.
  interface Thing { name: string; product?: string | undefined; strand: 1 | -1 | 0; start: number; end: number; side: 1 | -1; lane: number; colour: RGBA; ring: boolean; gene?: number }
  const things: Thing[] = seq.genes.map((g, k) => ({
    name: g.name, product: g.product, strand: g.strand, start: spans[k]!.start, end: spans[k]!.end,
    side: !byStrand || g.strand === 1 ? 1 : -1, lane: lanes[k] ?? 0, colour: palette[k % palette.length]!, ring: false, gene: k,
  }));
  const beyond = things.reduce((m, t) => (t.side === 1 ? Math.max(m, t.lane + 1) : m), 0);
  (seq.overlays ?? []).forEach((o, oi) => {
    const colour = o.colour ? parseColour(o.colour) : palette[(oi * 3 + 1) % palette.length]!;
    for (const f of o.features) things.push({ name: f.name, strand: f.strand, start: f.start, end: f.end, side: 1, lane: beyond + oi, colour, ring: true });
  });
  interface Item { a: number; b: number; colour: RGBA; thing: Thing | null; side: 1 | -1; lane: number }
  interface Run { a: number; b: number; sum: [number, number, number]; bp: number; side: 1 | -1; lane: number }
  const items: Item[] = [];
  // (Genes run together on their side's nearest level; each other overlay on its own ring.)
  const runs = new Map<string, Run>();
  const flush = (key: string): void => {
    const run = runs.get(key);
    if (!run) return;
    items.push({ a: run.a, b: run.b, colour: [run.sum[0] / run.bp, run.sum[1] / run.bp, run.sum[2] / run.bp, 1], thing: null, side: run.side, lane: run.lane });
    runs.delete(key);
  };
  things.forEach((g) => {
    const sp = g;
    if (!seq.circular && (sp.end < from - 1 || sp.start > to + 1)) return;
    const { side, colour } = g;
    const laps = seq.circular ? [Math.floor((from - sp.end) / n) + 1, Math.floor((to - sp.start) / n)] : [0, 0];
    for (let lap = laps[0]!; lap <= laps[1]!; lap++) {
      const a = Math.max(sp.start + lap * n, from);
      const b = Math.min(sp.end + lap * n, to);
      if (b <= a) continue;
      if ((b - a) * p >= 2) {
        items.push({ a, b, colour, thing: g, side, lane: g.lane });
        continue;
      }
      const key = g.ring ? `ring${g.lane}` : `side${side}`;
      let run = runs.get(key);
      if (run && (a < run.b - 1 / p || (a - run.b) * p > 1 || (run.b - run.a) * p >= 2)) {
        flush(key);
        run = undefined;
      }
      if (!run) {
        run = { a, b, sum: [0, 0, 0], bp: 0, side, lane: key.startsWith('ring') ? g.lane : 0 };
        runs.set(key, run);
      }
      run.b = Math.max(run.b, b);
      run.sum[0] += colour[0] * (b - a);
      run.sum[1] += colour[1] * (b - a);
      run.sum[2] += colour[2] * (b - a);
      run.bp += b - a;
    }
  });
  for (const key of [...runs.keys()]) flush(key);
  const glow = items.length <= 80;
  // The genes' names come in as the amino acids' letters go (the owner, 29 Dec 2026): the
  // letters keep their size until they have no room, and fade; then the names are written.
  // (The two overlap briefly: the names are fully written before the letters start to go, so
  // that for a moment both are read together; the owner, 29 Dec 2026.)
  // (And go again as the whole circle comes to fill the window: the owner, 29 Dec 2026.)
  // (They stay while the whole circle fills the window; backed away from it, they grow smaller
  // with their bars, and then fade: `read`, below. The owner, 29 Dec 2026, night.)
  const nameW = input.aminoAcids ? 1 - smoothstep(NAMES_ARRIVE[0], NAMES_ARRIVE[1], p) : 1;
  // A gene has one name on it: on the longest of its pieces in view.
  const longest = new Map<Thing, Item>();
  for (const it of items) {
    if (!it.thing) continue;
    const was = longest.get(it.thing);
    // (Of two, the one nearer the place looked at: while the rim is closing the sequence goes
    // round it more than once, and the far copy of a gene is not the one to name.)
    const off = (x: Item): number => Math.max(0, x.a - cam.centre, cam.centre - x.b);
    if (!was || off(it) < off(was) - 1e-6 || (Math.abs(off(it) - off(was)) <= 1e-6 && it.b - it.a > was.b - was.a)) longest.set(it.thing, it);
  }
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineJoin = 'round';
  for (const it of items) {
    const { a, b, colour, side } = it;
    const g = it.thing;
    const over = outOf(side, it.lane); // (where it floats over the rim's edge)
    const off = Math.abs(over) - Rb; // (how far the bar's middle is from the rim's surface)
    // (The box's middle, out and back; `uo, uk` the way it is thick, away from the rim; `vo, vk` toward the viewer.)
    const upFace = side > 0 === frontUp; // (this side's boxes stand off the front face, edge-on)
    const kFace = upFace ? 0 : 2 * Rb;
    const kAway = upFace ? -1 : 1;
    const first = Math.min(1, swing * 2);
    const second = Math.max(0, swing * 2 - 1);
    const ease = (t: number): number => t * t * (3 - 2 * t);
    const k0 = frontNear ? deep : 2 * Rb - deep;
    const k1 = kFace + kAway * off;
    const oc = !sink ? over : side * (Rb + off) + (side * (Rb - half) - side * (Rb + off)) * ease(second);
    const kMid = !sink ? 0 : k0 + (k1 - k0) * ease(first);
    const turn4 = (ease(swing) * Math.PI) / 2;
    const uo = side * Math.cos(turn4);
    const uk = sink ? kAway * Math.sin(turn4) : 0;
    let vo = -uk;
    let vk = uo;
    if (vo * outSeen + vk * backSeen < 0) { vo = -vo; vk = -vk; }
    const fO = oc + deep * vo; // (the middle of its side toward the viewer)
    const fK = kMid + deep * vk;
    const oLo = oc - half;
    const oHi = oc + half;
    // The beam runs from the molecule's surface (no beam when the gene is over the molecule) to
    // the side of the bar toward it. While the amino acids' rows are there, it starts instead
    // from the row the gene is read in. (Seen from the edge, bar and beam swing round the rim together.)
    const surface = side * Math.min(Rb, Math.abs(over) - half);
    let footOver = surface;
    if (rows && rows.w > 0.001 && g && g.gene !== undefined && g.strand === side) {
      const row = geneRowAt(seq, g.gene, (a + b) / 2);
      if (row !== null) {
        const from0 = side * Math.min((side > 0 ? rows.top : rows.bottom) + AMINO_ROW_OFF + (row + 1) * AMINO_ROW + (AMINO_ROW - 3) / 2, Math.abs(over) - half);
        footOver = surface + (from0 - surface) * rows.w;
      }
    }
    // (The beam, from the rim to the side of the box toward it: only while the box stands in the wheel's plane.)
    const foot = footOver;
    const footK = sink ? Math.min(2 * Rb, Math.max(0, kMid)) : 0;
    const inner = oc - uo * half;
    const innerK = kMid - uk * half;
    const ppi = p * stretchAt(oc); // px along the bar for each base pair
    const arc = (b - a) * ppi;
    // (What is far off and small keeps no name.)
    const names = !g || !g.name || !input.labels || nameW < 0.01 || longest.get(g) !== it || (sink && rimScale(wh, cam, (a + b) / 2 - 0.5) < 0.3) ? [] : [g.product && g.product !== g.name ? `${g.name} · ${g.product}` : g.name, g.name];
    // On the bar if it can be read there; otherwise beside it.
    // (Steady, the owner, 29 Dec 2026: which name and how large go by the gene's whole length,
    // not by how much of it is in view, so travelling along it changes neither; the size is not
    // rounded, so it changes evenly with the zoom; and the name sits at the middle of what is in
    // view, kept within the gene, so it slides and does not jump. `trim` px are kept clear at
    // the end the gene is read toward, for the arrow's head.)
    const writeOn = (sides: readonly Surface[], trim: number): BarLabel[] => {
      if (names.length === 0 || !g) return [];
      const lapOf = Math.floor((a - g.start) / n);
      const A = g.start + lapOf * n;
      const B = g.end + lapOf * n;
      const room = (B - A) * ppi * 0.94 - 6 - trim;
      // Where along the gene: as the gene goes by, its name goes across it. It is at the end
      // that comes into view first as that end arrives, crosses the bar as the bar crosses the
      // view, and is at the other end as that leaves (the owner, 29 Dec 2026: a long gene's name
      // used to wait in its middle). "The view" is the stretch across the window by the viewer.
      // On the wheel standing whole, every gene is all in view, and its name is in its middle.
      // (The owner, later the same day: the name stays in the middle of its bar for as long as
      // all of it can be seen there; when the middle is leaving the window the name stays at
      // the window's edge, sliding along the bar, until it comes to the bar's end. See `mid`.)
      const backedBy = Math.max(1 / 8, input.away ?? 1);
      // (Round a wheel turned by hand, what is "in view" is the half of it nearer the viewer:
      // seen from its edge, the stretch a quarter of the way round each side of its nearest
      // point. So a box coming round from behind has its name at its leading end at once, the
      // name stays in the middle while the middle is in front, and goes to the other end as the
      // box goes behind: the owner, 30 Dec 2026. Face-on and standing, all of it is in view.)
      const round = wh.k > 0 ? (2 * Math.PI * wh.rho) / p : Infinity;
      const edgeOn = wh.k > 0 ? 1 - Math.abs(frontN[2]) : 0;
      const nearestAt = edgeOn > 1e-3 ? Math.atan2(turnPoint(1, 0, 0, wh.yaw, wh.pitch)[2], -turnPoint(0, 1, 0, wh.yaw, wh.pitch)[2]) : 0;
      // (A third of the way round, not half: at the very sides the boxes are seen end-on, and a name there is not read.)
      const span = Math.min((input.width * backedBy) / p, round * (1 - (2 / 3) * edgeOn));
      const viewMid = cam.centre - ((input.pan?.x ?? 0) * backedBy) / p + (wh.k > 0 ? (edgeOn * nearestAt * wh.rho) / p : 0);
      const seenMid = Math.min(B, Math.max(A, Math.min(viewMid + span / 2, Math.max(viewMid - span / 2, (A + B) / 2)))) - 0.5;
      // Of the bar's sides, the one nearest the viewer (the owner, 17 Dec 2026): the name is
      // on that one, and on the bar, not beside it, wherever the bar is long enough for it.
      // The nearest side's is always at full strength; as another side comes level with it the
      // name comes up on that one too, so it passes from one to the other and does not jump.
      const ranked = sides.map((on) => ({ on, z: rimDepth(wh, cam, seenMid, on.o, on.k) })).sort((u, v) => v.z - u.z);
      const best = ranked[0];
      const fit = best && room >= 14 * geneScale ? fitOnBar(ctx, names, room, surfaceAt(wh, cam, seenMid, best.on, ppi), !!sink, geneScale) : null;
      if (!fit || !best) {
        // (A name is written on its bar or not at all: none stands off in space on a plate with
        // a line to its gene, as they did. The owner, 29 Dec 2026.)
        return [];
      }
      written.add(fit.text);
      ctx.font = geneFont(fit.size);
      // (A name is not drawn larger where its bar is nearer the viewer: see drawBarLabel.)
      // So half its length along the bar, in base pairs, is not the same everywhere: it is
      // taken where it is needed, at each end of the bar and of what is seen of it.
      const halfPx = ctx.measureText(fit.text).width / 2 + 3 * textScale;
      const halfAt = (i: number): number => halfPx / ppi / Math.max(1, rimLarger(wh, cam, i, best.on.o, best.on.k));
      const halfText = halfAt(seenMid);
      const lo = A - 0.5 + halfAt(A - 0.5) + (g.strand === -1 ? trim / ppi : 0);
      const hi = B - 0.5 - halfAt(B - 0.5) - (g.strand === 1 ? trim / ppi : 0);
      // (In the window: the middle of the bar, brought in from the window's edge by half the
      // name and a little; on the standing wheel, where all is in view, the middle.)
      const edge = halfText + 10 / ppi;
      const inView = Math.min(viewMid + span / 2 - edge, Math.max(viewMid - span / 2 + edge, (A + B) / 2 - 0.5));
      // (Round a turned wheel the name goes across its box as the box goes across the front: at
      // the box's leading end as that end comes round into view, and at its other end as that
      // leaves. Kept in the middle it was mostly round the bend while the box arrived.)
      // One rule everywhere (the owner, 30 Dec 2026): a name is in the middle of its box for as
      // long as the middle can be seen. As a box comes into view the name is at the end that
      // comes first, and slides to the middle as the box comes in; as the box leaves, the name
      // slides from the middle to the end that leaves last. "Can be seen" is found, not worked
      // out: places along the box are tried, and one is seen if it is in the window, on the
      // drawn part of a turned wheel, and not seen nearly end-on there (as at the wheel's sides). The name keeps to the
      // longest stretch of the box that is seen.
      const want = (A + B) / 2 - 0.5;
      const turned = wh.k > 0 && (wh.yaw !== 0 || wh.pitch !== 0);
      const on = best.on;
      const seenAtPlace = (i: number): boolean => {
        const [sx, sy, sz] = rimPlace(wh, cam, i, on.o, on.k);
        if (sx < 0 || sx > input.width || sy < 0 || sy > input.height) return false;
        if (!turned) return true;
        // (Not where the box itself is not drawn: gone past the viewer, or lost in the distance.
        // A name was left there with no box under it. The far side of the wheel counts as seen.)
        void sz;
        if (farFade(rimScale(wh, cam, i)) * rimInFront(wh, cam, i) < 0.5) return false;
        return surfaceAt(wh, cam, i, on, ppi).along >= 0.65 * rimLarger(wh, cam, i, on.o, on.k);
      };
      const TRIES = 32;
      const place = (s: number): number => A - 0.5 + ((B - A) * s) / TRIES;
      let runFrom = -1;
      let runTo = -1;
      for (let s = 0, start = -1; s <= TRIES + 1; s++) {
        const is = s <= TRIES && seenAtPlace(place(s));
        if (is && start < 0) start = s;
        if (!is && start >= 0) {
          if (s - 1 - start > runTo - runFrom || runFrom < 0) { runFrom = start; runTo = s - 1; }
          start = -1;
        }
      }
      // (Where the seen stretch begins and ends, between the places tried: found by halving.)
      const between = (inside: number, outside: number): number => {
        for (let r = 0; r < 7; r++) {
          const m = (inside + outside) / 2;
          if (seenAtPlace(m)) inside = m; else outside = m;
        }
        return inside;
      };
      let sticky = inView;
      if (runFrom >= 0) {
        const vLo = runFrom > 0 ? between(place(runFrom), place(runFrom - 1)) : place(0);
        const vHi = runTo < TRIES ? between(place(runTo), place(runTo + 1)) : place(TRIES);
        const edgeLo = halfAt(vLo) + 10 / ppi;
        const edgeHi = halfAt(vHi) + 10 / ppi;
        sticky = vHi - vLo < edgeLo + edgeHi ? (vLo + vHi) / 2 : Math.min(vHi - edgeHi, Math.max(vLo + edgeLo, want));
      } else if (turned) return [];
      const mid = lo > hi ? want : Math.min(hi, Math.max(lo, sticky));
      const second = ranked[1];
      const share = second ? smoothstep(-2, 2, best.z - second.z) : 1;
      // (Too small to read, it fades out.)
      // (And backed away from the standing circle until it is about half the window's size, it
      // has gone: between 1.3 and 1.7 times away. The owner, 30 Dec 2026.)
      const read = smoothstep(4.5, 6, (fit.size / geneScale) * seenAt) * (1 - smoothstep(1.3, 1.7, 1 + wh.standing * (backed - 1)));
      if (read < 0.02) return [];
      const out: BarLabel[] = [{ text: fit.text, size: fit.size, mid, on: best.on, ppi, share: nameW * read }];
      // (On one side only, the one facing the viewer: the owner, 30 Dec 2026. It used to come up on a
      // second side too as that came level with the first.)
      void second; void share;
      return out;
    };
    // Of two opposite sides of a box, the name is on the one that is toward the viewer at the
    // place where the name is: so it is always in the middle of the side that is seen, top to
    // bottom (the owner, 30 Dec 2026: round the far side of a turned wheel the box is seen from
    // within the ring, and its name, set on the side turned away, lay off the middle of the side
    // that is seen, and off its edge). The two change places only where the box is seen end-on,
    // at the wheel's sides, where no name is written.
    const write = (sides: readonly Surface[], trim: number): BarLabel[] => {
      if (sides.length < 2) return writeOn(sides, trim);
      for (const first of [writeOn(sides, trim), writeOn([sides[1]!], trim), writeOn([sides[0]!], trim)]) {
        const l = first[0];
        if (!l) continue;
        const toward = sides.map((on) => ({ on, z: rimDepth(wh, cam, l.mid, on.o, on.k) })).sort((u, v) => v.z - u.z)[0]!.on;
        if (toward === l.on) return first;
        const other = writeOn([toward], trim);
        return other.length > 0 ? other : first;
      }
      return [];
    };
    if (sink) {
      const steps = arc < 3 ? 1 : Math.min(96, Math.ceil(arc / 8));
      const len = Math.max(b - a, 1 / p);
      let nearest = -Infinity;
      for (let s = 0; s < steps; s++) {
        const i0 = a - 0.5 + (len * s) / steps;
        const i1 = a - 0.5 + (len * (s + 1)) / steps + (steps > 1 && s < steps - 1 ? 0.2 / p : 0);
        const mid = (i0 + i1) / 2;
        // (Going away, the bar thins with the rim and is lost in the distance with it.)
        const fade = farFade(rimScale(wh, cam, mid)) * rimInFront(wh, cam, mid) * nearHalf(wh, cam, mid, edge);
        if (fade < 0.02) continue;
        // (Level over the rim: see Level.)
        const lvl = levelAt(wh, cam, mid, level);
        const put = (q: Piece): void => {
          sink.push(lvl === 1 ? q : {
            ...q, o0: q.o0 * lvl, k0: Ck + (q.k0 - Ck) * lvl, o1: q.o1 * lvl, k1: Ck + (q.k1 - Ck) * lvl,
            ...(q.quad ? { quad: [q.quad[0] * lvl, Ck + (q.quad[1] - Ck) * lvl, q.quad[2] * lvl, Ck + (q.quad[3] - Ck) * lvl] as const } : {}),
          });
        };
        // The beam, from the molecule's surface up to the bar.
        if (beam && tied > 0.01 && swing < 0.99) put({ z: rimDepth(wh, cam, mid, (foot + inner) / 2, (footK + innerK) / 2), gene: true, alpha: alpha * fade * 0.1 * tied * (1 - swing), colour: css(colour), a: i0, b: i1, o0: foot, k0: footK, o1: inner, k1: innerK });
        // All four of its long sides, each at its own depth: those turned away are painted
        // first and are covered by the nearer ones, so none is ever missing, whichever way the
        // box is seen (the owner, 30 Dec 2026: only two were drawn, chosen for the place looked at).
        let zFace = -Infinity;
        let faceO = fO;
        let faceK = fK;
        for (const e of [-1, 1]) {
          const cO = oc + e * deep * vo;
          const cK = kMid + e * deep * vk;
          const z = rimDepth(wh, cam, mid, cO, cK);
          if (z > zFace) { zFace = z; faceO = cO; faceK = cK; }
          nearest = Math.max(nearest, z);
          put({ z, gene: true, alpha: alpha * fade, colour: solid(colour, 0.78), a: i0, b: i1, o0: cO - half * uo, k0: cK - half * uk, o1: cO + half * uo, k1: cK + half * uk });
          const tO = oc + e * half * uo;
          const tK = kMid + e * half * uk;
          const zT = rimDepth(wh, cam, mid, tO, tK);
          nearest = Math.max(nearest, zT);
          put({ z: zT, gene: true, alpha: alpha * fade, colour: solid(colour, 0.6), a: i0, b: i1, o0: tO - deep * vo, k0: tK - deep * vk, o1: tO + deep * vo, k1: tK + deep * vk });
        }
        // Its two ends, closed.
        for (const end of s === 0 ? (steps === 1 ? [i0, i1] : [i0]) : s === steps - 1 ? [i1] : []) {
          put({
            z: rimDepth(wh, cam, end, oc, kMid), gene: true, alpha: alpha * fade, colour: solid(colour, 0.68), a: end, b: end, cap: true,
            o0: oc - half * uo - deep * vo, k0: kMid - half * uk - deep * vk, quad: [oc + half * uo - deep * vo, kMid + half * uk - deep * vk, oc - half * uo + deep * vo, kMid - half * uk + deep * vk],
            o1: oc + half * uo + deep * vo, k1: kMid + half * uk + deep * vk,
          });
        }
        if (g) {
          // Its bright edges.
          const edge = css(shade(colour, 0.25));
          for (const e of [-1, 1]) put({ z: zFace + 0.2, gene: true, alpha: alpha * fade * 0.95, colour: edge, a: i0, b: i1, o0: faceO + e * half * uo, k0: faceK + e * half * uk, o1: faceO + e * half * uo, k1: faceK + e * half * uk, line: true });
        }
      }
      if (g) {
        const m = (a + b) / 2 - 0.5;
        // (Painted after the whole of its own bar, so no piece of the bar lies over it.)
        // The name is on one side of its box always, and goes with the box: the side that is
        // toward the viewer where they are looking, which is the box's front face-on and, once
        // the box has gone round the rim's corner, what was its top. So it changes sides once
        // in a quarter turn, with the box, and at no other time (the owner, 30 Dec 2026: it went
        // to whichever side was nearest, and so changed at 45° as well).
        const sidesOf: Surface[] = [{ o: oc + deep * vo, k: kMid + deep * vk, uo, uk, level }, { o: oc - deep * vo, k: kMid - deep * vk, uo, uk, level }];
        void m;
        for (const label of write(sidesOf, 0)) {
          const shown = nearHalf(wh, cam, label.mid, edge);
          // (Its depth is that of its own bar's nearest part, a hair nearer, so no part of its own bar
          // lies over it; whatever is in front of the bar is painted over the name too. Nothing is ever seen through a solid thing: the owner, 30 Dec 2026.)
          if (shown > 0.05) sink.push({ z: nearest + 0.5, gene: true, alpha: alpha * shown, colour: inkOn(colour, 0.78), a: label.mid, b: label.mid, o0: 0, k0: 0, o1: 0, k1: 0, label });
        }
      }
      continue;
    }
    // Seen flat. A line along the rim between two indices, `o` px outward, added to the path.
    const steps = Math.max(1, Math.min(72, Math.ceil(arc / 6)));
    const along = (i0: number, i1: number, o: number, start: boolean): void => {
      for (let s = 0; s <= steps; s++) {
        const [x, y] = rimPoint(wh, cam, i0 - 0.5 + ((i1 - i0) * s) / steps, o);
        if (start && s === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
    };
    // The beam.
    if (beam && tied > 0.01) {
      ctx.fillStyle = css(colour, 0.1 * tied);
      ctx.beginPath();
      along(a, b, foot, true);
      along(b, a, inner, false);
      ctx.closePath();
      ctx.fill();
    }
    if (arc < 3 || !g) {
      ctx.fillStyle = solid(colour, 0.6);
      ctx.beginPath();
      along(a, b, oHi, true);
      along(b, a, oLo, false);
      ctx.closePath();
      ctx.fill();
      continue;
    }
    if (beam && tied > 0.01) {
      ctx.strokeStyle = css(colour, 0.32 * tied);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(...rimPoint(wh, cam, a - 0.5, foot));
      ctx.lineTo(...rimPoint(wh, cam, a - 0.5, inner));
      ctx.moveTo(...rimPoint(wh, cam, b - 0.5, foot));
      ctx.lineTo(...rimPoint(wh, cam, b - 0.5, inner));
      ctx.stroke();
    }
    // (No line along the foot of the beam, where it meets the molecule or the gene's row: the
    // owner, 30 Dec 2026. The beam is only its faint curtain and its two ends.)
    // The gene: an arrow bent to the rim, its head at the end it is read toward (where that end is in view).
    const sp = g;
    const lap = Math.floor((a - sp.start) / n);
    const head = Math.min(9, arc * 0.4) / ppi;
    const headAtEnd = g.strand === 1 && b === sp.end + lap * n;
    const headAtStart = g.strand === -1 && a === sp.start + lap * n;
    const bodyA = headAtStart ? a + head : a;
    const bodyB = headAtEnd ? b - head : b;
    ctx.beginPath();
    along(bodyA, bodyB, oHi, true);
    if (headAtEnd) ctx.lineTo(...rimPoint(wh, cam, b - 0.5, oc));
    along(bodyB, bodyA, oLo, false);
    if (headAtStart) ctx.lineTo(...rimPoint(wh, cam, a - 0.5, oc));
    ctx.closePath();
    ctx.fillStyle = solid(colour, 0.62);
    ctx.fill();
    if (glow) {
      ctx.shadowColor = css(colour, 0.9);
      ctx.shadowBlur = 9;
    }
    ctx.strokeStyle = css(shade(colour, 0.25), 0.95);
    ctx.lineWidth = 1.25;
    ctx.stroke();
    ctx.shadowBlur = 0;
    for (const label of write([{ o: oc, k: 0, uo: 1, uk: 0 }], Math.min(9, (sp.end - sp.start) * ppi * 0.4))) drawBarLabel(ctx, wh, cam, label, inkOn(colour, 0.62));
  }
  ctx.restore();

  // The names beside their bars: the longest genes first, each where it runs into no other,
  // on a line leading away from the rim through its bar.
  return (): void => {
    if (beside.length === 0) return;
    const { width: W, height: H } = input;
    const ink = parseColour(theme.ink);
    const placed: [number, number, number, number][] = [];
    ctx.save();
    ctx.globalAlpha = alpha * nameW;
    // (The plate is sized for the writing as it is seen: writing keeps its size on the screen.)
    const ts = textScale;
    ctx.font = geneFont(LABEL_BESIDE);
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    beside.sort((u, v) => v.arc - u.arc);
    let tried = 0;
    for (const l of beside) {
      if (placed.length >= 48 || tried++ >= 400) break;
      if (written.has(l.text) || [...written].some((t) => t.startsWith(`${l.text} · `))) continue;
      const [px, py] = rimPoint(wh, cam, l.mid, l.o, l.k);
      if (px < -20 || px > W + 20 || py < -20 || py > H + 20) continue;
      const [qx, qy] = rimPoint(wh, cam, l.mid, 0, sink ? Rb : 0);
      const far = Math.hypot(px - qx, py - qy);
      const dx = far < 1.5 ? 0 : (px - qx) / far;
      const dy = far < 1.5 ? 1 : (py - qy) / far;
      const w = ctx.measureText(l.text).width * ts;
      for (const reach0 of [40, 58, 78, 100]) {
        const reach = reach0 * ts;
        const tx = px + dx * reach;
        const ty = py + dy * reach;
        const x0 = dx > 0.35 ? tx + 4 * ts : dx < -0.35 ? tx - 4 * ts - w : tx - w / 2;
        const yc = ty + (Math.abs(dx) > 0.35 ? 0 : dy * 9 * ts);
        const box: [number, number, number, number] = [x0 - 3 * ts, yc - 8 * ts, x0 + w + 3 * ts, yc + 8 * ts];
        if (box[0] < 4 || box[1] < 4 || box[2] > W - 4 || box[3] > H - 4) continue;
        if (placed.some((r) => box[0] < r[2] && r[0] < box[2] && box[1] < r[3] && r[1] < box[3])) continue;
        placed.push(box);
        written.add(l.text);
        ctx.strokeStyle = css(ink, 0.45);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(px + dx * 4, py + dy * 4);
        ctx.lineTo(tx, ty);
        ctx.stroke();
        ctx.fillStyle = css(l.colour);
        ctx.beginPath();
        ctx.arc(px + dx * 4, py + dy * 4, 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.textAlign = 'left';
        // (On a plate of the background's colour, so that it reads over whatever lies behind.)
        ctx.fillStyle = css(parseColour(theme.background), 0.82);
        ctx.beginPath();
        ctx.roundRect(box[0], box[1], box[2] - box[0], box[3] - box[1], 4);
        ctx.fill();
        ctx.fillStyle = theme.ink;
        ctx.fillText(l.text, x0, yc + 0.5);
        break;
      }
    }
    ctx.restore();
  };
}

function drawPartsRim(ctx: CanvasRenderingContext2D, input: FrameInput, wh: Wheel, from: number, to: number, Rb: number, deepIn: number, deepOut: number): PartHit[] {
  const { camera: cam, theme, seq } = input;
  const hits: PartHit[] = [];
  const here = partIndexAt(seq, Math.round(cam.centre));
  ctx.save();
  ctx.textBaseline = 'middle';
  for (const { k, part, start } of partsIn(seq, from, to)) {
    const a = Math.max(start, from);
    const b = Math.min(start + part.length, to);
    if (b <= a) continue;
    const a0 = rimAngle(wh, cam, a - 0.5);
    const a1 = rimAngle(wh, cam, b - 0.5);
    const arc = (b - a) * cam.pxPerBp;
    if (arc < 2) continue;
    if (wh.k > 0) hits.push({ index: k, x0: 0, y0: 0, x1: 0, y1: 0, rim: { a0, a1, rIn: wh.rho - Rb - deepIn - 22, rOut: wh.rho + Rb + deepOut + 56 } });
    else {
      // Straight: a box from its name down to its genes.
      const x0 = rimPoint(wh, cam, a - 0.5, 0)[0];
      const x1 = rimPoint(wh, cam, b - 0.5, 0)[0];
      hits.push({ index: k, x0: Math.min(x0, x1), y0: wh.axisY - Rb - 56, x1: Math.max(x0, x1), y1: wh.axisY + Rb + deepIn + 22 });
    }
    if (!input.labels) continue;
    ctx.font = `${k === here ? '600 ' : ''}11.5px ui-sans-serif, system-ui, sans-serif`;
    const full = `${part.name} · ${formatBp(part.length)}`;
    const text = ctx.measureText(full).width <= arc - 12 ? full : ctx.measureText(part.name).width <= arc - 12 ? part.name : '';
    if (!text) continue;
    const mid = (a + b) / 2 - 0.5;
    const seenHere = rimInFront(wh, cam, mid) * marksAt(wh, cam, mid);
    if (seenHere < 0.02) continue;
    ctx.globalAlpha = seenHere;
    const side = Math.sin(rimAngle(wh, cam, mid));
    const [x, y] = rimPoint(wh, cam, mid, Rb + 42 + deepOut);
    ctx.textAlign = side > 0.3 ? 'left' : side < -0.3 ? 'right' : 'center';
    ctx.fillStyle = k === here ? theme.ink : theme.gridLabel;
    ctx.fillText(text, x, y);
  }
  ctx.restore();
  return hits;
}

// ---------------------------------------------------------------------------------------
// Ruler: vertical grid lines at round positions, numbered above the molecule.

function drawRuler(ctx: CanvasRenderingContext2D, input: FrameInput, from: number, to: number, labelY: number): void {
  const { camera: cam, theme, seq, width: W, height: H } = input;
  const step = niceStep(Math.abs(cam.pxPerBp), 90);
  ctx.lineWidth = 1;
  ctx.font = '11px ui-sans-serif, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  const all = rulerTicks(input, from, to, step, 70);
  for (const t of all) {
    // A position's line runs through its base pair; the origin's line sits just before it.
    const x = Math.round(bpToX(cam, t.origin ? t.index - 0.5 : t.index, W)) + 0.5;
    ctx.strokeStyle = t.origin ? css(parseColour(theme.origin), 0.55) : theme.grid;
    ctx.setLineDash(t.origin ? [4, 4] : []);
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
    if (input.labels) {
      ctx.fillStyle = t.origin ? theme.origin : theme.gridLabel;
      ctx.fillText(t.origin ? (seq.linear ? 'end · 1' : '1 · origin') : formatInt(t.label), x, labelY);
    }
  }
  ctx.setLineDash([]);
}

function drawEnds(ctx: CanvasRenderingContext2D, input: FrameInput, from: number, to: number, cy: number, R: number): void {
  const { camera: cam, theme, seq, width: W } = input;
  ctx.strokeStyle = theme.muted;
  ctx.lineWidth = 1.5;
  const n = seq.bases.length;
  const lap = Math.floor(cam.centre / n) * n;
  const edges: number[] = seq.linear ? [lap - 0.5, lap + n - 0.5] : [];
  // Where each part begins (where parts are wide enough to tell apart).
  for (const { part, start } of partsIn(seq, from - 1, to + 1)) {
    if (part.length * Math.abs(cam.pxPerBp) >= 3 && (seq.circular || start > 0)) edges.push(start - 0.5);
  }
  for (const edge of edges) {
    const x = bpToX(cam, edge, W);
    if (x < -2 || x > W + 2) continue;
    ctx.beginPath();
    ctx.moveTo(x, cy - R * 1.1);
    ctx.lineTo(x, cy + R * 1.1);
    ctx.stroke();
  }
}

// ---------------------------------------------------------------------------------------
// Parts: the sequences of a file laid end to end. Each has its name and length above it
// where there is room, the one in the middle of the window in ink. Returns where each is,
// so a click can choose it.

function drawParts(ctx: CanvasRenderingContext2D, input: FrameInput, from: number, to: number, labelY: number, bottom: number): PartHit[] {
  const { camera: cam, theme, seq, width: W } = input;
  const hits: PartHit[] = [];
  const here = partIndexAt(seq, Math.round(cam.centre));
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  for (const { k, part, start } of partsIn(seq, from, to)) {
    const a = bpToX(cam, start - 0.5, W);
    const b = bpToX(cam, start + part.length - 0.5, W);
    const x0 = Math.max(Math.min(a, b), 0);
    const x1 = Math.min(Math.max(a, b), W);
    if (x1 - x0 < 2) continue;
    hits.push({ index: k, x0, y0: labelY - 14, x1, y1: bottom });
    if (!input.labels) continue;
    ctx.font = `${k === here ? '600 ' : ''}11.5px ui-sans-serif, system-ui, sans-serif`;
    const room = x1 - x0 - 12;
    const full = `${part.name} · ${formatBp(part.length)}`;
    const text = ctx.measureText(full).width <= room ? full : ctx.measureText(part.name).width <= room ? part.name : '';
    if (!text) continue;
    ctx.fillStyle = k === here ? theme.ink : theme.gridLabel;
    ctx.fillText(text, (x0 + x1) / 2, labelY);
  }
  ctx.restore();
  return hits;
}

// ---------------------------------------------------------------------------------------
// Colours.

/** A nucleotide's colour for one part and element, before fog. */
function atomColour(theme: Theme, base: Base, part: Part, element: Element): RGBA {
  // The whole nucleotide (its base, sugar and phosphate) is in its letter's colour: A, C, G
  // and T are each one colour wherever they are, and each half of a base pair matches the
  // letter beside it. The elements differ only a little in lightness, to keep the balls apart.
  void part;
  const nt = parseColour(theme.nucleotides[base]);
  return shade(nt, 0.4 * theme.elementShift * ELEMENT_SHIFT[ELEMENT_INDEX[element]]!);
}

/** Fades toward the background with depth (bin 0 at the back, BINS−1 at the front). */
function fogged(theme: Theme, c: RGBA, bin: number, bins = BINS): RGBA {
  const front = (bin + 0.5) / bins;
  return mix(parseColour(theme.background), c, 1 - theme.fog * (1 - front));
}

// ---------------------------------------------------------------------------------------
// Atoms: every atom of the Arnott B-DNA model, drawn back to front as a wireframe skeleton
// (the bonds) with round balls on its joints. Zooming stretches the skeleton (atom positions
// follow the width and height zooms separately) but never the balls: they stay round, sized
// by the smaller of the two scales, so a stretched molecule opens up to show its wireframe.

interface AtomItem { x: number; y: number; depth: number; r: number; a: number; sprite: CanvasImageSource }

/** The shading behind the balls: how strong the fill and its edge are, and how much lighter
 * and darker neighbouring base pairs are, so the line between them shows. */
const SHADE_FILL = 0.3;
const SHADE_EDGE = 0.5;
const SHADE_PAIR_STEP = 0.16;

/** Room left round each atom's centre by the shading's outline, Å (about an atom's real radius). */
const SHADE_ROOM = 1.5;

/** A flat-sided outline round a set of points (x0, y0, x1, y1 …), leaving `room` round each:
 * the convex hull of a six-sided ring of that radius about every point, counter-clockwise.
 * Flat sides and corners, where circles round each atom gave a lumpy edge. */
export function outline(points: readonly number[], room: number): number[] {
  const p: [number, number][] = [];
  for (let k = 0; k + 1 < points.length; k += 2) {
    for (let c = 0; c < 6; c++) {
      const a = (c * Math.PI) / 3;
      p.push([points[k]! + room * Math.cos(a), points[k + 1]! + room * Math.sin(a)]);
    }
  }
  if (p.length < 3) return [];
  p.sort((u, v) => u[0] - v[0] || u[1] - v[1]);
  const cross = (o: [number, number], u: [number, number], v: [number, number]): number =>
    (u[0] - o[0]) * (v[1] - o[1]) - (u[1] - o[1]) * (v[0] - o[0]);
  const hull: [number, number][] = [];
  for (const pt of p) {
    while (hull.length >= 2 && cross(hull[hull.length - 2]!, hull[hull.length - 1]!, pt) <= 0) hull.pop();
    hull.push(pt);
  }
  const lower = hull.length + 1;
  for (let k = p.length - 2; k >= 0; k--) {
    const pt = p[k]!;
    while (hull.length >= lower && cross(hull[hull.length - 2]!, hull[hull.length - 1]!, pt) <= 0) hull.pop();
    hull.push(pt);
  }
  hull.pop();
  return hull.flat();
}

function addPolygon(path: Path2D, xy: readonly number[]): void {
  if (xy.length < 6) return;
  path.moveTo(xy[0]!, xy[1]!);
  for (let k = 2; k < xy.length; k += 2) path.lineTo(xy[k]!, xy[k + 1]!);
  path.closePath();
}

/** Seen end-on, how far into the molecule is drawn (Å; about 32 base pairs) before it is lost in the distance. */
export const END_ON_DEPTH = 110;
/** Seen end-on, the eye's distance from the base pair in the middle (Å): far things are drawn smaller. */
const EYE_DISTANCE = 260;

/** How much of a base pair is drawn when the molecule is swung round (yaw), from where its
 * point on the axis lies: `ahead` Å toward the viewer from the pair in the middle (negative: beyond it).
 * Side-on (yaw 0) everything is drawn. End-on the pair in the middle is the nearest one drawn:
 * pairs nearer than it are cut away (fading over one pair's thickness, so that as the molecule
 * moves, pairs appear or disappear one at a time), and far ones fade into the distance. */
export function pairVisibility(ahead: number, yaw: number): number {
  const smooth = (u: number): number => { const t = u < 0 ? 0 : u > 1 ? 1 : u; return t * t * (3 - 2 * t); };
  // Nothing is cut away up to 30° of swing; from about 65° the cut is complete.
  const turned = smooth((Math.abs(Math.sin(yaw)) - 0.5) / 0.4);
  const cut = 1 - turned * smooth(ahead / RISE - 0.5);
  const far = 1 - smooth((-ahead - 0.55 * END_ON_DEPTH) / (0.45 * END_ON_DEPTH));
  return cut * far;
}

/** Pixels per Å for balls and line widths: the smaller of the two zoom scales, so balls
 * never distort and are never larger than in the true shape. */
export function ballScale(pxPerAngAlong: number, pxPerAngAcross: number): number {
  return Math.min(pxPerAngAlong, pxPerAngAcross);
}

function drawAtoms(ctx: CanvasRenderingContext2D, input: FrameInput, from: number, to: number, cy: number, alpha: number): void {
  const { camera: cam, theme, seq, sprites, width: W } = input;
  const p = cam.pxPerBp;
  const sx = p / RISE; // px per Å along the axis
  const sy = cam.pxPerAng; // px per Å across it
  const scale = ballScale(sx, sy); // px per Å for balls and lines (never stretched)
  // The swing about the upright axis.
  const yaw = cam.yaw ?? 0;
  const sn = Math.sin(yaw);
  const cs = Math.cos(yaw);
  const turned = Math.abs(sn);
  // Which base pairs: those across the window and, when swung, those within the depth drawn.
  let i0 = Math.floor(from);
  let i1 = Math.ceil(to);
  if (turned > 1e-4) {
    const across = (W / 2 + 60) / (sx * Math.max(Math.abs(cs), 1e-3)) / RISE;
    const reach = Math.min(across, (END_ON_DEPTH + OUTER_RADIUS) / turned / RISE, 160);
    i0 = Math.floor(cam.centre - reach);
    i1 = Math.ceil(cam.centre + reach);
  }
  // Depth runs from the far end of what is drawn to the near side of the molecule.
  const BINS = 8 + Math.round(16 * turned);
  const depthMin = -(OUTER_RADIUS + END_ON_DEPTH * turned);
  const depthMax = OUTER_RADIUS + RISE * turned;
  // The layers of depth go with the molecule, not with the window: swung round, an atom's depth
  // changes as the molecule travels, and with layers fixed in the window each bond kept
  // crossing from one layer to the next, where it is painted in another order among its
  // neighbours, so the sticks flashed and glittered as it moved (the owner, 30 Dec 2026). With
  // the layers' edges carried along, what is in a layer together stays together.
  const binWidth = (depthMax - depthMin) / BINS;
  const carried = cam.centre * RISE * sn;
  const firstBin = Math.floor((depthMin - carried) / binWidth);
  const depthBin = (depth: number): number => {
    const b = Math.floor((depth - carried) / binWidth) - firstBin;
    return b < 0 ? 0 : b >= BINS ? BINS - 1 : b;
  };

  // Sprites for every (nucleotide, part, element, depth bin) used this frame.
  const spriteCache = new Map<number, CanvasImageSource>();
  const size = Math.min(1, Math.max(ATOM_SIZE_MIN, input.atomSize));
  const solid = size >= ATOM_SIZE_SOLID;
  const radii = VDW_RADIUS.map((r) => r * size);
  const spriteFor = (base: Base, part: Part, el: Element, bin: number, odd: number): CanvasImageSource => {
    const key = (((NT_INDEX[base] * 3 + PART_INDEX[part]) * 4 + ELEMENT_INDEX[el]) * BINS + bin) * 2 + odd;
    let s = spriteCache.get(key);
    if (!s) {
      const c = atomColour(theme, base, part, el);
      s = sprites.ball(css(fogged(theme, solid ? shade(c, odd ? NEIGHBOUR_SHADE : -NEIGHBOUR_SHADE) : c, bin, BINS)));
      spriteCache.set(key, s);
    }
    return s;
  };

  const atomsByBin: AtomItem[][] = Array.from({ length: BINS }, () => []);
  const shapes: { body: Path2D; edge: Path2D; depth: number; a: number; fill: string; rim: string }[] = [];
  // Bond paths per bin and per colour (4 nucleotide colours, N, backbone) and H-bonds per bin.
  const bondPaths: Path2D[][] = Array.from({ length: BINS }, () => Array.from({ length: 6 }, () => new Path2D()));
  const hbondPaths: Path2D[] = Array.from({ length: BINS }, () => new Path2D());

  // Screen positions of each base pair's atoms (strand I and II), for bonds between pairs.
  // out: x, y, depth and the size of things at that depth (1 side-on; smaller with distance end-on).
  const pos = new Map<number, { s1: Float64Array; s2: Float64Array; b1: Nucleotide; b2: Nucleotide; whole: boolean }>();
  const placeAll = (t: readonly TemplateAtom[], i: number, out: Float64Array): void => {
    const rel = i - cam.centre;
    const turn = TWIST * wrapIndex(i, BP_PER_TURN) - cam.roll;
    for (let k = 0; k < t.length; k++) {
      const a = t[k]!;
      const ang = a.phi - turn;
      const along = rel * RISE + a.s; // Å along the axis from the middle
      const out0 = a.r * Math.cos(ang); // Å toward the viewer, side-on
      const depth = out0 * cs - along * sn;
      const q = 1 / (1 - (depth / EYE_DISTANCE) * turned);
      out[k * 4] = W / 2 + (along * cs + out0 * sn) * sx * q;
      out[k * 4 + 1] = cy - a.r * Math.sin(ang) * sy * q;
      out[k * 4 + 2] = depth;
      out[k * 4 + 3] = q;
    }
  };

  for (let i = i0; i <= i1; i++) {
    const b = baseAt(seq, i);
    if (b === null) continue;
    const n1: Nucleotide = b === 'N' ? 'A' : b;
    const n2: Nucleotide = complement(n1) as Nucleotide;
    const t1 = template(n1, 1);
    const t2 = template(n2, 2);
    const seen = turned > 1e-4 ? pairVisibility(-(i - cam.centre) * RISE * sn, yaw) : 1;
    if (seen < 0.02) continue;
    const whole = seen > 0.5; // bonds are drawn in batches, so a pair's skeleton is all or nothing
    const s1 = new Float64Array(t1.atoms.length * 4);
    const s2 = new Float64Array(t2.atoms.length * 4);
    placeAll(t1.atoms, i, s1);
    placeAll(t2.atoms, i, s2);
    pos.set(i, { s1, s2, b1: n1, b2: n2, whole });
    const shown1: Base = b;
    const shown2: Base = b === 'N' ? 'N' : n2;
    for (const [t, s, shown] of [[t1, s1, shown1], [t2, s2, shown2]] as const) {
      if (input.shading && size < 0.95) {
        // This nucleotide's shape as two flat-sided pieces: its base (a plate) and its sugar and
        // phosphate, each the outline drawn tight round its atoms with room for their real size.
        const body = new Path2D();
        const edge = new Path2D();
        const rim = Math.max(1, scale * 0.14);
        let sum = 0;
        let q = 0;
        const base: number[] = [];
        const back: number[] = [];
        for (let k = 0; k < t.atoms.length; k++) {
          (t.atoms[k]!.part === 'base' ? base : back).push(s[k * 4]!, s[k * 4 + 1]!);
          sum += s[k * 4 + 2]!;
          q += s[k * 4 + 3]!;
        }
        const room = SHADE_ROOM * scale * (q / t.atoms.length);
        for (const pts of [base, back]) {
          addPolygon(body, outline(pts, room));
          addPolygon(edge, outline(pts, room + rim));
        }
        const depth = sum / t.atoms.length;
        const tone = shade(mix(parseColour(theme.background), parseColour(theme.nucleotides[shown]), 0.6), wrapIndex(i, 2) ? SHADE_PAIR_STEP : -SHADE_PAIR_STEP);
        const bin = depthBin(depth);
        shapes.push({ body, edge, depth, a: seen, fill: css(fogged(theme, tone, bin, BINS)), rim: css(fogged(theme, shade(tone, -0.65), bin, BINS)) });
      }
      for (let k = 0; k < t.atoms.length; k++) {
        const a = t.atoms[k]!;
        const depth = s[k * 4 + 2]!;
        const bin = depthBin(depth);
        const r = radii[ELEMENT_INDEX[a.element]]!;
        atomsByBin[bin]!.push({
          x: s[k * 4]!, y: s[k * 4 + 1]!, depth, r: r * scale * s[k * 4 + 3]!, a: seen,
          sprite: spriteFor(shown, a.part, a.element, bin, wrapIndex(i, 2)),
        });
      }
      const colourSlot = (part: Part): number => (part === 'base' ? NT_INDEX[shown] : 5);
      if (whole) for (const [ka, kb] of t.bonds) {
        const a = t.atoms[ka]!;
        const bin = depthBin((s[ka * 4 + 2]! + s[kb * 4 + 2]!) / 2);
        const path = bondPaths[bin]![colourSlot(a.part === 'base' || t.atoms[kb]!.part === 'base' ? 'base' : 'sugar')]!;
        path.moveTo(s[ka * 4]!, s[ka * 4 + 1]!);
        path.lineTo(s[kb * 4]!, s[kb * 4 + 1]!);
      }
    }
    // Hydrogen bonds across the pair.
    if (b !== 'N' && whole) {
      for (const [an, bn] of hydrogenBonds(n1)) {
        const ka = t1.index[an]!;
        const kb = t2.index[bn]!;
        const bin = depthBin((s1[ka * 4 + 2]! + s2[kb * 4 + 2]!) / 2);
        hbondPaths[bin]!.moveTo(s1[ka * 4]!, s1[ka * 4 + 1]!);
        hbondPaths[bin]!.lineTo(s2[kb * 4]!, s2[kb * 4 + 1]!);
      }
    }
  }
  // Phosphodiester bonds between neighbouring nucleotides: O3' → next P.
  for (const [i, here] of pos) {
    for (const strand of [1, 2] as Strand[]) {
      const next = pos.get(i + NEXT_ON_STRAND[strand]);
      if (!next || !here.whole || !next.whole) continue;
      // The end of one part is not joined to the start of the next.
      if (seq.parts && partIndexAt(seq, i) !== partIndexAt(seq, i + NEXT_ON_STRAND[strand])) continue;
      const tHere = template(strand === 1 ? here.b1 : here.b2, strand);
      const tNext = template(strand === 1 ? next.b1 : next.b2, strand);
      const sHere = strand === 1 ? here.s1 : here.s2;
      const sNext = strand === 1 ? next.s1 : next.s2;
      const ka = tHere.index["O3'"]!;
      const kb = tNext.index.P!;
      const bin = depthBin((sHere[ka * 4 + 2]! + sNext[kb * 4 + 2]!) / 2);
      bondPaths[bin]![5]!.moveTo(sHere[ka * 4]!, sHere[ka * 4 + 1]!);
      bondPaths[bin]![5]!.lineTo(sNext[kb * 4]!, sNext[kb * 4 + 1]!);
    }
  }

  const bondColours: RGBA[] = [
    ...(['A', 'C', 'G', 'T', 'N'] as Base[]).map((b) => parseColour(theme.nucleotides[b])),
    mix(parseColour(theme.backbone), parseColour(theme.ink), 0.2),
  ];
  const hb = parseColour(theme.hbond);
  ctx.save();
  // The shading: each nucleotide's full shape, back to front, under the skeleton and the balls.
  shapes.sort((a, b) => a.depth - b.depth);
  for (const sh of shapes) {
    ctx.globalAlpha = alpha * sh.a * SHADE_EDGE;
    ctx.fillStyle = sh.rim;
    ctx.fill(sh.edge);
    ctx.globalAlpha = alpha * sh.a * SHADE_FILL;
    ctx.fillStyle = sh.fill;
    ctx.fill(sh.body);
  }
  ctx.globalAlpha = alpha;
  ctx.lineCap = 'round';
  // The wireframe: thin lines of constant width, whatever the stretch.
  const bondWidth = Math.min(3, Math.max(1, 0.2 * scale));
  for (let bin = 0; bin < BINS; bin++) {
    ctx.lineWidth = bondWidth;
    ctx.setLineDash([]);
    bondPaths[bin]!.forEach((path, slot) => {
      ctx.strokeStyle = css(fogged(theme, bondColours[slot]!, bin, BINS));
      ctx.stroke(path);
    });
    ctx.lineWidth = Math.max(0.6, bondWidth * 0.6);
    ctx.setLineDash([Math.max(1.5, scale * 0.25), Math.max(1.5, scale * 0.2)]);
    ctx.strokeStyle = css(fogged(theme, hb, bin, BINS), 1);
    ctx.stroke(hbondPaths[bin]!);
    ctx.setLineDash([]);
    const items = atomsByBin[bin]!;
    items.sort((a, b) => a.depth - b.depth);
    for (const it of items) {
      if (it.a < 1) ctx.globalAlpha = alpha * it.a;
      ctx.drawImage(it.sprite, it.x - it.r, it.y - it.r, it.r * 2, it.r * 2);
      if (it.a < 1) ctx.globalAlpha = alpha;
    }
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------------------
// Genes.

const laneCache = { apart: new WeakMap<Sequence, number[]>(), together: new WeakMap<Sequence, number[]>() };
function lanesOf(seq: Sequence, apart: boolean): number[] {
  const cache = apart ? laneCache.apart : laneCache.together;
  let l = cache.get(seq);
  if (!l) cache.set(seq, (l = apart ? frameLanes(seq) : geneLanes(seq, false)));
  return l;
}
/** A gene's level is its reading frame (the owner, 29 Dec 2026): on each side of the molecule the
 * genes are stacked close in three levels, one a frame, in the order of the amino acids' rows
 * (0 nearest the molecule), forward genes outside and reverse genes inside. Two genes of one
 * frame that overlap cannot both be on its level (one read inside another, as A* in A): the
 * longer keeps it, and the other goes on a level beyond the three. */
function frameLanes(seq: Sequence): number[] {
  const n = seq.bases.length;
  const spans = spansOf(seq);
  const lanes = new Array<number>(seq.genes.length).fill(0);
  const overlap = (a: Span, b: Span): boolean => (seq.circular ? [-n, 0, n] : [0]).some((d) => a.start < b.end + d && b.start + d < a.end);
  for (const strand of [1, -1] as const) {
    const taken: Span[][] = [];
    const own = seq.genes.map((g, k) => (g.strand === strand ? k : -1)).filter((k) => k >= 0)
      .sort((a, b) => spans[b]!.end - spans[b]!.start - (spans[a]!.end - spans[a]!.start));
    for (const k of own) {
      const sp = spans[k]!;
      const first = piecesOf(seq)[k]?.[0];
      const row = first ? geneRowAt(seq, k, Math.floor((first.start + first.end) / 2)) ?? 0 : 0;
      let lane: number = row;
      if ((taken[lane] ?? []).some((t) => overlap(t, sp))) {
        lane = 3;
        while ((taken[lane] ?? []).some((t) => overlap(t, sp))) lane++;
      }
      (taken[lane] ??= []).push(sp);
      lanes[k] = lane;
    }
  }
  return lanes;
}

const spanCache = new WeakMap<Sequence, Span[]>();
function spansOf(seq: Sequence): Span[] {
  let s = spanCache.get(seq);
  if (!s) spanCache.set(seq, (s = seq.genes.map((g) => geneSpan(g, seq.bases.length))));
  return s;
}

/** Widths for the bar of parts: each in proportion to the square root of its length (a
 * chromosome and a plasmid a thousand times shorter can both be seen), none narrower than
 * `least` while there is room, all together `total` wide. */
export function barWidths(lengths: readonly number[], total: number, least: number): number[] {
  const roots = lengths.map((l) => Math.sqrt(Math.max(1, l)));
  const sum = roots.reduce((a, b) => a + b, 0);
  let w = roots.map((r) => (r / sum) * total);
  if (least * lengths.length < total) {
    // Raise the narrow ones to the least, and take the difference from the rest in proportion.
    for (let pass = 0; pass < 8; pass++) {
      const small = w.filter((x) => x <= least).length;
      const rest = w.reduce((a, x) => a + (x > least ? x : 0), 0);
      const scale = (total - small * least) / rest;
      const next = w.map((x) => (x <= least ? least : x * scale));
      const settled = next.every((x, k) => Math.abs(x - w[k]!) < 1e-9);
      w = next;
      if (settled) break;
    }
  }
  return w;
}

/** The map of parts: every sequence of the file side by side in file order, the one in the
 * middle of the window lit, names where they fit. It keeps to the top edge of the window,
 * between the title and the buttons (under them when the window is narrow), clear of the molecule. */
function drawPartBar(ctx: CanvasRenderingContext2D, input: FrameInput, round: boolean, halfChord: (y: number) => number): PartHit[] {
  const { camera: cam, theme, seq, width: W } = input;
  const parts = seq.parts ?? [];
  const hits: PartHit[] = [];
  const H = 16;
  let y = 18;
  let total = Math.min(W - 2 * 360, 1100);
  if (round) {
    y = input.height / 2 - (Math.min(W, input.height) / 2 - 6) + 64;
    total = halfChord(y + H / 2) * 2 - 48;
  } else if (total < 260) {
    y = 124;
    total = W - 32;
  }
  if (total < 120 || parts.length < 2) return hits;
  const GAP = parts.length > total / 6 ? 0 : 2;
  const widths = barWidths(parts.map((p) => p.length), total, 14);
  const here = partIndexAt(seq, Math.round(cam.centre));
  const accent = parseColour(theme.accent);
  const plain = mix(parseColour(theme.background), parseColour(theme.ink), 0.26);
  ctx.save();
  ctx.font = '600 10.5px ui-sans-serif, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const font = (px: number): string => `600 ${px}px ui-sans-serif, system-ui, sans-serif`;
  // What every name begins with ("chr") is left off, where that leaves each something.
  let lead = parts[0]!.name;
  for (const q of parts) while (!q.name.startsWith(lead)) lead = lead.slice(0, -1);
  lead = lead.replace(/[0-9]+$/, '');
  if (parts.some((q) => q.name.length === lead.length)) lead = '';
  const short = parts.map((q) => q.name.slice(lead.length));
  const rowEnd = [-Infinity, -Infinity, -Infinity];
  let x = W / 2 - total / 2;
  parts.forEach((_part, k) => {
    const w = widths[k]!;
    const x0 = x;
    x += w;
    if (w - GAP < 0.5) return;
    ctx.fillStyle = css(k === here ? accent : shade(plain, k % 2 ? 0.12 : -0.12));
    ctx.beginPath();
    ctx.roundRect(x0, y, Math.max(0.5, w - GAP), H, Math.min(4, (w - GAP) / 2));
    ctx.fill();
    if (w >= 2) hits.push({ index: k, bar: true, x0, y0: y - 4, x1: x0 + w, y1: y + H + 4 });
    // Every piece is marked. Its name goes in its box at the size that fits (without what all
    // the names begin with: "chr"); a long name is cut short there; a box too narrow for any
    // of that has its name under it, on the first of three rows with room.
    const room = w - GAP - 5;
    const cx = x0 + (w - GAP) / 2;
    const name = short[k]!;
    let text = '';
    for (const px of [10.5, 9.5, 8.5]) {
      ctx.font = font(px);
      if (ctx.measureText(name).width <= room) { text = name; break; }
    }
    if (!text && room >= 26) {
      let cut = name.length - 1;
      while (cut > 2 && ctx.measureText(name.slice(0, cut) + '…').width > room) cut--;
      if (cut > 2 || ctx.measureText(name.slice(0, cut) + '…').width <= room) text = name.slice(0, cut).trimEnd() + '…';
    }
    if (text) {
      ctx.fillStyle = k === here ? theme.background : theme.ink;
      ctx.fillText(text, cx, y + H / 2 + 0.5);
    } else {
      ctx.font = font(8.5);
      const half = ctx.measureText(name).width / 2;
      let row = rowEnd.findIndex((end) => cx - half >= end + 3);
      if (row < 0) row = rowEnd.indexOf(Math.min(...rowEnd));
      rowEnd[row] = cx + half;
      const ty = y + H + 8 + row * 10;
      ctx.fillStyle = k === here ? theme.ink : theme.gridLabel;
      ctx.fillText(name, cx, ty);
      if (row > 0) {
        ctx.strokeStyle = css(parseColour(theme.ink), 0.25);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(Math.round(cx) + 0.5, y + H + 1);
        ctx.lineTo(Math.round(cx) + 0.5, ty - 5);
        ctx.stroke();
      }
    }
  });
  ctx.restore();
  return hits;
}

// ---------------------------------------------------------------------------------------
// Letters: strand I written 5'→3' above the molecule, strand II 3'→5' below it.

function drawLetters(
  ctx: CanvasRenderingContext2D, input: FrameInput, from: number, to: number, yTop: number, yBottom: number, alpha: number, yaw = 0,
): void {
  const { camera: cam, theme, seq, width: W } = input;
  const sn = Math.sin(yaw);
  const cs = Math.cos(yaw);
  const turned = Math.abs(sn);
  // Swung round, the letters stay with their base pairs and close up as the molecule
  // foreshortens. When they would run into each other (near end-on) they fade, leaving the
  // letters of the pair in the middle: the one arriving or leaving.
  const spacing = cam.pxPerBp * Math.abs(cs);
  // The letters keep one legible size as the view widens, for as long as they have room side by
  // side (the owner, 29 Dec 2026; they used to shrink with the zoom); as they fade out they are
  // no larger than fits.
  const size = Math.max(6, Math.min(LETTER_SIZE, spacing / LETTER_ROOM));
  const others = yaw === 0 ? 1 : spacing <= 5.5 ? 0 : spacing >= 8 ? 1 : (spacing - 5.5) / 2.5;
  const mid = Math.round(cam.centre);
  let lo = Math.floor(from);
  let hi = Math.ceil(to);
  if (yaw !== 0) {
    const reach = Math.min((W / 2 + 20) / Math.max(spacing, 0.5), 200);
    lo = Math.floor(cam.centre - reach);
    hi = Math.ceil(cam.centre + reach);
  }
  const font = (px: number): string => `600 ${px}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const pair = (i: number, a: number): void => {
    const b = baseAt(seq, i);
    if (b === null || a < 0.02) return;
    const along = (i - cam.centre) * RISE;
    const depth = -along * sn;
    const x = W / 2 + (along * cs * cam.pxPerBp) / RISE / (1 - (depth / EYE_DISTANCE) * turned);
    ctx.globalAlpha = alpha * a;
    ctx.fillStyle = theme.nucleotides[b];
    ctx.fillText(b, x, yTop);
    const c = complement(b);
    ctx.fillStyle = theme.nucleotides[c];
    ctx.fillText(c, x, yBottom);
  };
  ctx.font = font(size);
  if (others > 0) {
    for (let i = lo; i <= hi; i++) {
      if (i === mid && others < 1) continue;
      pair(i, yaw === 0 ? 1 : others * pairVisibility(-(i - cam.centre) * RISE * sn, yaw));
    }
  }
  if (others < 1) {
    // The pair in the middle, a little larger as the others go.
    ctx.font = font(size + (14 - size) * (1 - others));
    pair(mid, 1);
  }
  ctx.restore();
}

// Amino acids: what each codon would make, in the three frames of each strand. Three rows above
// strand I's letters and three below strand II's (read right to left as that strand is). One
// letter to a codon, in the letters' own face and size, at the codon's middle base and on a tint
// three base pairs wide, each amino acid in its own colour (theme.aminoAcids). Placed by the
// same rule as the letters, so the two stay in step at every zoom and swing. They outlast the
// letters as the view widens (AMINO_FADE). Every possible reading is written: it says nothing of
// whether anything is made there, except that:
//
// With the genes in view too (`genes`, their presence 0…1), the row each gene is read in is
// marked along the gene's length in the gene's colour, and the readings that are no gene's dim.

function drawAminoAcids(
  ctx: CanvasRenderingContext2D, input: FrameInput, from: number, to: number, yTop: number, yBottom: number, alpha: number, yaw: number,
  _halfChord: (y: number) => number, genes: number, wh: Wheel | null, axisY: number,
): void {
  if (alpha < 0.02) return;
  const { camera: cam, theme, seq, width: W } = input;
  const n = seq.bases.length;
  if (n < 3) return;
  const sn = Math.sin(yaw);
  const cs = Math.cos(yaw);
  const turned = Math.abs(sn);
  const spacing = cam.pxPerBp * Math.abs(cs);
  // (One legible size, as the sequence's letters: a codon is three base pairs wide.)
  const size = Math.max(6, Math.min(LETTER_SIZE, (3 * spacing) / LETTER_ROOM));
  // (Swung toward end-on the letters thin to the middle pair's; the amino acids go with the rest.)
  const others = yaw === 0 ? 1 : spacing <= 5.5 ? 0 : spacing >= 8 ? 1 : (spacing - 5.5) / 2.5;
  if (others <= 0) return;
  let lo = Math.floor(from) - 3;
  let hi = Math.ceil(to) + 3;
  if (yaw !== 0) {
    const reach = Math.min((W / 2 + 20) / Math.max(spacing, 0.5), 200);
    lo = Math.floor(cam.centre - reach) - 3;
    hi = Math.ceil(cam.centre + reach) + 3;
  }
  // Where base pair i (or a point between two) is across the window: the letters' own rule.
  const xAt = (i: number): number => {
    const along = (i - cam.centre) * RISE;
    return W / 2 + (along * cs * cam.pxPerBp) / RISE / (1 - ((-along * sn) / EYE_DISTANCE) * turned);
  };
  const rowY = (strand: 1 | -1, row: number): number =>
    strand === 1 ? yTop - AMINO_ROW_OFF - (row + 1) * AMINO_ROW : yBottom + AMINO_ROW_OFF + (row + 1) * AMINO_ROW;
  // Where the rim has begun to bend (zoomed out below the atoms), the rows bend with it: every
  // point is placed as the rim's own are, that far out from its middle line.
  const bent = wh !== null && wh.k !== 0 && yaw === 0 ? wh : null;
  const at = (i: number, y: number): [number, number] => (bent ? rimPoint(bent, cam, i, axisY - y) : [xAt(i), y]);
  const tall = AMINO_ROW - 3;
  // The codons that are a gene's own, in view: where each begins, and the gene's colour.
  const own = new Map<number, RGBA>();
  const key = (i: number, strand: 1 | -1): number => (i - lo + 8) * 2 + (strand === 1 ? 0 : 1);
  if (genes > 0.01 && yaw === 0) {
    const palette = theme.genes.map((c) => parseColour(c));
    const all = piecesOf(seq);
    seq.genes.forEach((g, k) => {
      for (const pc of all[k] ?? []) {
        const laps = seq.circular ? [Math.floor((lo - pc.end) / n) + 1, Math.floor((hi - pc.start) / n)] : [0, 0];
        for (let lap = laps[0]!; lap <= laps[1]!; lap++) {
          const a = pc.start + lap * n;
          const b = pc.end + lap * n;
          const f = pc.first + lap * n;
          if (g.strand === 1) {
            for (let c = f + 3 * Math.max(0, Math.ceil((lo - f) / 3)); c + 3 <= b && c <= hi; c += 3) own.set(key(c, 1), palette[k % palette.length]!);
          } else {
            for (let c = f - 3 * Math.max(0, Math.ceil((f - hi) / 3)); c - 2 >= a && c >= lo; c -= 3) own.set(key(c, -1), palette[k % palette.length]!);
          }
        }
      }
    });
  }
  const dim = seq.genes.length > 0 && yaw === 0 ? 1 - 0.55 * genes : 1;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `600 ${size}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  for (const strand of [1, -1] as const) {
    for (let i = lo; i <= hi; i++) {
      const codon = codonAt(seq, i, strand);
      if (codon === null) continue;
      const aa = codon.aa;
      const y = rowY(strand, codon.row);
      const mid = i + strand; // the codon's middle base
      const a = alpha * others * (yaw === 0 ? 1 : pairVisibility(-(mid - cam.centre) * RISE * sn, yaw));
      if (a < 0.02) continue;
      const colour = theme.aminoAcids[aa] ?? theme.muted;
      const gene = own.get(key(i, strand));
      const shown = gene ? a : a * dim;
      if (bent) {
        // Bent: the cell is a four-cornered patch of the rim, and the letter leans as the rim does there.
        const patch = (y0: number, y1: number, inset: number): void => {
          ctx.beginPath();
          ctx.moveTo(...at(mid - 1.5 + inset, y0));
          ctx.lineTo(...at(mid + 1.5 - inset, y0));
          ctx.lineTo(...at(mid + 1.5 - inset, y1));
          ctx.lineTo(...at(mid - 1.5 + inset, y1));
          ctx.closePath();
          ctx.fill();
        };
        if (gene) {
          ctx.globalAlpha = a * genes;
          ctx.fillStyle = css(gene, 0.3);
          patch(y - tall / 2, y + tall / 2, -0.02);
          ctx.fillStyle = css(shade(gene, 0.25), 0.9);
          patch(y - tall / 2 - 1, y - tall / 2 + 0.5, -0.02);
          patch(y + tall / 2 - 0.5, y + tall / 2 + 1, -0.02);
        }
        ctx.globalAlpha = shown * (aa === '*' ? 0.3 : 0.15) * (gene ? 1 - genes : 1);
        ctx.fillStyle = colour;
        patch(y - tall / 2, y + tall / 2, 1 / cam.pxPerBp);
        const [x, yy] = at(mid, y + 0.5);
        ctx.save();
        ctx.translate(x, yy);
        ctx.rotate(rimAngle(bent, cam, mid));
        ctx.globalAlpha = shown;
        ctx.fillText(aa, 0, 0);
        ctx.restore();
        continue;
      }
      const x0 = xAt(mid - 1.5);
      const x1 = xAt(mid + 1.5);
      const left = Math.min(x0, x1);
      const wide = Math.abs(x1 - x0);
      if (gene) {
        // A gene's own codon: its cell joined to its neighbours' in the gene's colour, edged above and below.
        ctx.globalAlpha = a * genes;
        ctx.fillStyle = css(gene, 0.3);
        ctx.fillRect(left, y - tall / 2, wide + 0.5, tall);
        ctx.fillStyle = css(shade(gene, 0.25), 0.9);
        ctx.fillRect(left, y - tall / 2 - 1, wide + 0.5, 1.5);
        ctx.fillRect(left, y + tall / 2 - 0.5, wide + 0.5, 1.5);
      }
      ctx.globalAlpha = shown * (aa === '*' ? 0.3 : 0.15) * (gene ? 1 - genes : 1);
      ctx.fillStyle = colour;
      ctx.beginPath();
      ctx.roundRect(left + 1, y - tall / 2, Math.max(wide - 2, 1), tall, Math.min(4, Math.max(wide - 2, 1) / 2));
      ctx.fill();
      ctx.globalAlpha = shown;
      ctx.fillText(aa, xAt(mid), y + 0.5);
    }
  }
  // (The rows are not numbered +1 … −3 at their ends, as they were: the owner, 29 Dec 2026. Round
  // a circle whose length is not a multiple of three the numbers change places at the origin, and
  // the small tags lay over the letters. A gene's own row is marked by its colour instead.)
  ctx.restore();
}

/** 5′ and 3′ at each end of each strand's row, inside the window. */
function drawEndTags(ctx: CanvasRenderingContext2D, input: FrameInput, yTop: number, yBottom: number, halfChord: (y: number) => number, behind = false): void {
  const { theme, width: W } = input;
  ctx.save();
  ctx.font = '600 12px ui-sans-serif, system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  const tag = (text: string, x: number, y: number): void => {
    const w = ctx.measureText(text).width + 10;
    ctx.fillStyle = theme.background;
    ctx.strokeStyle = theme.panelBorder;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y - 9, w, 18, 9);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = theme.ink;
    ctx.textAlign = 'center';
    ctx.fillText(text, x, y + 0.5);
  };
  // Seen from behind, the ends change sides.
  const rows = behind ? [[yTop, '3′', '5′'], [yBottom, '5′', '3′']] as const : [[yTop, '5′', '3′'], [yBottom, '3′', '5′']] as const;
  for (const [y, left, right] of rows) {
    const h = Math.min(halfChord(y), W / 2) - 22;
    if (h < 40) continue;
    tag(left, W / 2 - h, y);
    tag(right, W / 2 + h, y);
  }
  ctx.restore();
}

/** Two small marks above and below the molecule at the middle: the base pair read out in the title box. */
function drawCentreMarks(ctx: CanvasRenderingContext2D, input: FrameInput, yTop: number, yBottom: number): void {
  const { theme, width: W } = input;
  ctx.save();
  ctx.fillStyle = css(parseColour(theme.accent), 0.8);
  const x = W / 2;
  ctx.beginPath();
  ctx.moveTo(x - 5, yTop - 6);
  ctx.lineTo(x + 5, yTop - 6);
  ctx.lineTo(x, yTop);
  ctx.closePath();
  ctx.moveTo(x - 5, yBottom + 6);
  ctx.lineTo(x + 5, yBottom + 6);
  ctx.lineTo(x, yBottom);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
