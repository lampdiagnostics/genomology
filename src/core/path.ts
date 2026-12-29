/**
 * Paths: presentations along a sequence, as in sp4cetime (its ADR-0017). A path is a list of
 * points; each point is what was on screen when it was set: where on the sequence, the width
 * and height zooms, the turn, how far the viewer had flown aside or backed away, the pace,
 * the look, and an optional caption. Playing a path flies from each point to the next.
 *
 * Pure data and maths only: the schema, its validation for `.genomology.json` files, point
 * names, and how one point is blended into the next during a flight.
 */

/** How it looks: what is on screen that is not the camera. */
export interface PointLook {
  readonly themeId: string;
  readonly round: boolean;
  /** 0 everything showing; 1 no controls; 2 no writing at all (H). */
  readonly hidden: 0 | 1 | 2;
  readonly aminoAcids: boolean;
  readonly shading: boolean;
  readonly atomSize: number;
  readonly geneSides: 'strand' | 'outside';
}

/** The look every visit opens with; a file lists only what differs from it. */
export const DEFAULT_LOOK: PointLook = { themeId: 'dark', round: false, hidden: 0, aminoAcids: false, shading: true, atomSize: 0.3, geneSides: 'strand' };

export interface PathPoint {
  /** The base pair in the middle, as an index of the sequence itself (0 … length − 1, fractions allowed). */
  readonly centre: number;
  readonly pxPerBp: number;
  readonly pxPerAng: number;
  /** Turn about the level axis and swing about the upright one, radians. */
  readonly roll: number;
  readonly yaw: number;
  /** The viewer flown aside (px of the picture), and backed away past the whole wheel (1: not at all). */
  readonly panX: number;
  readonly panY: number;
  readonly away: number;
  /** The pace, base pairs a second toward 3′ (negative: toward 5′), and whether it was moving. */
  readonly speed: number;
  readonly playing: boolean;
  readonly look: PointLook;
  readonly caption: string;
  /** Seconds to stay here when the path plays by itself; a default if not given. */
  readonly pause?: number;
  /** Seconds the flight to this point takes; worked out from how far it is if not given. */
  readonly travel?: number;
}

export interface Path {
  readonly id: string;
  readonly name: string;
  /** ISO date and time it was started. */
  readonly created: string;
  /** The sequence it was made on: a path plays only on a sequence of the same length. */
  readonly sequence: { readonly name: string; readonly length: number };
  readonly points: readonly PathPoint[];
}

/** Seconds a path stays at a point when playing by itself, unless the point says otherwise. */
export const DEFAULT_PAUSE = 2;
export const FILE_VERSION = 1;
export const FILE_EXT = '.genomology.json';

/** Limits a file's numbers must keep to. */
const MAX_POINTS = 500;
const MAX_LENGTH = 4e9;
const MAX_PX = 400;
const MIN_PX = 1e-9;
const MAX_SPEED = 5e5;
const MAX_PAN = 2e4;
const MAX_AWAY = 8;
/** (And flown as near as an eighth: the picture eight times its size.) */
const MIN_AWAY = 1 / 8;
const MAX_SECONDS = 600;

export class PathError extends Error {}
function fail(where: string, what: string): never {
  throw new PathError(`This is not a path Genomology can fly: ${where}: ${what}.`);
}
const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
function num(x: unknown, where: string, lo: number, hi: number, fallback?: number): number {
  if (x === undefined && fallback !== undefined) return fallback;
  if (typeof x !== 'number' || !Number.isFinite(x)) fail(where, 'a number is missing');
  if (x < lo || x > hi) fail(where, `${x} is outside ${lo} to ${hi}`);
  return x;
}
function text(x: unknown, where: string, max: number, fallback?: string): string {
  if (x === undefined && fallback !== undefined) return fallback;
  if (typeof x !== 'string') fail(where, 'some words are missing');
  return x.slice(0, max);
}
function bool(x: unknown, where: string, fallback: boolean): boolean {
  if (x === undefined) return fallback;
  if (typeof x !== 'boolean') fail(where, 'must be true or false');
  return x;
}

/** START, 2, 3, … END (the last of a path of two or more). */
export function pointLabel(i: number, n: number): string {
  if (i === 0) return 'START';
  if (i === n - 1) return 'END';
  return String(i + 1);
}

/** One point as written in a file. Numbers are rounded to what the eye can see; the look only where it differs from the default. */
export interface FilePoint {
  /** The base pair in the middle, counted from 1 as on screen. */
  readonly at: number;
  /** Width and height zooms: px a base pair, px an ångström. */
  readonly zoom: readonly [number, number];
  /** Roll and swing, degrees (absent: level and side-on). */
  readonly turn?: readonly [number, number];
  /** Flown aside [x, y] px, and backed away (absent: neither). */
  readonly aside?: readonly [number, number];
  readonly away?: number;
  /** Base pairs a second toward 3′; 0 or absent: held. */
  readonly pace?: number;
  readonly look?: Partial<PointLook>;
  readonly caption?: string;
  readonly pause?: number;
  readonly travel?: number;
}
export interface PathFile {
  readonly genomology: 'path';
  readonly version: typeof FILE_VERSION;
  readonly name: string;
  readonly created: string;
  readonly sequence: { readonly name: string; readonly length: number };
  readonly points: readonly FilePoint[];
}

const round = (x: number, places: number): number => {
  const k = 10 ** places;
  return Math.round(x * k) / k;
};
/** To a number of significant figures (zooms run over many powers of ten). */
const sig = (x: number, figures = 5): number => (x === 0 ? 0 : Number(x.toPrecision(figures)));
const DEG = 180 / Math.PI;

export function toPathFile(path: Path): PathFile {
  const points = path.points.map((p): FilePoint => {
    const look: Record<string, unknown> = {};
    for (const key of Object.keys(DEFAULT_LOOK) as (keyof PointLook)[]) if (p.look[key] !== DEFAULT_LOOK[key]) look[key] = p.look[key];
    return {
      at: round(p.centre + 1, 2),
      zoom: [sig(p.pxPerBp), sig(p.pxPerAng)],
      ...(p.roll !== 0 || p.yaw !== 0 ? { turn: [round(p.roll * DEG, 2), round(p.yaw * DEG, 2)] as const } : {}),
      ...(p.panX !== 0 || p.panY !== 0 ? { aside: [round(p.panX, 1), round(p.panY, 1)] as const } : {}),
      ...(p.away !== 1 ? { away: sig(p.away, 4) } : {}),
      ...(p.playing && p.speed !== 0 ? { pace: p.speed } : {}),
      ...(Object.keys(look).length > 0 ? { look: look as Partial<PointLook> } : {}),
      ...(p.caption ? { caption: p.caption } : {}),
      ...(p.pause !== undefined ? { pause: p.pause } : {}),
      ...(p.travel !== undefined ? { travel: p.travel } : {}),
    };
  });
  return { genomology: 'path', version: FILE_VERSION, name: path.name, created: path.created, sequence: path.sequence, points };
}

function parseLook(x: unknown, where: string): PointLook {
  if (x === undefined) return DEFAULT_LOOK;
  if (!isObj(x)) fail(where, 'the look must be a list of settings');
  const hidden = num(x.hidden, `${where}.hidden`, 0, 2, DEFAULT_LOOK.hidden);
  if (hidden !== 0 && hidden !== 1 && hidden !== 2) fail(`${where}.hidden`, 'must be 0, 1 or 2');
  const sides = x.geneSides ?? DEFAULT_LOOK.geneSides;
  if (sides !== 'strand' && sides !== 'outside') fail(`${where}.geneSides`, 'must be "strand" or "outside"');
  return {
    themeId: text(x.themeId, `${where}.themeId`, 40, DEFAULT_LOOK.themeId),
    round: bool(x.round, `${where}.round`, DEFAULT_LOOK.round),
    hidden,
    aminoAcids: bool(x.aminoAcids, `${where}.aminoAcids`, DEFAULT_LOOK.aminoAcids),
    shading: bool(x.shading, `${where}.shading`, DEFAULT_LOOK.shading),
    atomSize: num(x.atomSize, `${where}.atomSize`, 0.05, 1, DEFAULT_LOOK.atomSize),
    geneSides: sides,
  };
}

function pair(x: unknown, where: string, lo: number, hi: number, fallback: readonly [number, number]): readonly [number, number] {
  if (x === undefined) return fallback;
  if (!Array.isArray(x) || x.length !== 2) fail(where, 'must be two numbers');
  return [num(x[0], where, lo, hi), num(x[1], where, lo, hi)];
}

/** Reads a `.genomology.json` file's contents (already parsed as JSON). Throws PathError, in plain words, if it is not one. */
export function parsePathFile(x: unknown): Path {
  if (!isObj(x) || x.genomology !== 'path') fail('the file', 'it does not say it is a Genomology path');
  if (x.version !== FILE_VERSION) fail('the file', `it is version ${String(x.version)}, and this app reads version ${FILE_VERSION}`);
  if (!isObj(x.sequence)) fail('the file', 'it does not say which sequence it was made on');
  const length = num(x.sequence.length, 'sequence.length', 1, MAX_LENGTH);
  if (!Array.isArray(x.points) || x.points.length === 0) fail('the file', 'it has no points');
  if (x.points.length > MAX_POINTS) fail('the file', `it has more than ${MAX_POINTS} points`);
  const points = x.points.map((raw: unknown, i): PathPoint => {
    const where = `point ${i + 1}`;
    if (!isObj(raw)) fail(where, 'it is not a point');
    const zoom = pair(raw.zoom, `${where}.zoom`, MIN_PX, MAX_PX, [1, 1]);
    if (raw.zoom === undefined) fail(`${where}.zoom`, 'the zooms are missing');
    const turn = pair(raw.turn, `${where}.turn`, -36000, 36000, [0, 0]);
    const aside = pair(raw.aside, `${where}.aside`, -MAX_PAN, MAX_PAN, [0, 0]);
    const pace = num(raw.pace, `${where}.pace`, -MAX_SPEED, MAX_SPEED, 0);
    return {
      centre: num(raw.at, `${where}.at`, 0.5, length + 0.5) - 1,
      pxPerBp: zoom[0],
      pxPerAng: zoom[1],
      roll: turn[0] / DEG,
      yaw: turn[1] / DEG,
      panX: aside[0],
      panY: aside[1],
      away: num(raw.away, `${where}.away`, MIN_AWAY, MAX_AWAY, 1),
      speed: pace === 0 ? 2 : pace,
      playing: pace !== 0,
      look: parseLook(raw.look, `${where}.look`),
      caption: text(raw.caption, `${where}.caption`, 400, ''),
      ...(raw.pause !== undefined ? { pause: num(raw.pause, `${where}.pause`, 0, MAX_SECONDS) } : {}),
      ...(raw.travel !== undefined ? { travel: num(raw.travel, `${where}.travel`, 0, MAX_SECONDS) } : {}),
    };
  });
  return {
    id: newPathId(),
    name: text(x.name, 'name', 120, 'A path'),
    created: text(x.created, 'created', 40, ''),
    sequence: { name: text(x.sequence.name, 'sequence.name', 200, ''), length },
    points,
  };
}

export function newPathId(): string {
  return `p${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`;
}

/** A file name for a path: its name in plain letters, and the extension. */
export function pathFileName(name: string): string {
  const base = name.normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '-').toLowerCase().slice(0, 60);
  return `${base || 'path'}${FILE_EXT}`;
}

/** Whether a file's name says it is a path. */
export function isPathFileName(name: string): boolean {
  return name.toLowerCase().endsWith(FILE_EXT);
}

/** The shorter way from angle a to angle b: b's equal nearest to a. */
export function nearestTurn(a: number, b: number): number {
  const turn = 2 * Math.PI;
  return b + Math.round((a - b) / turn) * turn;
}

/** On a circle, the index equal to `to` that is nearest to `from` (which may be any lap round); on a line, `to`. */
export function nearestLap(from: number, to: number, length: number, circular: boolean): number {
  return circular ? to + Math.round((from - to) / length) * length : to;
}

/** What a flight blends besides the place and the width zoom (which follow the flight's own curve). */
export interface Pose { readonly pxPerAng: number; readonly roll: number; readonly yaw: number; readonly panX: number; readonly panY: number; readonly away: number }

/** The pose a fraction `e` (0 … 1, already eased) of the way from a to b: zooms by ratio, the rest evenly, turns the shorter way. */
export function blendPose(a: Pose, b: Pose, e: number): Pose {
  const lin = (u: number, v: number): number => u + (v - u) * e;
  const log = (u: number, v: number): number => u * Math.pow(v / u, e);
  return {
    pxPerAng: log(a.pxPerAng, b.pxPerAng),
    roll: lin(a.roll, nearestTurn(a.roll, b.roll)),
    yaw: lin(a.yaw, nearestTurn(a.yaw, b.yaw)),
    panX: lin(a.panX, b.panX),
    panY: lin(a.panY, b.panY),
    away: log(a.away, b.away),
  };
}
