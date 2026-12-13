// The viewer's renderer: drawFrame(ctx, input) draws one frame. Pure apart from the canvas
// context (and the sprite source passed in): every frame is a function of the camera, the
// sequence, the theme and the window, with no animation state kept between frames.

import { bpToX, stretch, xToBp, type Camera } from './camera';
import { css, mix, parseColour, shade, smoothstep, weighted, type RGBA } from './colour';
import {
  BP_PER_TURN, NEXT_ON_STRAND, OUTER_RADIUS, P_RADIUS, RISE, TWIST,
  hydrogenBonds, template, type Element, type Nucleotide, type Part, type Strand, type TemplateAtom,
} from './helix';
import { levelName, levels, type LevelName } from './lod';
import {
  baseAt, complement, countRange, geneSpan, partIndexAt, wrapIndex,
  type Base, type Composition, type Part as SequencePart, type Sequence, type Span,
} from './sequence';
import type { Theme } from './theme';
import { formatBp, formatInt, niceStep, ticks } from './ticks';
import { rimAngle, rimDepth, rimPoint, rimRange, wheelFor, wheelRadius, type Wheel } from './wheel';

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
  /** Lane of each gene (geneLanes). */
  readonly lanes: readonly number[];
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
  readonly wheel: { readonly cx: number; readonly cy: number; readonly rho: number; readonly standing: number; readonly yaw: number; readonly pitch: number } | null;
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
const GENE_LANE = 18;

export function drawFrame(ctx: CanvasRenderingContext2D, input: FrameInput): FrameInfo {
  const { width: W, height: H, camera: cam, theme, round, seq } = input;
  const p = cam.pxPerBp;
  const lv = levels(p);
  const n = seq.bases.length;
  const laneCount = input.lanes.reduce((m, l) => Math.max(m, l + 1), 0);
  const genesDeep = lv.genes * (laneCount * (GENE_LANE + 4) + 8);
  // While the genes are shown, lift the molecule so it and the gene lanes sit in the middle.
  const midY = H / 2 - (lv.genes * (laneCount * (GENE_LANE + 4) + 22)) / 2;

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
  const halfChord = (y: number): number =>
    round ? Math.sqrt(Math.max(0, radius * radius - (y - H / 2) * (y - H / 2))) : W / 2;

  // Zoomed out, the molecule is the rim of a wheel (wheel.ts); zoomed in, it is straight.
  const visibleW = round ? Math.min(W, H) - 12 : W;
  const wh = wheelFor(cam, n, W, H, visibleW, midY);
  const cy = wh.axisY;
  const R = OUTER_RADIUS * cam.pxPerAng;
  const rowTop = cy - R - 14;
  const rowBottom = cy + R + 18;
  let blockBp = 1;
  let partHits: PartHit[] = [];

  if (wh.k > 0) {
    const [from, to] = rimRange(wh, cam, n, seq.circular, W, H);
    const Rb = P_RADIUS * cam.pxPerAng;
    // Seen from outside (the whole wheel standing in the window), the genes ride outside the rim
    // and the ruler goes inside; seen from within (zoomed in, the rim arching overhead), the genes
    // are inside, under the rim, as they are under the straight molecule. One fades into the other.
    const out = seq.genes.length > 0 ? wh.standing : 0;
    const lanesDeep = lv.genes * (laneCount * (GENE_LANE + 4) + 8);
    drawRulerRim(ctx, input, wh, from, to, Rb, out > 0.5);
    drawEndsRim(ctx, input, wh, from, to, Rb);
    // Tilted, what is on the far side of the wheel is drawn before the rim and what is on the near side after.
    const tilted = wh.yaw !== 0 || wh.pitch !== 0;
    const genes = (which: 'all' | 'far' | 'near'): void => {
      if (lv.genes <= 0.001) return;
      if (out < 0.999) drawGenesRim(ctx, input, wh, from, to, Rb + 16, lv.genes * (1 - out), which, -1);
      if (out > 0.001) drawGenesRim(ctx, input, wh, from, to, Rb + 16, lv.genes * out, which, 1);
    };
    if (tilted) genes('far');
    if (lv.blocks > 0.001) blockBp = drawBlocksRim(ctx, input, wh, from, to, lv.blocks);
    genes(tilted ? 'near' : 'all');
    if (seq.parts) {
      partHits = drawPartsRim(ctx, input, wh, from, to, Rb, lanesDeep * (1 - out), lanesDeep * out);
      if (tilted) partHits = []; // a tilted rim is not clicked on; the bar in the hub still is
      // The bar of parts moves into the hub as the wheel comes to stand in the window.
      const hub = wh.standing;
      const room = hub > 0 ? 2 * (wheelRadius(visibleW, H) - Rb - lanesDeep * (1 - out) - 44) - 40 : Infinity;
      const y = rowTop - 78 + (wh.cy - 8 - (rowTop - 78)) * hub;
      if (lv.blocks > 0.5) partHits = [...drawPartBar(ctx, input, y, halfChord, room), ...partHits];
    }
    drawPointerRim(ctx, input, wh, Rb, 16 + lanesDeep * out);
  } else {
    const from = xToBp(cam, 0, W) - 2;
    const to = xToBp(cam, W, W) + 2;
    // Swung round (Atoms only), the ruler and the end tags follow the axis as it foreshortens, and are
    // dropped as the molecule nears end-on, where positions along it can no longer be told apart.
    // (The letters follow it too, and thin to the middle pair's: see drawLetters.)
    const yaw = (cam.yaw ?? 0) * lv.atoms;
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
      if (seq.parts) {
        partHits = drawParts(ctx, flatInput, flatFrom, flatTo, rowTop - 38, rowBottom + 22 + genesDeep);
        // Zoomed out, a small sequence beside a large one is a sliver: the bar above gives every
        // one a piece wide enough to see and to click. Its pieces come first, so they win a click.
        if (lv.blocks > 0.5) partHits = [...drawPartBar(ctx, input, rowTop - 78, halfChord, Infinity), ...partHits];
      }
    }
    if (lv.blocks > 0.001) blockBp = drawBlocks(ctx, input, from, to, cy, lv.blocks);
    if (lv.ladder > 0.001) drawLadder(ctx, input, from, to, cy, lv.ladder);
    if (lv.atoms > 0.001) drawAtoms(ctx, input, from, to, cy, lv.atoms);
    if (lv.genes > 0.001) drawGenes(ctx, input, from, to, rowBottom + 22, lv.genes, halfChord);
    if (input.labels && lv.letters > 0.001) drawLetters(ctx, input, from, to, rowTop, rowBottom, lv.letters, yaw);
    if (input.labels && flat > 0.5) drawEndTags(ctx, flatInput, rowTop, rowBottom, halfChord, behind);
    drawCentreMarks(ctx, input, rowTop - 10, rowBottom + 10);
  }

  ctx.restore();
  if (round) {
    ctx.beginPath();
    ctx.arc(W / 2, H / 2, radius, 0, Math.PI * 2);
    ctx.strokeStyle = theme.panelBorder;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  return {
    level: levelName(p), centreIndex: Math.round(cam.centre), stretch: stretch(cam), blockBp, partHits,
    wheel: wh.k > 0 ? { cx: wh.cx, cy: wh.cy, rho: wh.rho, standing: wh.standing, yaw: wh.yaw, pitch: wh.pitch } : null,
  };
}

// ---------------------------------------------------------------------------------------
// The wheel's layers: the same things as when straight, laid round the rim. Outward from
// the rim's middle line is the upper strand's side; the genes are inside, toward the hub.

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

function drawBlocksRim(ctx: CanvasRenderingContext2D, input: FrameInput, wh: Wheel, from: number, to: number, alpha: number): number {
  const { camera: cam, theme, seq, comp } = input;
  const p = cam.pxPerBp;
  const n = seq.bases.length;
  const N = niceStep(p, 3.5);
  const Rb = P_RADIUS * cam.pxPerAng;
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
  const tilted = wh.yaw !== 0 || wh.pitch !== 0;
  // Tilted, the rim is a hoop as thick as it is wide: the face (the two strands, as face-on),
  // the same behind, and a tread outside and inside. Pieces are painted from the farthest to the nearest.
  const thick = 2 * Rb;
  const pieces: { z: number; a: number; b: number; o0: number; k0: number; o1: number; k1: number; colour: string }[] = [];
  ctx.save();
  ctx.globalAlpha = alpha;
  for (let k = Math.floor(lo / N); k <= Math.ceil(hi / N); k++) {
    const a = Math.max(k * N, lo);
    const b = Math.min(k * N + N, hi);
    if (b <= a) continue;
    const [cA, cC, cG, cT, cN] = countRange(comp, a, b) as [number, number, number, number, number];
    const upper = weighted(nts, [cA, cC, cG, cT, cN]);
    const lower = weighted(nts, [cT, cG, cC, cA, cN]); // the complement, on the hub's side
    if (!tilted) {
      slab(a, b, 0, 0, Rb, 0, css(upper));
      slab(a, b, -Rb, 0, 0, 0, css(lower));
      continue;
    }
    const mid = (a + b) / 2 - 0.5;
    const add = (o0: number, k0: number, o1: number, k1: number, c: RGBA): void => {
      pieces.push({ z: rimDepth(wh, cam, mid, (o0 + o1) / 2, (k0 + k1) / 2), a, b, o0, k0, o1, k1, colour: css(c) });
    };
    add(0, 0, Rb, 0, upper);
    add(-Rb, 0, 0, 0, lower);
    add(0, thick, Rb, thick, shade(upper, -0.3));
    add(-Rb, thick, 0, thick, shade(lower, -0.3));
    add(Rb, 0, Rb, thick, shade(upper, -0.16));
    add(-Rb, 0, -Rb, thick, shade(lower, -0.16));
  }
  pieces.sort((u, v) => u.z - v.z);
  for (const q of pieces) slab(q.a, q.b, q.o0, q.k0, q.o1, q.k1, q.colour);
  ctx.restore();
  return N;
}

/** The pointer at the top of the wheel: the base pair read out in the title. */
function drawPointerRim(ctx: CanvasRenderingContext2D, input: FrameInput, wh: Wheel, Rb: number, clear: number): void {
  const { camera: cam, theme } = input;
  const half = 5 / (wh.rho * wh.k * cam.pxPerBp); // 5 px either way along the rim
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

function drawGenesRim(ctx: CanvasRenderingContext2D, input: FrameInput, wh: Wheel, from: number, to: number, inside: number, alpha: number, which: 'all' | 'far' | 'near', side: 1 | -1): void {
  const { camera: cam, theme, seq, lanes } = input;
  const p = cam.pxPerBp;
  const n = seq.bases.length;
  const spans = spansOf(seq);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = '600 11px ui-sans-serif, system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  seq.genes.forEach((g, k) => {
    const span = spans[k]!;
    const laps = seq.circular ? [Math.floor((from - span.end) / n) + 1, Math.floor((to - span.start) / n)] : [0, 0];
    for (let lap = laps[0]!; lap <= laps[1]!; lap++) {
      const a = Math.max(span.start + lap * n, from);
      const b = Math.min(span.end + lap * n, to);
      if (b <= a) continue;
      // (rOut is the edge nearer the rim, rIn the farther, whichever side of the rim the genes are on.)
      const rOut = side * (inside + (lanes[k] ?? 0) * (GENE_LANE + 4));
      const rIn = rOut + side * GENE_LANE;
      if (which !== 'all' && (rimDepth(wh, cam, (a + b) / 2 - 0.5, rOut) >= 0) !== (which === 'near')) continue;
      const arc = (b - a) * p * (1 + rOut / wh.rho);
      ctx.fillStyle = css(parseColour(theme.genes[k % theme.genes.length]!), 0.88);
      ctx.beginPath();
      if (arc < 3) {
        const w = Math.max(b - a, 1 / p);
        ctx.moveTo(...rimPoint(wh, cam, a - 0.5, rOut));
        ctx.lineTo(...rimPoint(wh, cam, a - 0.5 + w, rOut));
        ctx.lineTo(...rimPoint(wh, cam, a - 0.5 + w, rIn));
        ctx.lineTo(...rimPoint(wh, cam, a - 0.5, rIn));
        ctx.closePath();
        ctx.fill();
        continue;
      }
      // An arrow bent to the rim: the body along two arcs, the head at the end the gene is read toward.
      const head = Math.min(9, arc * 0.4) / p;
      const tipAtEnd = g.strand === 1;
      const bodyA = !tipAtEnd && a === span.start + lap * n ? a + head : a;
      const bodyB = tipAtEnd && b === span.end + lap * n ? b - head : b;
      const steps = Math.max(1, Math.min(72, Math.ceil(arc / 6)));
      for (let s = 0; s <= steps; s++) {
        const [x, y] = rimPoint(wh, cam, bodyA - 0.5 + ((bodyB - bodyA) * s) / steps, rOut);
        if (s === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      if (bodyB < b) ctx.lineTo(...rimPoint(wh, cam, b - 0.5, (rOut + rIn) / 2));
      for (let s = steps; s >= 0; s--) ctx.lineTo(...rimPoint(wh, cam, bodyA - 0.5 + ((bodyB - bodyA) * s) / steps, rIn));
      if (bodyA > a) ctx.lineTo(...rimPoint(wh, cam, a - 0.5, (rOut + rIn) / 2));
      ctx.closePath();
      ctx.fill();
      if (input.labels) {
        const room = (bodyB - bodyA) * p * (1 + rOut / wh.rho) - 10;
        const full = g.product && g.product !== g.name ? `${g.name} · ${g.product}` : g.name;
        const text = ctx.measureText(full).width <= room ? full : ctx.measureText(g.name).width <= room ? g.name : '';
        // (Not on a tilted wheel, where the arrows are foreshortened and the names would not fit them.)
        if (text && which === 'all') {
          // The name lies along the rim, turned to read the right way up.
          const mid = (bodyA + bodyB) / 2 - 0.5;
          const ang = rimAngle(wh, cam, mid);
          const [x, y] = rimPoint(wh, cam, mid, (rOut + rIn) / 2);
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(Math.cos(ang) < 0 ? ang + Math.PI : ang);
          ctx.fillStyle = theme.background;
          ctx.fillText(text, 0, 0.5);
          ctx.restore();
        }
      }
    }
  });
  ctx.restore();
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
    const arc = (a1 - a0) * wh.rho;
    if (arc < 2) continue;
    hits.push({ index: k, x0: 0, y0: 0, x1: 0, y1: 0, rim: { a0, a1, rIn: wh.rho - Rb - deepIn - 22, rOut: wh.rho + Rb + deepOut + 56 } });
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
  const nt = parseColour(theme.nucleotides[base]);
  const c = part === 'base' ? nt : mix(nt, parseColour(theme.backbone), part === 'sugar' ? 0.5 : 0.62);
  return shade(c, theme.elementShift * ELEMENT_SHIFT[ELEMENT_INDEX[element]]!);
}

/** Fades toward the background with depth (bin 0 at the back, BINS−1 at the front). */
function fogged(theme: Theme, c: RGBA, bin: number, bins = BINS): RGBA {
  const front = (bin + 0.5) / bins;
  return mix(parseColour(theme.background), c, 1 - theme.fog * (1 - front));
}

function depthBin(depth: number): number {
  const b = Math.floor(((depth + OUTER_RADIUS) / (2 * OUTER_RADIUS)) * BINS);
  return b < 0 ? 0 : b >= BINS ? BINS - 1 : b;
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
  // The swing about the upright axis (at the Atoms level only: it eases out as the level fades).
  const yaw = (cam.yaw ?? 0) * alpha;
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
// Base pairs: the two backbones through the phosphorus atoms, and a two-coloured rung for
// each pair (C1' to C1'), drawn back to front.

function drawLadder(ctx: CanvasRenderingContext2D, input: FrameInput, from: number, to: number, cy: number, alpha: number): void {
  const { camera: cam, theme, seq, width: W } = input;
  const p = cam.pxPerBp;
  const sy = cam.pxPerAng;
  const n = seq.bases.length;
  const lo = seq.circular ? Math.floor(from) : Math.max(Math.floor(from), 0);
  const hi = seq.circular ? Math.ceil(to) : Math.min(Math.ceil(to), n - 1);
  if (hi < lo) return;

  const rungs: Path2D[][] = Array.from({ length: BINS }, () => Array.from({ length: 5 }, () => new Path2D()));
  const backbone: Path2D[] = Array.from({ length: BINS }, () => new Path2D());
  const at = (t: TemplateAtom, bp: number): [number, number, number] => {
    const turn = TWIST * (wrapIndex(Math.floor(bp), BP_PER_TURN) + (bp - Math.floor(bp))) - cam.roll;
    const ang = t.phi - turn;
    return [W / 2 + (bp - cam.centre + t.s / RISE) * p, cy - t.r * Math.sin(ang) * sy, t.r * Math.cos(ang)];
  };

  // Backbones: a smooth helix through the P atoms.
  const steps = Math.max(1, Math.min(6, Math.round(p / 2)));
  for (const strand of [1, 2] as Strand[]) {
    const P = template('A', strand).atoms[0]!;
    let prev = at(P, lo - 1);
    for (let k = (lo - 1) * steps + 1; k <= (hi + 1) * steps; k++) {
      const cur = at(P, k / steps);
      const bin = depthBin((prev[2] + cur[2]) / 2);
      backbone[bin]!.moveTo(prev[0], prev[1]);
      backbone[bin]!.lineTo(cur[0], cur[1]);
      prev = cur;
    }
  }
  // Rungs: each half in its own nucleotide's colour.
  const c1 = (strand: Strand): TemplateAtom => template('A', strand).atoms[template('A', strand).index["C1'"]!]!;
  const c1a = c1(1);
  const c1b = c1(2);
  for (let i = lo; i <= hi; i++) {
    const b = baseAt(seq, i);
    if (b === null) continue;
    const a = at(c1a, i);
    const c = at(c1b, i);
    const m: [number, number, number] = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2];
    const binA = depthBin((a[2] + m[2]) / 2);
    const binC = depthBin((c[2] + m[2]) / 2);
    rungs[binA]![NT_INDEX[b]]!.moveTo(a[0], a[1]);
    rungs[binA]![NT_INDEX[b]]!.lineTo(m[0], m[1]);
    rungs[binC]![NT_INDEX[complement(b)]]!.moveTo(m[0], m[1]);
    rungs[binC]![NT_INDEX[complement(b)]]!.lineTo(c[0], c[1]);
  }

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineCap = 'round';
  const rungWidth = Math.max(1, Math.min(p * 0.6, 3 * sy));
  const bbWidth = Math.max(1.2, Math.min(p * 0.4, 1.8 * sy));
  const nts = (['A', 'C', 'G', 'T', 'N'] as Base[]).map((x) => parseColour(theme.nucleotides[x]));
  const bb = parseColour(theme.backbone);
  for (let bin = 0; bin < BINS; bin++) {
    ctx.lineWidth = rungWidth;
    rungs[bin]!.forEach((path, k) => {
      ctx.strokeStyle = css(fogged(theme, nts[k]!, bin));
      ctx.stroke(path);
    });
    ctx.lineWidth = bbWidth;
    ctx.strokeStyle = css(fogged(theme, bb, bin));
    ctx.stroke(backbone[bin]!);
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------------------
// Sequence: a band of colour blocks, the top half strand I's composition, the bottom half
// strand II's, with the backbones' wave over it while the turns are still far enough apart.

function drawBlocks(ctx: CanvasRenderingContext2D, input: FrameInput, from: number, to: number, cy: number, alpha: number): number {
  const { camera: cam, theme, seq, comp, width: W } = input;
  const p = cam.pxPerBp;
  const n = seq.bases.length;
  const N = niceStep(p, 3.5);
  const Rb = P_RADIUS * cam.pxPerAng;
  const nts = (['A', 'C', 'G', 'T', 'N'] as Base[]).map((x) => parseColour(theme.nucleotides[x]));
  const k0 = Math.floor(from / N);
  const k1 = Math.ceil(to / N);
  ctx.save();
  ctx.globalAlpha = alpha;
  for (let k = k0; k <= k1; k++) {
    let a = k * N;
    let b = a + N;
    if (!seq.circular) {
      a = Math.max(a, 0);
      b = Math.min(b, n);
      if (b <= a) continue;
    }
    const counts = countRange(comp, a, b);
    const [cA, cC, cG, cT, cN] = counts as [number, number, number, number, number];
    const x0 = bpToX(cam, a - 0.5, W);
    const x1 = bpToX(cam, b - 0.5, W);
    const w = Math.max(0.5, x1 - x0 + 0.35);
    ctx.fillStyle = css(weighted(nts, [cA, cC, cG, cT, cN]));
    ctx.fillRect(x0, cy - Rb, w, Rb);
    ctx.fillStyle = css(weighted(nts, [cT, cG, cC, cA, cN])); // the complement
    ctx.fillRect(x0, cy, w, Rb);
  }
  // The backbones' wave, while a turn is wider than a few pixels.
  const wave = smoothstep(0.9, 2.2, p);
  if (wave > 0.01) {
    const bb = parseColour(theme.backbone);
    ctx.lineWidth = 1.5;
    const lo = seq.circular ? from : Math.max(from, -0.5);
    const hi = seq.circular ? to : Math.min(to, n - 0.5);
    const dt = Math.max(0.25, 2 / p);
    for (const strand of [1, 2] as Strand[]) {
      const P = template('A', strand).atoms[0]!;
      // Front and back halves of the turn, the back dimmer.
      for (const front of [false, true]) {
        ctx.strokeStyle = css(fogged(theme, bb, front ? BINS - 1 : 0), wave * (front ? 0.9 : 0.5));
        ctx.beginPath();
        let pen = false;
        for (let t = lo; t <= hi; t += dt) {
          const ang = P.phi - TWIST * (wrapIndex(Math.floor(t), BP_PER_TURN) + t - Math.floor(t)) + cam.roll;
          const isFront = Math.cos(ang) >= 0;
          const x = W / 2 + (t - cam.centre + P.s / RISE) * p;
          const y = cy - P.r * Math.sin(ang) * cam.pxPerAng;
          if (isFront === front) {
            if (pen) ctx.lineTo(x, y);
            else ctx.moveTo(x, y);
            pen = true;
          } else pen = false;
        }
        ctx.stroke();
      }
    }
  }
  ctx.restore();
  return N;
}

// ---------------------------------------------------------------------------------------
// Genes: labelled arrows on lanes under the molecule, pointing 5'→3' along their strand.

const spanCache = new WeakMap<Sequence, Span[]>();
function spansOf(seq: Sequence): Span[] {
  let s = spanCache.get(seq);
  if (!s) spanCache.set(seq, (s = seq.genes.map((g) => geneSpan(g, seq.bases.length))));
  return s;
}

function drawGenes(ctx: CanvasRenderingContext2D, input: FrameInput, from: number, to: number, top: number, alpha: number, visibleHalf: (y: number) => number): void {
  const { camera: cam, theme, seq, lanes, width: W } = input;
  const n = seq.bases.length;
  const laneH = GENE_LANE;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = '600 11px ui-sans-serif, system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  const spans = spansOf(seq);
  seq.genes.forEach((g, k) => {
    const span = spans[k]!;
    if (!seq.circular && (span.end < from - 1 || span.start > to + 1)) return;
    const laps = seq.circular ? [Math.floor((from - span.end) / n) + 1, Math.floor((to - span.start) / n)] : [0, 0];
    for (let lap = laps[0]!; lap <= laps[1]!; lap++) {
      const a = span.start + lap * n;
      const b = span.end + lap * n;
      const x0 = bpToX(cam, a - 0.5, W);
      const x1 = bpToX(cam, b - 0.5, W);
      const y = top + (lanes[k] ?? 0) * (laneH + 4);
      const head = Math.min(9, (x1 - x0) * 0.4);
      const colour = theme.genes[k % theme.genes.length]!;
      if (x1 - x0 < 3) {
        // Too small for an arrow: a mark.
        ctx.fillStyle = css(parseColour(colour), 0.88);
        ctx.fillRect(x0, y, Math.max(1, x1 - x0), laneH);
        continue;
      }
      ctx.fillStyle = css(parseColour(colour), 0.88);
      ctx.beginPath();
      if (g.strand === 1) {
        ctx.moveTo(x0, y);
        ctx.lineTo(x1 - head, y);
        ctx.lineTo(x1, y + laneH / 2);
        ctx.lineTo(x1 - head, y + laneH);
        ctx.lineTo(x0, y + laneH);
      } else {
        ctx.moveTo(x1, y);
        ctx.lineTo(x0 + head, y);
        ctx.lineTo(x0, y + laneH / 2);
        ctx.lineTo(x0 + head, y + laneH);
        ctx.lineTo(x1, y + laneH);
      }
      ctx.closePath();
      ctx.fill();
      if (input.labels) {
        // The part of the arrow's body inside the window; the name sits there, so it stays
        // on screen while the gene runs off an edge.
        const edge = visibleHalf(y + laneH / 2);
        const v0 = Math.max(g.strand === 1 ? x0 : x0 + head, W / 2 - edge);
        const v1 = Math.min(g.strand === 1 ? x1 - head : x1, W / 2 + edge);
        const room = v1 - v0 - 10;
        const full = g.product && g.product !== g.name ? `${g.name} · ${g.product}` : g.name;
        const text = ctx.measureText(full).width <= room ? full : ctx.measureText(g.name).width <= room ? g.name : '';
        if (text) {
          ctx.fillStyle = theme.background;
          ctx.fillText(text, (v0 + v1) / 2, y + laneH / 2 + 0.5);
        }
      }
    }
  });
  ctx.restore();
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

/** The bar of parts: every sequence of the file side by side in file order, the one in the
 * middle of the window lit, names where they fit. */
function drawPartBar(ctx: CanvasRenderingContext2D, input: FrameInput, y: number, halfChord: (y: number) => number, room: number): PartHit[] {
  const { camera: cam, theme, seq, width: W } = input;
  const parts = seq.parts ?? [];
  const hits: PartHit[] = [];
  const total = Math.min(halfChord(y + 8) * 2 - 80, W - 80, 1100, room);
  if (total < 120 || parts.length < 2) return hits;
  const GAP = parts.length > total / 6 ? 0 : 2;
  const H = 16;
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
    if (w >= 2) hits.push({ index: k, x0, y0: y - 3, x1: x0 + w, y1: y + H + 3 });
    if (input.labels && ctx.measureText(part.name).width <= w - GAP - 8) {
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
