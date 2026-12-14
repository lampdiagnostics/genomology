// The viewer's renderer: drawFrame(ctx, input) draws one frame. Pure apart from the canvas
// context (and the sprite source passed in): every frame is a function of the camera, the
// sequence, the theme and the window, with no animation state kept between frames.

import { bpToX, stretch, xToBp, type Camera } from './camera';
import { css, mix, parseColour, shade, weighted, type RGBA } from './colour';
import {
  BP_PER_TURN, NEXT_ON_STRAND, OUTER_RADIUS, P_RADIUS, RISE, TWIST,
  hydrogenBonds, template, type Element, type Nucleotide, type Part, type Strand, type TemplateAtom,
} from './helix';
import { levelName, levels, type LevelName } from './lod';
import {
  baseAt, complement, countRange, geneLanes, geneSpan, partIndexAt, wrapIndex,
  type Base, type Composition, type Part as SequencePart, type Sequence, type Span,
} from './sequence';
import type { Theme } from './theme';
import { formatBp, formatInt, niceStep, ticks } from './ticks';
import { rimAngle, rimDepth, rimPlace, rimPoint, rimRange, turnPoint, wheelFor, type Wheel, type WheelView } from './wheel';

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
  /** How far the viewer has flown sideways and up or down from the middle: the picture is
   * moved this many px across the window (and what comes into the window is drawn). */
  readonly pan?: { readonly x: number; readonly y: number };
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
  readonly wheel: (WheelView & { readonly cx: number; readonly cy: number; readonly standing: number; readonly rimMax: number }) | null;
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
const GENE_LANE = 18;
/** How far off the molecule's surface the nearest level of genes floats, px, and the gap between levels. */
const GENE_LIFT = 46;
const GENE_LEVEL_GAP = 4;
/** How far inside the window's top and bottom the letters, and the genes, are kept when the molecule is taller than the window. */
const LETTER_MARGIN = 118;
const GENE_MARGIN = 44;

/** A flat piece of a turned molecule (or a name written on one), to be painted in order of
 * depth, the farthest first: a four-cornered patch between positions a and b along the rim,
 * from (o0, k0) to (o1, k1) across it (px outward, px behind the face). */
interface Piece {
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
}

/** The typeface of the genes' names: a narrow, even-stroked one that stays readable small,
 * bent round a rim and seen at a slant (Barlow Semi Condensed, carried with the app; the
 * others stand in until it has loaded, or for letters it lacks). */
export const GENE_FONT = '"Barlow Semi Condensed", "Avenir Next Condensed", "Arial Narrow", ui-sans-serif, system-ui, sans-serif';
const geneFont = (size: number): string => `600 ${size}px ${GENE_FONT}`;
/** A name on a bar is set at up to LABEL_MAX px, shrunk to fit down to LABEL_MIN, and must
 * be seen at least LABEL_SEEN px tall and not squeezed along to under half its width;
 * otherwise it is written beside the bar instead. */
const LABEL_MAX = 13;
const LABEL_MIN = 9.5;
const LABEL_SEEN = 8;
const LABEL_BESIDE = 12;

/** A side of a bar to write on: its face (at `o` px outward, `k` px behind the rim's face,
 * across which outward varies) or a tread (across which depth varies). */
interface Surface { readonly o: number; readonly k: number; readonly face: boolean }
interface BarLabel { readonly text: string; readonly size: number; readonly mid: number; readonly on: Surface; readonly ppi: number }

/** How that side lies on the screen at index i: where, and the screen vectors of one px
 * along the bar and one px across it, turned so that writing reads left to right, the right way up. */
function surfaceAt(wh: Wheel, cam: Camera, i: number, on: Surface, ppi: number, like?: { rev: boolean; flip: boolean }): { x: number; y: number; ax: number; ay: number; bx: number; by: number; rev: boolean; flip: boolean; along: number; tall: number } {
  const d = 1.5 / ppi;
  const [x, y] = rimPoint(wh, cam, i, on.o, on.k);
  const p0 = rimPoint(wh, cam, i - d, on.o, on.k);
  const p1 = rimPoint(wh, cam, i + d, on.o, on.k);
  const q0 = on.face ? rimPoint(wh, cam, i, on.o + 3, on.k) : rimPoint(wh, cam, i, on.o, on.k - 3);
  const q1 = on.face ? rimPoint(wh, cam, i, on.o - 3, on.k) : rimPoint(wh, cam, i, on.o, on.k + 3);
  let ax = (p1[0] - p0[0]) / 3;
  let ay = (p1[1] - p0[1]) / 3;
  let bx = (q1[0] - q0[0]) / 6;
  let by = (q1[1] - q0[1]) / 6;
  const rev = like ? like.rev : ax < 0;
  if (rev) { ax = -ax; ay = -ay; bx = -bx; by = -by; }
  const flip = like ? like.flip : ax * by - ay * bx < 0;
  if (flip) { bx = -bx; by = -by; }
  const along = Math.hypot(ax, ay);
  return { x, y, ax, ay, bx, by, rev, flip, along, tall: along < 1e-6 ? 0 : Math.abs(ax * by - ay * bx) / along };
}

/** The first of `texts` that can be set on a bar with `room` px along it, and the size to set it at. */
function fitOnBar(ctx: CanvasRenderingContext2D, texts: readonly string[], room: number, at: { along: number; tall: number }): { text: string; size: number } | null {
  if (at.along < 0.5 || at.tall <= 0) return null;
  const least = Math.max(LABEL_MIN, LABEL_SEEN / at.tall);
  if (least > LABEL_MAX) return null;
  ctx.font = geneFont(LABEL_MAX);
  for (const text of texts) {
    const w = ctx.measureText(text).width;
    const size = Math.min(LABEL_MAX, (LABEL_MAX * room) / Math.max(w, 1));
    if (size >= least) return { text, size: Math.round(size * 2) / 2 };
  }
  return null;
}

/** Writes a name on a bar, letter by letter, each lying in the bar's side where it is: the
 * writing follows the rim's curve and is foreshortened with the bar. */
function drawBarLabel(ctx: CanvasRenderingContext2D, wh: Wheel, cam: Camera, l: BarLabel, colour: string): void {
  const centre = surfaceAt(wh, cam, l.mid, l.on, l.ppi);
  ctx.font = geneFont(l.size);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.fillStyle = colour;
  const letters = Array.from(l.text);
  const widths = letters.map((ch) => ctx.measureText(ch).width);
  let x = -widths.reduce((sum, w) => sum + w, 0) / 2;
  letters.forEach((ch, k) => {
    const w = widths[k]!;
    const xc = x + w / 2;
    x += w;
    if (ch === ' ') return;
    const f = surfaceAt(wh, cam, l.mid + ((centre.rev ? -1 : 1) * xc) / l.ppi, l.on, l.ppi, centre);
    ctx.save();
    ctx.transform(f.ax, f.ay, f.bx, f.by, f.x, f.y);
    ctx.fillText(ch, 0, 0.5);
    ctx.restore();
  });
}

/** A name to be written beside its bar. */
interface Beside { readonly arc: number; readonly mid: number; readonly o: number; readonly text: string; readonly colour: RGBA }


function paintPieces(ctx: CanvasRenderingContext2D, wh: Wheel, cam: Camera, pieces: readonly Piece[], pick: (q: Piece) => boolean): void {
  ctx.save();
  for (const q of pieces) {
    if (!pick(q)) continue;
    ctx.globalAlpha = q.alpha;
    ctx.fillStyle = q.colour;
    if (q.label) {
      drawBarLabel(ctx, wh, cam, q.label, q.colour);
      continue;
    }
    ctx.beginPath();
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
    ctx.fill();
  }
  ctx.restore();
}

export function drawFrame(ctx: CanvasRenderingContext2D, input: FrameInput): FrameInfo {
  const { width: W, height: H, camera: cam, theme, round, seq } = input;
  const p = cam.pxPerBp;
  // A model without sequence has no double helix to show at its scale (one position is many
  // base pairs): its band runs on, as the unwound chromosome's fibre, until the histones.
  const lv0 = levels(p);
  const lv = (seq.scale ?? 1) > 1 ? { ...lv0, ladder: 0, blocks: lv0.atoms > 0 ? lv0.blocks : 1 } : lv0;
  const n = seq.bases.length;
  const midY = H / 2;
  const pan = input.pan ?? { x: 0, y: 0 };
  // The window's edges in the picture's own co-ordinates, and how much of the picture may be in it.
  const winTop = -pan.y;
  const winBottom = H - pan.y;
  const reachW = W + 2 * Math.abs(pan.x);
  const reachH = H + 2 * Math.abs(pan.y);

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
  const halfChord = (y: number): number =>
    round ? Math.sqrt(Math.max(0, radius * radius - (y - H / 2) * (y - H / 2))) : W / 2;

  // Below the Atoms level the molecule is the rim of a wheel (wheel.ts): curved when zoomed
  // out, straight when zoomed in, and seen from the camera's direction either way.
  const visibleW = round ? Math.min(W, H) - 12 : W;
  const wh = wheelFor(cam, n, W, H, visibleW, midY);
  const cy = wh.axisY;
  const R = OUTER_RADIUS * cam.pxPerAng;
  // The rows of letters lie just clear of the molecule; when it is taller than the window they
  // stay in the window, near its top and bottom, over the molecule.
  const rowTop = Math.max(cy - R - 14, winTop + LETTER_MARGIN);
  const rowBottom = Math.min(cy + R + 18, winBottom - LETTER_MARGIN);
  const rowsOver = rowTop > cy - R - 13.5 || rowBottom < cy + R + 17.5;
  let blockBp = 1;
  let partHits: PartHit[] = [];

  if (lv.atoms <= 0) {
    const [from, to] = rimRange(wh, cam, n, seq.circular, reachW, reachH);
    const Rb = Math.min(P_RADIUS * cam.pxPerAng, wh.rimMax);
    const turned = wh.yaw !== 0 || wh.pitch !== 0;
    drawRulerRim(ctx, input, wh, from, to, Math.max(Rb, lv.ladder * R), false);
    drawEndsRim(ctx, input, wh, from, to, Math.max(Rb, lv.ladder * R));
    // The genes come in as the ladder of base pairs goes: none at the Base pairs or Atoms levels.
    const geneAlpha = lv.blocks;
    const showGenes = geneAlpha > 0.001 && (seq.genes.length > 0 || (seq.overlays?.length ?? 0) > 0);
    const Rg = Math.max(Rb, lv.ladder * R);
    let besideGenes: (() => void) | null = null;
    if (!turned) {
      if (lv.blocks > 0.001) blockBp = drawBlocksRim(ctx, input, wh, from, to, lv.blocks, null);
      if (lv.ladder > 0.001) drawLadderRim(ctx, input, wh, from, to, lv.ladder);
      if (showGenes) besideGenes = drawGenesRim(ctx, input, wh, from, to, Rg, geneAlpha, null);
    } else {
      // Turned, the rim's pieces are painted from the farthest to the nearest, and then the
      // genes' in the same order over them: the genes are light, and the rim does not hide them,
      // so that every gene and its name can be seen from every side.
      const pieces: Piece[] = [];
      if (lv.blocks > 0.001) blockBp = drawBlocksRim(ctx, input, wh, from, to, lv.blocks, pieces);
      if (showGenes) besideGenes = drawGenesRim(ctx, input, wh, from, to, Rg, geneAlpha, pieces);
      pieces.sort((u, v) => u.z - v.z);
      const ladder = lv.ladder > 0.001;
      paintPieces(ctx, wh, cam, pieces, (q) => !q.gene);
      if (ladder) drawLadderRim(ctx, input, wh, from, to, lv.ladder);
      paintPieces(ctx, wh, cam, pieces, (q) => q.gene);
    }
    if (seq.parts) {
      partHits = drawPartsRim(ctx, input, wh, from, to, Rb, 0, 0);
      if (turned) partHits = []; // a turned molecule is not clicked on for its parts; the bar at the top is
    }
    drawPointerRim(ctx, input, wh, Math.max(Rb, lv.ladder * R), 16);
    besideGenes?.();
    if (input.labels) drawWhere(ctx, input, wh);
    // A genome of chromosomes: as the wheel comes to stand whole in the window it gives way to
    // the chromosomes in their condensed shape, side by side.
    if (seq.karyotype && seq.parts && wh.standing > 0.001) {
      ctx.fillStyle = css(parseColour(theme.background), wh.standing);
      ctx.fillRect(-Math.abs(pan.x) - 2, winTop - 2, reachW + 4, reachH + 4);
      const hits = drawKaryotype(ctx, input, wh.standing);
      partHits = wh.standing > 0.5 ? hits : partHits;
    }
    if (input.labels && wh.k === 0 && !turned) drawEndTags(ctx, input, rowTop, rowBottom, halfChord, false);
  } else {
    const from = xToBp(cam, -Math.abs(pan.x), W) - 2;
    const to = xToBp(cam, W + Math.abs(pan.x), W) + 2;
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
      drawRuler(ctx, flatInput, flatFrom, flatTo, rowTop - 20);
      if (!seq.circular || seq.parts) drawEnds(ctx, flatInput, flatFrom, flatTo, cy, R);
      if (seq.parts) drawParts(ctx, flatInput, flatFrom, flatTo, rowTop - 38, rowBottom + 22);
    }
    const model = (seq.scale ?? 1) > 1;
    if (model && seq.packing === 'nucleosomes') drawBeads(ctx, input, from, to, cy);
    else if (model) drawBare(ctx, input, cy);
    if (input.labels) drawWhere(ctx, input, wh);
    if (!model && lv.atoms < 1) {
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
    if (!model) drawAtoms(ctx, input, from, to, cy, lv.atoms);
    if (input.labels && !model) {
      if (rowsOver) {
        // (Over the molecule, the letters stand on a band of the background's colour.)
        ctx.fillStyle = css(parseColour(theme.background), 0.72);
        ctx.fillRect(-Math.abs(pan.x) - 2, rowTop - 12, reachW + 4, 24);
        ctx.fillRect(-Math.abs(pan.x) - 2, rowBottom - 12, reachW + 4, 24);
      }
      drawLetters(ctx, input, from, to, rowTop, rowBottom, lv.atoms, yaw);
    }
    if (input.labels && flat > 0.5 && !model) drawEndTags(ctx, flatInput, rowTop, rowBottom, halfChord, behind);
    drawCentreMarks(ctx, input, rowTop - 10, rowBottom + 10);
  }
  // The map of a file's sequences, at the top edge of the window at every zoom. Its pieces
  // come first, so they win a click.
  ctx.translate(-pan.x, -pan.y);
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
  };
}

// ---------------------------------------------------------------------------------------
// Base pairs: the two backbones through the phosphorus atoms, and a two-coloured rung for
// each pair (C1' to C1'), in space on the rim and drawn back to front.

function drawLadderRim(ctx: CanvasRenderingContext2D, input: FrameInput, wh: Wheel, from: number, to: number, alpha: number, placeAtom?: (t: TemplateAtom, bp: number) => [number, number, number]): void {
  const { camera: cam, theme, seq } = input;
  const p = cam.pxPerBp;
  const sy = cam.pxPerAng;
  const n = seq.bases.length;
  const lo = seq.circular ? Math.floor(from) : Math.max(Math.floor(from), 0);
  const hi = seq.circular ? Math.ceil(to) : Math.min(Math.ceil(to), n - 1);
  if (hi < lo) return;
  // The turn about the molecule's own axis is the camera's roll, which the rim's placing applies.
  // (Fading into the atoms, the caller places the points as the atoms are placed instead.)
  const at = placeAtom ?? ((t: TemplateAtom, bp: number): [number, number, number] => {
    const ang = t.phi - TWIST * (wrapIndex(Math.floor(bp), BP_PER_TURN) + (bp - Math.floor(bp)));
    return rimPlace(wh, cam, bp + t.s / RISE, t.r * Math.sin(ang) * sy, -t.r * Math.cos(ang) * sy);
  });
  // Every stroke with its depth and colour slot (0–4 a nucleotide's bar, 5 backbone).
  const segs: number[] = []; // x0, y0, x1, y1, z, slot
  let zMin = Infinity;
  let zMax = -Infinity;
  const add = (a: [number, number, number], b: [number, number, number], slot: number): void => {
    const z = (a[2] + b[2]) / 2;
    if (z < zMin) zMin = z;
    if (z > zMax) zMax = z;
    segs.push(a[0], a[1], b[0], b[1], z, slot);
  };
  // The two backbones are smooth cords through the phosphates: enough points that no bend shows.
  const steps = Math.max(3, Math.min(8, Math.ceil(p / 1.5)));
  for (const strand of [1, 2] as Strand[]) {
    const P = template('A', strand).atoms[0]!;
    let prev = at(P, lo - 1);
    for (let k = (lo - 1) * steps + 1; k <= (hi + 1) * steps; k++) {
      const cur = at(P, k / steps);
      add(prev, cur, 5);
      prev = cur;
    }
  }
  const c1 = (strand: Strand): TemplateAtom => template('A', strand).atoms[template('A', strand).index["C1'"]!]!;
  const c1a = c1(1);
  const c1b = c1(2);
  for (let i = lo; i <= hi; i++) {
    const b = baseAt(seq, i);
    if (b === null) continue;
    const a = at(c1a, i);
    const c = at(c1b, i);
    // The pair: two rounded bars, one for each base in its colour, from its sugar's C1′ almost
    // to the middle, where a small gap is left for the hydrogen bonds between them.
    const part = (t: number): [number, number, number] => [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t, a[2] + (c[2] - a[2]) * t];
    add(a, part(0.5 - RUNG_GAP), NT_INDEX[b]);
    add(part(0.5 + RUNG_GAP), c, NT_INDEX[complement(b)]);
  }
  const paths: Path2D[][] = Array.from({ length: BINS }, () => Array.from({ length: 6 }, () => new Path2D()));
  const span = Math.max(1e-6, zMax - zMin);
  for (let k = 0; k < segs.length; k += 6) {
    const bin = Math.min(BINS - 1, Math.floor(((segs[k + 4]! - zMin) / span) * BINS));
    const path = paths[bin]![segs[k + 5]!]!;
    path.moveTo(segs[k]!, segs[k + 1]!);
    path.lineTo(segs[k + 2]!, segs[k + 3]!);
  }
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const rungWidth = Math.max(1.8, Math.min(p * 0.72, 4 * sy));
  const bbWidth = Math.max(2.2, Math.min(p * 0.8, 3 * sy));
  const backbone = parseColour(theme.backbone);
  const colours = [...(['A', 'C', 'G', 'T', 'N'] as Base[]).map((x) => parseColour(theme.nucleotides[x])), backbone];
  // From the back to the front; nearer pieces are a little thicker. Each piece is drawn as a
  // rounded rod: a darker body, its colour, and a thin light along it.
  for (let bin = 0; bin < BINS; bin++) {
    const near = 0.78 + (0.44 * (bin + 0.5)) / BINS;
    for (const slot of [0, 1, 2, 3, 4, 5]) {
      const path = paths[bin]![slot]!;
      const w = (slot === 5 ? bbWidth : rungWidth) * near;
      const c = colours[slot]!;
      ctx.lineWidth = w;
      ctx.strokeStyle = css(fogged(theme, shade(c, -0.38), bin));
      ctx.stroke(path);
      if (w < 2.2) continue;
      ctx.lineWidth = w * 0.64;
      ctx.strokeStyle = css(fogged(theme, c, bin));
      ctx.stroke(path);
      ctx.lineWidth = Math.max(0.6, w * 0.2);
      ctx.strokeStyle = css(fogged(theme, shade(c, 0.4), bin));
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

function drawRulerRim(ctx: CanvasRenderingContext2D, input: FrameInput, wh: Wheel, from: number, to: number, Rb: number, inward: boolean): void {
  const { camera: cam, theme, seq } = input;
  const step = niceStep(cam.pxPerBp, 90);
  ctx.save();
  ctx.lineWidth = 1;
  ctx.font = '11px ui-sans-serif, system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  for (const t of rulerTicks(input, from, to, step, 70)) {
    const i = t.origin ? t.index - 0.5 : t.index;
    const d = inward ? -1 : 1; // which side of the rim the marks and numbers are on
    const [x0, y0] = rimPoint(wh, cam, i, t.origin ? -d * (Rb + 8) : d * (Rb + 3));
    const [x1, y1] = rimPoint(wh, cam, i, d * (Rb + 11));
    ctx.strokeStyle = t.origin ? css(parseColour(theme.origin), 0.8) : theme.gridLabel;
    ctx.setLineDash(t.origin ? [4, 3] : []);
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
    if (input.labels) {
      // Numbers stand upright, set off from the rim on the side they are on.
      const a = rimAngle(wh, cam, i);
      const side = Math.sin(a) * d;
      const [x, y] = rimPoint(wh, cam, i, d * (Rb + 22));
      ctx.textAlign = side > 0.3 ? 'left' : side < -0.3 ? 'right' : 'center';
      ctx.fillStyle = t.origin ? theme.origin : theme.gridLabel;
      ctx.fillText(t.origin ? (seq.circular ? '1 · origin' : '1') : formatInt(t.label), x, y);
    }
  }
  ctx.restore();
}

function drawEndsRim(ctx: CanvasRenderingContext2D, input: FrameInput, wh: Wheel, from: number, to: number, Rb: number): void {
  const { camera: cam, theme, seq } = input;
  // Where a linear sequence's ends meet on the closed rim, and where each part of a file begins.
  const edges: number[] = seq.circular ? [] : [-0.5];
  for (const { part, start } of partsIn(seq, from - 1, to + 1)) {
    if (part.length * cam.pxPerBp >= 3 && (seq.circular || start > 0)) edges.push(start - 0.5);
  }
  ctx.save();
  ctx.strokeStyle = theme.muted;
  ctx.lineWidth = 1.5;
  for (const edge of edges) {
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
  ctx.save();
  ctx.globalAlpha = alpha;
  for (let k = Math.floor(lo / N); k <= Math.ceil(hi / N); k++) {
    const a = Math.max(k * N, lo);
    const b = Math.min(k * N + N, hi);
    if (b <= a) continue;
    const [cA, cC, cG, cT, cN] = countRange(comp, a, b) as [number, number, number, number, number];
    const upper = weighted(nts, [cA, cC, cG, cT, cN]);
    const lower = weighted(nts, [cT, cG, cC, cA, cN]); // the complement, on the hub's side
    if (!sink) {
      slab(a, b, 0, 0, Rb, 0, css(upper));
      slab(a, b, -Rb, 0, 0, 0, css(lower));
      continue;
    }
    const mid = (a + b) / 2 - 0.5;
    const add = (o0: number, k0: number, o1: number, k1: number, c: RGBA): void => {
      sink.push({ z: rimDepth(wh, cam, mid, (o0 + o1) / 2, (k0 + k1) / 2), gene: false, alpha, colour: css(c), a: a - 0.5, b: b - 0.5 + lap, o0, k0, o1, k1 });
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

/** One chromosome in its condensed shape, its foot at (x, base), h px tall and each chromatid
 * w px wide, in the fill and stroke already set; a circular one is a small ring. Returns its top. */
function drawChromosome(ctx: CanvasRenderingContext2D, x: number, base: number, h: number, w: number, q: SequencePart, ring = 11): number {
let top = base;
  if (q.circular) {
    const r = ring;
    top = base - 2 * r;
    ctx.beginPath();
    ctx.arc(x, base - r, r, 0, Math.PI * 2);
    ctx.lineWidth = 4;
    ctx.strokeStyle = ctx.fillStyle;
    ctx.stroke();
  } else if (q.centromere === undefined) {
    // Where its centromere is not known here: a plain rod, nothing pinched.
    top = base - h;
    ctx.beginPath();
    ctx.roundRect(x - w * 0.6, top, w * 1.2, h, Math.min(w * 0.6, h / 2));
    ctx.fill();
    ctx.stroke();
  } else {
    const cen = base - h + (Math.min(Math.max(q.centromere, 0), q.length) / q.length) * h;
    top = base - h;
    // Two sister chromatids, each a short arm and a long arm, pinched together at the centromere.
    for (const side of [-1, 1]) {
      const cx = x + side * (w / 2 + 1);
      const lean = side * w * 0.35; // the arms' ends stand a little apart
      for (const [y0, y1] of [[top, cen - 1.5], [cen + 1.5, base]] as const) {
        if (y1 - y0 < 1) continue;
        const far = y0 === top ? y0 : y1; // the arm's free end
        const near = y0 === top ? y1 : y0; // its end at the centromere
        ctx.beginPath();
        ctx.moveTo(cx - w / 2 + lean * 0, near);
        ctx.lineTo(cx + lean - w / 2, far + (far < near ? w / 2 : -w / 2));
        ctx.arc(cx + lean, far + (far < near ? w / 2 : -w / 2), w / 2, Math.PI, 0, far > near);
        ctx.lineTo(cx + w / 2, near);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }
    ctx.beginPath();
    ctx.arc(x, cen, w * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }
  return top;
}

/** For a sequence that is one chromosome: its condensed shape, with the place in view marked
 * on it ("you are here"). It stands in the middle of the circle while the whole circle is in
 * the window, and at the left of the window once you have zoomed in past that. */
function drawWhere(ctx: CanvasRenderingContext2D, input: FrameInput, wh: Wheel): void {
  const { theme, seq, camera: cam, height: H } = input;
  if (!seq.chromosome) return;
  const n = seq.bases.length;
  const q: SequencePart = { name: seq.name, description: '', start: 0, length: n, circular: seq.circular, ...(seq.chromosome.centromere === undefined ? {} : { centromere: seq.chromosome.centromere }) };
  const inHub = wh.k > 0 && wh.standing > 0.5;
  const x = inHub ? wh.cx : 64;
  const h = inHub ? Math.min(wh.rho * 1.1, 300) : 240;
  const base = inHub ? wh.cy + h / 2 : H / 2 + 130;
  const w = inHub ? 15 : 11;
  const body = mix(parseColour(theme.background), parseColour(theme.ink), 0.62);
  const accent = parseColour(theme.accent);
  const frac = Math.min(Math.max(wrapIndex(cam.centre, n) / n, 0), 1);
  ctx.save();
  ctx.fillStyle = css(body, 0.9);
  ctx.strokeStyle = css(shade(body, 0.3));
  ctx.lineWidth = 1;
  const ring = inHub ? Math.min(wh.rho * 0.45, 70) : 16;
  const top = drawChromosome(ctx, x, base, h, w, q, ring);
  // The mark: a bar across the chromosome at that place (on a ring, a dot that far round it).
  ctx.fillStyle = css(accent);
  let my = top + frac * (base - top);
  let mx = x;
  if (q.circular) {
    mx = x + ring * Math.sin(frac * Math.PI * 2);
    my = base - ring - ring * Math.cos(frac * Math.PI * 2);
    ctx.beginPath();
    ctx.arc(mx, my, 3.5, 0, Math.PI * 2);
    ctx.fill();
  } else ctx.fillRect(x - w * 1.5, my - 1.5, w * 3, 3);
  ctx.fillStyle = css(parseColour(theme.ink), 0.8);
  ctx.font = '11px ui-sans-serif, system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('you are here', mx + w * 1.5 + 8, my);
  ctx.font = '600 11px ui-sans-serif, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText(seq.name, x, base + 8);
  ctx.restore();
}

/** Where a sequence is a model in which one position stands for many base pairs, the deepest
 * zoom has no letters to show. It shows how the DNA there is packed instead: wound about
 * histones, "beads on a string", one nucleosome for about every 200 base pairs (147 wound
 * one and two-thirds times round the histone core, the rest the linker to the next). A
 * diagram: the nucleosomes are evenly spaced, not placed from data, and it says so. */
function drawBeads(ctx: CanvasRenderingContext2D, input: FrameInput, from: number, to: number, cy: number): void {
  const { theme, seq, camera: cam, width: W, height: H } = input;
  const perPosition = (seq.scale ?? 1) / 200; // nucleosomes in one position
  const L = cam.pxPerBp / perPosition; // px from one nucleosome to the next
  const r = Math.max(1.2, Math.min(L * 0.34, 30));
  const dna = parseColour(theme.backbone);
  const core = mix(parseColour(theme.background), parseColour(theme.accent), 0.55);
  const first = Math.floor(from * perPosition);
  const last = Math.ceil(to * perPosition);
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const xOf = (j: number): number => bpToX(cam, j / perPosition, W);
  const yOf = (j: number): number => cy + (j % 2 === 0 ? -1 : 1) * r * 0.9; // a gentle zigzag, as in the fibre
  // The string: the linker DNA from bead to bead.
  ctx.strokeStyle = css(dna, 0.9);
  ctx.lineWidth = Math.max(1, r * 0.16);
  ctx.beginPath();
  for (let j = first; j <= last; j++) ctx.lineTo(xOf(j), yOf(j));
  ctx.stroke();
  for (let j = first; j <= last; j++) {
    const x = xOf(j);
    const y = yOf(j);
    // The histone core, and the DNA wound round it (one and two-thirds turns: two bands across).
    ctx.fillStyle = css(core);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    if (r < 3) continue;
    ctx.strokeStyle = css(dna);
    ctx.lineWidth = Math.max(1, r * 0.2);
    for (const band of [-0.34, 0.3]) {
      ctx.beginPath();
      ctx.ellipse(x, y + band * r, r * 1.04, r * 0.3, -0.18, band < 0 ? Math.PI * 0.05 : 0, band < 0 ? Math.PI * 0.95 : Math.PI);
      ctx.stroke();
    }
  }
  if (input.labels) {
    ctx.fillStyle = css(parseColour(theme.ink), 0.6);
    ctx.font = '11px ui-sans-serif, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('A diagram: DNA wound round histones, about one nucleosome for every 200 base pairs, evenly spaced. Their true places, and the sequence, are not in this model.', W / 2, H - 92);
  }
  ctx.restore();
}

/** The deepest zoom of a model without sequence whose DNA is not wound on histones (a
 * bacterium's, a phage's): the bare double strand as one line, and a word that its letters are
 * not loaded. */
function drawBare(ctx: CanvasRenderingContext2D, input: FrameInput, cy: number): void {
  const { theme, width: W, height: H } = input;
  ctx.save();
  ctx.strokeStyle = css(parseColour(theme.backbone), 0.9);
  ctx.lineWidth = 3;
  for (const dy of [-5, 5]) {
    ctx.beginPath();
    ctx.moveTo(-W, cy + dy);
    ctx.lineTo(2 * W, cy + dy);
    ctx.stroke();
  }
  if (input.labels) {
    ctx.fillStyle = css(parseColour(theme.ink), 0.6);
    ctx.font = '11px ui-sans-serif, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('The two strands, without their letters: the sequence is not in this model.', W / 2, H - 92);
  }
  ctx.restore();
}

/** The chromosomes of a genome in the shape they are known by: condensed, as seen when a
 * cell divides, each two sister chromatids joined at the centromere, the short arm up. Their
 * lengths are to scale with each other; their widths are not to scale, and no banding is
 * drawn. A circular one (the mitochondrial chromosome) is a ring, drawn far larger than its
 * true size beside the others, and says so. Two rows, in the parts' order. */
function drawKaryotype(ctx: CanvasRenderingContext2D, input: FrameInput, alpha: number): PartHit[] {
  const { theme, seq, width: W, height: H, camera: cam } = input;
  const parts = seq.parts ?? [];
  const hits: PartHit[] = [];
  const here = partIndexAt(seq, wrapIndex(Math.round(cam.centre), seq.bases.length));
  const longest = parts.reduce((m, q) => Math.max(m, q.length), 1);
  const rows = parts.length <= 10 ? 1 : 2;
  const perRow = Math.ceil(parts.length / rows);
  const slot = Math.min(rows === 1 ? 150 : 92, (W - 60) / perRow);
  const rowH = (H - 250) / rows;
  const tall = Math.max(40, Math.min(rowH - 46, 300));
  const w = Math.max(5, Math.min(12, slot * 0.15));
  // Where every one is a ring (a set of bacterial genomes, say) the rings are to scale with
  // each other; a ring among rods (a mitochondrial chromosome) is far too small for that.
  const allRings = parts.every((q) => q.circular);
  const anyRod = parts.some((q) => !q.circular);
  const body = mix(parseColour(theme.background), parseColour(theme.ink), 0.62);
  const accent = parseColour(theme.accent);
  const size = (bp: number): string => (bp >= 1e6 ? `${(bp / 1e6).toFixed(bp >= 1e8 ? 0 : 1)} Mb` : bp >= 1e3 ? `${(bp / 1e3).toFixed(bp >= 1e5 ? 0 : 1)} kb` : `${bp} bp`);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  parts.forEach((q, k) => {
    const row = k < perRow ? 0 : 1;
    const inRow = row === 0 ? perRow : parts.length - perRow;
    const j = row === 0 ? k : k - perRow;
    const x = W / 2 + (j - (inRow - 1) / 2) * slot;
    const base = (rows === 1 ? H / 2 + tall / 2 - 20 : 120 + (row + 1) * rowH + row * 10 - 40); // its foot
    const c = k === here ? accent : body;
    ctx.fillStyle = css(c, 0.9);
    ctx.strokeStyle = css(shade(c, 0.3));
    ctx.lineWidth = 1;
    const ring = allRings ? Math.max(5, (Math.min(slot * 0.42, tall / 2) * q.length) / longest) : 11;
    const top = drawChromosome(ctx, x, base, Math.max(8, (q.length / longest) * tall), w, q, ring);
    ctx.fillStyle = k === here ? theme.ink : css(parseColour(theme.ink), 0.78);
    ctx.font = '600 11px ui-sans-serif, system-ui, sans-serif';
    ctx.fillText(q.name.replace(/^chr/, ''), x, base + 7);
    ctx.fillStyle = css(parseColour(theme.ink), 0.5);
    ctx.font = '10px ui-sans-serif, system-ui, sans-serif';
    ctx.fillText(size(q.bp ?? q.length) + (q.circular && !allRings ? ' · ring, not to scale' : ''), x, base + 22);
    hits.push({ index: k, x0: x - slot / 2, y0: top - 6, x1: x + slot / 2, y1: base + 36, bar: true });
  });
  ctx.fillStyle = css(parseColour(theme.ink), 0.55);
  ctx.font = '11px ui-sans-serif, system-ui, sans-serif';
  const pinched = parts.some((q) => q.centromere !== undefined);
  const what = allRings ? 'Circular chromosomes, their sizes to scale with each other.'
    : pinched ? 'Condensed chromosomes, as at cell division. Lengths to scale with each other; widths, and a ring among them, are not.'
      : anyRod && seq.packing === 'nucleosomes' ? 'Chromosomes side by side, lengths to scale with each other (centromeres are not marked here; a ring among them is not to scale).'
        : 'Genomes side by side, lengths to scale with each other (rings are not).';
  ctx.fillText(`${what} Click one to see it as a circle.`, W / 2, H - 92);
  ctx.restore();
  return hits;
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
 * Names. A name is written on its bar, on whichever side is turned more toward the viewer,
 * following the rim and lying in that side, shrunk to fit: the gene's name and what it makes,
 * or its name alone. Where it cannot be read there (the bar too short, too thin as seen, or
 * too slanted) it is written level beside the bar instead, with a line to it. What is returned
 * writes those; it is to be called once everything else is painted. */
function drawGenesRim(ctx: CanvasRenderingContext2D, input: FrameInput, wh: Wheel, from: number, to: number, Rb: number, alpha: number, sink: Piece[] | null, beam = true): () => void {
  const { camera: cam, theme, seq } = input;
  const p = cam.pxPerBp;
  const n = seq.bases.length;
  const spans = spansOf(seq);
  const byStrand = input.geneSides === 'strand';
  const lanes = lanesOf(seq, byStrand);
  const palette = theme.genes.map((c) => parseColour(c));
  const half = GENE_LANE / 2;
  // Turned, a bar stands off the edge of the rim that is nearer the viewer: level with the
  // wheel's front face or with its back one, whichever is turned toward them (it changes over
  // as the viewer passes the wheel's edge). Which of the bar's own two faces is seen goes with that.
  const frontNear = turnPoint(0, 0, 1, wh.yaw, wh.pitch)[2] >= 0;
  const kFront = !sink ? 0 : frontNear ? 0 : 2 * Rb - GENE_LANE;
  const kBack = !sink ? 0 : kFront + GENE_LANE;
  const kMid = (kFront + kBack) / 2;
  const kNear = frontNear ? kFront : kBack;
  // Straight and level, with the molecule taller than the window, the genes stay in the
  // window, near its top and bottom (over the molecule), three levels deep.
  const pan = input.pan ?? { x: 0, y: 0 };
  const room = (side: 1 | -1): number => wh.k !== 0 || wh.pitch !== 0 ? Infinity
    : Math.max(60, input.height / 2 + side * pan.y - GENE_MARGIN - half - 2 * (GENE_LANE + GENE_LEVEL_GAP));
  const baseOf = (side: 1 | -1): number => Math.min(Rb + GENE_LIFT, room(side));
  const outOf = (side: 1 | -1, lane: number): number => side * (baseOf(side) + lane * (GENE_LANE + GENE_LEVEL_GAP) + half);
  const stretchAt = (o: number): number => 1 + (wh.k === 0 ? 0 : o / wh.rho);
  const beside: Beside[] = [];
  const written = new Set<string>(); // (a name is not written twice in one view)
  // What is to be drawn: each gene in view. Genes under 2 px long are run together with their
  // neighbours on the same side into pieces about that long, in the mix of their colours (a
  // whole genome's genes are each a pixel or less, and thousands of them).
  // What is laid on the sequence: its genes, and after them each other overlay as a ring of
  // its own, outside the genes' outermost level.
  interface Thing { name: string; product?: string | undefined; strand: 1 | -1 | 0; start: number; end: number; side: 1 | -1; lane: number; colour: RGBA; ring: boolean }
  const things: Thing[] = seq.genes.map((g, k) => ({
    name: g.name, product: g.product, strand: g.strand, start: spans[k]!.start, end: spans[k]!.end,
    side: !byStrand || g.strand === 1 ? 1 : -1, lane: lanes[k] ?? 0, colour: palette[k % palette.length]!, ring: false,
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
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineJoin = 'round';
  for (const it of items) {
    const { a, b, colour, side } = it;
    const g = it.thing;
    const oc = outOf(side, it.lane);
    const oLo = oc - half;
    const oHi = oc + half;
    const foot = side * Math.min(Rb, Math.abs(oc) - half); // the molecule's surface, where the beam starts (no beam when the gene is over the molecule)
    const inner = side > 0 ? oLo : oHi; // the side of the bar toward the molecule
    const ppi = p * stretchAt(oc); // px along the bar for each base pair
    const arc = (b - a) * ppi;
    const names = !g || !g.name || !input.labels ? [] : [g.product && g.product !== g.name ? `${g.name} · ${g.product}` : g.name, g.name];
    // On the bar if it can be read there; otherwise beside it.
    const write = (mid: number, room: number, sides: readonly Surface[]): BarLabel | null => {
      if (names.length === 0) return null;
      let best: { on: Surface; at: { along: number; tall: number } } | null = null;
      for (const on of sides) {
        const at = surfaceAt(wh, cam, mid, on, ppi);
        if (!best || at.tall > best.at.tall) best = { on, at };
      }
      const fit = best && room >= 14 ? fitOnBar(ctx, names, room, best.at) : null;
      if (fit && best) {
        written.add(fit.text);
        return { text: fit.text, size: fit.size, mid, on: best.on, ppi };
      }
      beside.push({ arc, mid, o: oc, text: names[0]!.length > 30 ? names[1]! : names[0]!, colour });
      return null;
    };
    if (sink) {
      const steps = arc < 3 ? 1 : Math.min(40, Math.ceil(arc / 8));
      const len = Math.max(b - a, 1 / p);
      let nearest = -Infinity;
      for (let s = 0; s < steps; s++) {
        const i0 = a - 0.5 + (len * s) / steps;
        const i1 = a - 0.5 + (len * (s + 1)) / steps + (steps > 1 && s < steps - 1 ? 0.2 / p : 0);
        const mid = (i0 + i1) / 2;
        // The beam, from the molecule's surface up to the bar.
        if (beam) sink.push({ z: rimDepth(wh, cam, mid, (foot + inner) / 2, kMid), gene: true, alpha: alpha * 0.1, colour: css(colour), a: i0, b: i1, o0: foot, k0: kMid, o1: inner, k1: kMid });
        // Of each pair of the bar's opposite sides, the nearer.
        const zHi = rimDepth(wh, cam, mid, oHi, kMid);
        const zLo = rimDepth(wh, cam, mid, oLo, kMid);
        const o = zHi > zLo ? oHi : oLo;
        const zFace = rimDepth(wh, cam, mid, oc, kNear);
        nearest = Math.max(nearest, zFace, zHi, zLo);
        sink.push({ z: Math.max(zHi, zLo), gene: true, alpha: alpha * 0.3, colour: css(colour), a: i0, b: i1, o0: o, k0: kFront, o1: o, k1: kBack });
        sink.push({ z: zFace, gene: true, alpha: alpha * 0.4, colour: css(colour), a: i0, b: i1, o0: oLo, k0: kNear, o1: oHi, k1: kNear });
        if (g) {
          // Its bright edges.
          const edge = css(shade(colour, 0.25));
          sink.push({ z: zFace + 0.2, gene: true, alpha: alpha * 0.95, colour: edge, a: i0, b: i1, o0: oLo, k0: kNear, o1: oLo, k1: kNear, line: true });
          sink.push({ z: zFace + 0.2, gene: true, alpha: alpha * 0.95, colour: edge, a: i0, b: i1, o0: oHi, k0: kNear, o1: oHi, k1: kNear, line: true });
        }
      }
      if (g) {
        const m = (a + b) / 2 - 0.5;
        const tread = rimDepth(wh, cam, m, oHi, kMid) > rimDepth(wh, cam, m, oLo, kMid) ? oHi : oLo;
        const label = write(m, arc * 0.9 - 6, [{ o: oc, k: kNear, face: true }, { o: tread, k: kMid, face: false }]);
        // (Painted after the whole of its own bar, so no piece of the bar lies over it.)
        if (label) sink.push({ z: nearest + 0.5, gene: true, alpha, colour: theme.ink, a: m, b: m, o0: 0, k0: 0, o1: 0, k1: 0, label });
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
    if (beam) {
      ctx.fillStyle = css(colour, 0.1);
      ctx.beginPath();
      along(a, b, foot, true);
      along(b, a, inner, false);
      ctx.closePath();
      ctx.fill();
    }
    if (arc < 3 || !g) {
      ctx.fillStyle = css(colour, 0.55);
      ctx.beginPath();
      along(a, b, oHi, true);
      along(b, a, oLo, false);
      ctx.closePath();
      ctx.fill();
      continue;
    }
    if (beam) {
      ctx.strokeStyle = css(colour, 0.32);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(...rimPoint(wh, cam, a - 0.5, foot));
      ctx.lineTo(...rimPoint(wh, cam, a - 0.5, inner));
      ctx.moveTo(...rimPoint(wh, cam, b - 0.5, foot));
      ctx.lineTo(...rimPoint(wh, cam, b - 0.5, inner));
      ctx.stroke();
    }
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
    ctx.fillStyle = css(colour, 0.26);
    ctx.fill();
    if (glow) {
      ctx.shadowColor = css(colour, 0.9);
      ctx.shadowBlur = 9;
    }
    ctx.strokeStyle = css(shade(colour, 0.25), 0.95);
    ctx.lineWidth = 1.25;
    ctx.stroke();
    ctx.shadowBlur = 0;
    const label = write((bodyA + bodyB) / 2 - 0.5, (bodyB - bodyA) * ppi * 0.94 - 6, [{ o: oc, k: 0, face: true }]);
    if (label) drawBarLabel(ctx, wh, cam, label, theme.ink);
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
    ctx.globalAlpha = alpha;
    ctx.font = geneFont(LABEL_BESIDE);
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    beside.sort((u, v) => v.arc - u.arc);
    let tried = 0;
    for (const l of beside) {
      if (placed.length >= 48 || tried++ >= 400) break;
      if (written.has(l.text) || [...written].some((t) => t.startsWith(`${l.text} · `))) continue;
      const [px, py] = rimPoint(wh, cam, l.mid, l.o, kMid);
      if (px < -20 || px > W + 20 || py < -20 || py > H + 20) continue;
      const [qx, qy] = rimPoint(wh, cam, l.mid, 0, sink ? Rb : 0);
      const far = Math.hypot(px - qx, py - qy);
      const dx = far < 1.5 ? 0 : (px - qx) / far;
      const dy = far < 1.5 ? 1 : (py - qy) / far;
      const w = ctx.measureText(l.text).width;
      for (const reach of [40, 58, 78, 100]) {
        const tx = px + dx * reach;
        const ty = py + dy * reach;
        const x0 = dx > 0.35 ? tx + 4 : dx < -0.35 ? tx - 4 - w : tx - w / 2;
        const yc = ty + (Math.abs(dx) > 0.35 ? 0 : dy * 9);
        const box: [number, number, number, number] = [x0 - 3, yc - 8, x0 + w + 3, yc + 8];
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
      ctx.fillText(t.origin ? (seq.circular ? '1 · origin' : '1') : formatInt(t.label), x, labelY);
    }
  }
  ctx.setLineDash([]);
}

function drawEnds(ctx: CanvasRenderingContext2D, input: FrameInput, from: number, to: number, cy: number, R: number): void {
  const { camera: cam, theme, seq, width: W } = input;
  ctx.strokeStyle = theme.muted;
  ctx.lineWidth = 1.5;
  const edges: number[] = seq.circular ? [] : [-0.5, seq.bases.length - 0.5];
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
  const depthBin = (depth: number): number => {
    const b = Math.floor(((depth - depthMin) / (depthMax - depthMin)) * BINS);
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
  if (!l) cache.set(seq, (l = geneLanes(seq, apart)));
  return l;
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
  let x = W / 2 - total / 2;
  parts.forEach((part, k) => {
    const w = widths[k]!;
    const x0 = x;
    x += w;
    if (w - GAP < 0.5) return;
    ctx.fillStyle = css(k === here ? accent : shade(plain, k % 2 ? 0.12 : -0.12));
    ctx.beginPath();
    ctx.roundRect(x0, y, Math.max(0.5, w - GAP), H, Math.min(4, (w - GAP) / 2));
    ctx.fill();
    if (w >= 2) hits.push({ index: k, bar: true, x0, y0: y - 4, x1: x0 + w, y1: y + H + 4 });
    if (ctx.measureText(part.name).width <= w - GAP - 8) {
      ctx.fillStyle = k === here ? theme.background : theme.ink;
      ctx.fillText(part.name, x0 + (w - GAP) / 2, y + H / 2 + 0.5);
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
  const size = Math.max(9, Math.min(16, spacing * 0.75));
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
