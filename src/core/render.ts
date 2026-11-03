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
  baseAt, complement, countRange, geneSpan, wrapIndex,
  type Base, type Composition, type Sequence,
} from './sequence';
import type { Theme } from './theme';
import { formatInt, niceStep, ticks } from './ticks';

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
}

export interface FrameInfo {
  readonly level: LevelName;
  /** Base-pair index at the middle (unwrapped). */
  readonly centreIndex: number;
  /** Vertical stretch relative to true proportions. */
  readonly stretch: number;
  /** Composition block size in base pairs, at the Sequence level. */
  readonly blockBp: number;
}

const NT_INDEX: Record<Base, number> = { A: 0, C: 1, G: 2, T: 3, N: 4 };
const PART_INDEX: Record<Part, number> = { base: 0, sugar: 1, phosphate: 2 };
const ELEMENT_INDEX: Record<Element, number> = { C: 0, N: 1, O: 2, P: 3 };
/** Ball radii, Å (about a third of the van der Waals radii: ball and stick). */
const BALL_RADIUS = [0.66, 0.62, 0.6, 0.9];
/** Lightening of each element relative to carbon, in units of theme.elementShift. */
const ELEMENT_SHIFT = [0, 0.55, 1, 1.6];
const BINS = 8;
const GENE_LANE = 18;

export function drawFrame(ctx: CanvasRenderingContext2D, input: FrameInput): FrameInfo {
  const { width: W, height: H, camera: cam, theme, round } = input;
  const p = cam.pxPerBp;
  const lv = levels(p);
  // While the genes are shown, lift the molecule so it and the gene lanes sit in the middle.
  const laneCount = input.lanes.reduce((m, l) => Math.max(m, l + 1), 0);
  const cy = H / 2 - (lv.genes * (laneCount * (GENE_LANE + 4) + 22)) / 2;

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

  const from = xToBp(cam, 0, W) - 2;
  const to = xToBp(cam, W, W) + 2;
  const R = OUTER_RADIUS * cam.pxPerAng;
  const rowTop = cy - R - 14;
  const rowBottom = cy + R + 18;

  drawRuler(ctx, input, from, to, rowTop - 20);
  if (!input.seq.circular) drawEnds(ctx, input, cy, R);

  let blockBp = 1;
  if (lv.blocks > 0.001) blockBp = drawBlocks(ctx, input, from, to, cy, lv.blocks);
  if (lv.ladder > 0.001) drawLadder(ctx, input, from, to, cy, lv.ladder);
  if (lv.atoms > 0.001) drawAtoms(ctx, input, from, to, cy, lv.atoms);
  if (lv.genes > 0.001) drawGenes(ctx, input, from, to, rowBottom + 22, lv.genes, halfChord);
  if (input.labels && lv.letters > 0.001) drawLetters(ctx, input, from, to, rowTop, rowBottom, lv.letters);
  if (input.labels) drawEndTags(ctx, input, rowTop, rowBottom, halfChord);
  drawCentreMarks(ctx, input, rowTop - 10, rowBottom + 10);

  ctx.restore();
  if (round) {
    ctx.beginPath();
    ctx.arc(W / 2, H / 2, radius, 0, Math.PI * 2);
    ctx.strokeStyle = theme.panelBorder;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  return { level: levelName(p), centreIndex: Math.round(cam.centre), stretch: stretch(cam), blockBp };
}

// ---------------------------------------------------------------------------------------
// Ruler: vertical grid lines at round positions, numbered above the molecule.

function drawRuler(ctx: CanvasRenderingContext2D, input: FrameInput, from: number, to: number, labelY: number): void {
  const { camera: cam, theme, seq, width: W, height: H } = input;
  const n = seq.bases.length;
  const step = niceStep(cam.pxPerBp, 90);
  ctx.lineWidth = 1;
  ctx.font = '11px ui-sans-serif, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  for (const t of ticks(from, to, step, n, seq.circular)) {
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

function drawEnds(ctx: CanvasRenderingContext2D, input: FrameInput, cy: number, R: number): void {
  const { camera: cam, theme, seq, width: W } = input;
  ctx.strokeStyle = theme.muted;
  ctx.lineWidth = 1.5;
  for (const edge of [-0.5, seq.bases.length - 0.5]) {
    const x = bpToX(cam, edge, W);
    ctx.beginPath();
    ctx.moveTo(x, cy - R * 1.1);
    ctx.lineTo(x, cy + R * 1.1);
    ctx.stroke();
  }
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
function fogged(theme: Theme, c: RGBA, bin: number): RGBA {
  const front = (bin + 0.5) / BINS;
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

interface AtomItem { x: number; y: number; depth: number; r: number; sprite: CanvasImageSource }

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
  const k = ballScale(sx, sy); // px per Å for balls and lines (never stretched)
  const i0 = Math.floor(from);
  const i1 = Math.ceil(to);

  // Sprites for every (nucleotide, part, element, depth bin) used this frame.
  const spriteCache = new Map<number, CanvasImageSource>();
  const spriteFor = (base: Base, part: Part, el: Element, bin: number): CanvasImageSource => {
    const key = ((NT_INDEX[base] * 3 + PART_INDEX[part]) * 4 + ELEMENT_INDEX[el]) * BINS + bin;
    let s = spriteCache.get(key);
    if (!s) {
      s = sprites.ball(css(fogged(theme, atomColour(theme, base, part, el), bin)));
      spriteCache.set(key, s);
    }
    return s;
  };

  const atomsByBin: AtomItem[][] = Array.from({ length: BINS }, () => []);
  // Bond paths per bin and per colour (4 nucleotide colours, N, backbone) and H-bonds per bin.
  const bondPaths: Path2D[][] = Array.from({ length: BINS }, () => Array.from({ length: 6 }, () => new Path2D()));
  const hbondPaths: Path2D[] = Array.from({ length: BINS }, () => new Path2D());

  // Screen positions of each base pair's atoms (strand I and II), for bonds between pairs.
  const pos = new Map<number, { s1: Float64Array; s2: Float64Array; b1: Nucleotide; b2: Nucleotide }>();
  const placeAll = (t: readonly TemplateAtom[], i: number, out: Float64Array): void => {
    const rel = i - cam.centre;
    const turn = TWIST * wrapIndex(i, BP_PER_TURN) - cam.roll;
    for (let k = 0; k < t.length; k++) {
      const a = t[k]!;
      const ang = a.phi - turn;
      out[k * 3] = W / 2 + (rel + a.s / RISE) * p;
      out[k * 3 + 1] = cy - a.r * Math.sin(ang) * sy;
      out[k * 3 + 2] = a.r * Math.cos(ang);
    }
  };

  for (let i = i0; i <= i1; i++) {
    const b = baseAt(seq, i);
    if (b === null) continue;
    const n1: Nucleotide = b === 'N' ? 'A' : b;
    const n2: Nucleotide = complement(n1) as Nucleotide;
    const t1 = template(n1, 1);
    const t2 = template(n2, 2);
    const s1 = new Float64Array(t1.atoms.length * 3);
    const s2 = new Float64Array(t2.atoms.length * 3);
    placeAll(t1.atoms, i, s1);
    placeAll(t2.atoms, i, s2);
    pos.set(i, { s1, s2, b1: n1, b2: n2 });
    const shown1: Base = b;
    const shown2: Base = b === 'N' ? 'N' : n2;
    for (const [t, s, shown] of [[t1, s1, shown1], [t2, s2, shown2]] as const) {
      for (let k = 0; k < t.atoms.length; k++) {
        const a = t.atoms[k]!;
        const depth = s[k * 3 + 2]!;
        const bin = depthBin(depth);
        const r = BALL_RADIUS[ELEMENT_INDEX[a.element]]!;
        atomsByBin[bin]!.push({
          x: s[k * 3]!, y: s[k * 3 + 1]!, depth, r: r * k,
          sprite: spriteFor(shown, a.part, a.element, bin),
        });
      }
      const colourSlot = (part: Part): number => (part === 'base' ? NT_INDEX[shown] : 5);
      for (const [ka, kb] of t.bonds) {
        const a = t.atoms[ka]!;
        const bin = depthBin((s[ka * 3 + 2]! + s[kb * 3 + 2]!) / 2);
        const path = bondPaths[bin]![colourSlot(a.part === 'base' || t.atoms[kb]!.part === 'base' ? 'base' : 'sugar')]!;
        path.moveTo(s[ka * 3]!, s[ka * 3 + 1]!);
        path.lineTo(s[kb * 3]!, s[kb * 3 + 1]!);
      }
    }
    // Hydrogen bonds across the pair.
    if (b !== 'N') {
      for (const [an, bn] of hydrogenBonds(n1)) {
        const ka = t1.index[an]!;
        const kb = t2.index[bn]!;
        const bin = depthBin((s1[ka * 3 + 2]! + s2[kb * 3 + 2]!) / 2);
        hbondPaths[bin]!.moveTo(s1[ka * 3]!, s1[ka * 3 + 1]!);
        hbondPaths[bin]!.lineTo(s2[kb * 3]!, s2[kb * 3 + 1]!);
      }
    }
  }
  // Phosphodiester bonds between neighbouring nucleotides: O3' → next P.
  for (const [i, here] of pos) {
    for (const strand of [1, 2] as Strand[]) {
      const next = pos.get(i + NEXT_ON_STRAND[strand]);
      if (!next) continue;
      const tHere = template(strand === 1 ? here.b1 : here.b2, strand);
      const tNext = template(strand === 1 ? next.b1 : next.b2, strand);
      const sHere = strand === 1 ? here.s1 : here.s2;
      const sNext = strand === 1 ? next.s1 : next.s2;
      const ka = tHere.index["O3'"]!;
      const kb = tNext.index.P!;
      const bin = depthBin((sHere[ka * 3 + 2]! + sNext[kb * 3 + 2]!) / 2);
      bondPaths[bin]![5]!.moveTo(sHere[ka * 3]!, sHere[ka * 3 + 1]!);
      bondPaths[bin]![5]!.lineTo(sNext[kb * 3]!, sNext[kb * 3 + 1]!);
    }
  }

  const bondColours: RGBA[] = [
    ...(['A', 'C', 'G', 'T', 'N'] as Base[]).map((b) => parseColour(theme.nucleotides[b])),
    mix(parseColour(theme.backbone), parseColour(theme.ink), 0.2),
  ];
  const hb = parseColour(theme.hbond);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineCap = 'round';
  // The wireframe: thin lines of constant width, whatever the stretch.
  const bondWidth = Math.min(3, Math.max(1, 0.2 * k));
  for (let bin = 0; bin < BINS; bin++) {
    ctx.lineWidth = bondWidth;
    ctx.setLineDash([]);
    bondPaths[bin]!.forEach((path, slot) => {
      ctx.strokeStyle = css(fogged(theme, bondColours[slot]!, bin));
      ctx.stroke(path);
    });
    ctx.lineWidth = Math.max(0.6, bondWidth * 0.6);
    ctx.setLineDash([Math.max(1.5, k * 0.25), Math.max(1.5, k * 0.2)]);
    ctx.strokeStyle = css(fogged(theme, hb, bin), 1);
    ctx.stroke(hbondPaths[bin]!);
    ctx.setLineDash([]);
    const items = atomsByBin[bin]!;
    items.sort((a, b) => a.depth - b.depth);
    for (const it of items) ctx.drawImage(it.sprite, it.x - it.r, it.y - it.r, it.r * 2, it.r * 2);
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

function drawGenes(ctx: CanvasRenderingContext2D, input: FrameInput, from: number, to: number, top: number, alpha: number, visibleHalf: (y: number) => number): void {
  const { camera: cam, theme, seq, lanes, width: W } = input;
  const n = seq.bases.length;
  const laneH = GENE_LANE;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = '600 11px ui-sans-serif, system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  seq.genes.forEach((g, k) => {
    const span = geneSpan(g, n);
    const laps = seq.circular ? [Math.floor((from - span.end) / n) + 1, Math.floor((to - span.start) / n)] : [0, 0];
    for (let lap = laps[0]!; lap <= laps[1]!; lap++) {
      const a = span.start + lap * n;
      const b = span.end + lap * n;
      const x0 = bpToX(cam, a - 0.5, W);
      const x1 = bpToX(cam, b - 0.5, W);
      const y = top + (lanes[k] ?? 0) * (laneH + 4);
      const head = Math.min(9, (x1 - x0) * 0.4);
      const colour = theme.genes[k % theme.genes.length]!;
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

// ---------------------------------------------------------------------------------------
// Letters: strand I written 5'→3' above the molecule, strand II 3'→5' below it.

function drawLetters(ctx: CanvasRenderingContext2D, input: FrameInput, from: number, to: number, yTop: number, yBottom: number, alpha: number): void {
  const { camera: cam, theme, seq, width: W } = input;
  const size = Math.max(9, Math.min(16, cam.pxPerBp * 0.75));
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = `600 ${size}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = Math.floor(from); i <= Math.ceil(to); i++) {
    const b = baseAt(seq, i);
    if (b === null) continue;
    const x = bpToX(cam, i, W);
    ctx.fillStyle = theme.nucleotides[b];
    ctx.fillText(b, x, yTop);
    const c = complement(b);
    ctx.fillStyle = theme.nucleotides[c];
    ctx.fillText(c, x, yBottom);
  }
  ctx.restore();
}

/** 5′ and 3′ at each end of each strand's row, inside the window. */
function drawEndTags(ctx: CanvasRenderingContext2D, input: FrameInput, yTop: number, yBottom: number, halfChord: (y: number) => number): void {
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
  for (const [y, left, right] of [[yTop, '5′', '3′'], [yBottom, '3′', '5′']] as const) {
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
