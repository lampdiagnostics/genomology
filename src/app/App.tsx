// The page: the shared state (sequence, theme, window shape, what is hidden), the keys,
// opening files, and the window with its controls.

import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { clamp, trueShapePxPerAng } from '../core/camera';
import { wheelPxPerBp } from '../core/wheel';
import { levelName, presetPxPerAng } from '../core/lod';
import { glide } from '../core/motion';
import { ATOM_SIZE_DEFAULT, type FrameInfo } from '../core/render';
import { buildComposition, partIndexAt } from '../core/sequence';
import { DEFAULT_SEQUENCE, THEMES, loadFromLibrary, loadLibrary, type LibraryEntry } from './data';
import type { Sequence } from '../core/sequence';
import { DnaCanvas, REVEAL_MS } from './DnaCanvas';
import { openFiles, type OpenedFile } from './files';
import { DEFAULT_LISTED, Pane, stepPace, type InfoKey } from './Pane';
import { PathBar, splitPathFiles, usePaths } from './paths';
import type { PointLook } from '../core/path';
import { MOST_AWAY, NEAR_WHEEL, ViewController, type HomeView } from './view';

/** Flying with W A S D R F: the keys, how fast the zoom grows (e-folds a second) and how fast the viewer moves across (px a second). */
const FLY_KEYS = ['w', 'a', 's', 'd', 'f', 'z', 'x'];
/** The arrows, at every zoom (the owner, 18 Dec 2026): ↑ and ↓, held, spin the wheel, or carry
 * you along the straight molecule, this many px a second (↑ toward 3′, as ▶▶ goes); ← and → set
 * the pace, as ◀◀ and ▶▶ do. With Shift, ↑ and ↓ zoom. */
const SPIN_RATE = 220;
const SPIN_KEYS = ['arrowup', 'arrowdown', 'arrowleft', 'arrowright'];
/** (With Shift, ↑ and ↓ zoom.) */
const ZOOM_KEYS = ['arrowup', 'arrowdown'];
/** Option + an arrow, held, turns the view at this rate, radians a second (F: three times),
 * picking up and gliding to a stop as flying does (the owner, 29 Dec 2026: it went in steps of 15°). */
const TURN_RATE = 1.1;
/** A press of Option + an arrow shorter than this, ms, is a tap: a quarter turn. */
const TAP_MS = 260;
const TURN_KEYS = ['arrowup', 'arrowdown', 'arrowleft', 'arrowright'];
/** How fast Shift + ↑ ↓ zoom, and Z and X bring the viewer nearer and farther: e-folds a second. */
const FLY_ZOOM = 0.7;
const FLY_SPEED = 380;

/** What H (or a tap) hides: nothing, the controls, the controls and the labels. */
export type Hidden = 0 | 1 | 2;

/** The opening (the owner, 17 Dec 2026, as in sp4cetime): the helix alone, drifting by, no words and no
 * controls, for this long; then they fade in together. */
const QUIET_OPENING_MS = 3000;
/** A link that opens on something of its own is not given the quiet opening (as in sp4cetime). */
const plainOpening = (): boolean => typeof window !== 'undefined' && !window.location.search;
/** Where ? How to opens. */
export type HelpAt = 'top' | 'beta' | 'files';

/** The ▷ Paths panel is fetched when it is first opened. */
const PathsPanel = lazy(() => import('./PathsPanel'));

const openingPx = (): number => (window.innerWidth < 700 ? 26 : 34);

export function App() {
  const [opened, setOpened] = useState<OpenedFile | null>(null);
  // The model shown when no file is open: PhiX174 (0), or one fetched from the library (its place in the list, from 1).
  const [library, setLibrary] = useState<readonly LibraryEntry[]>([]);
  const [picked, setPicked] = useState<{ k: number; seq: Sequence } | null>(null);
  const asked = useRef(0);
  useEffect(() => { void loadLibrary().then(setLibrary); }, []);
  const model = picked ? picked.k : 0;
  const models = useMemo(() => [{ name: DEFAULT_SEQUENCE.name, title: DEFAULT_SEQUENCE.title, bases: DEFAULT_SEQUENCE.bases.length }, ...library], [library]);
  const seq = opened ? opened.seq : (picked?.seq ?? DEFAULT_SEQUENCE);
  const comp = useMemo(() => buildComposition(seq), [seq]);
  const [themeId, setThemeId] = useState('dark');
  const theme = THEMES.find((t) => t.id === themeId) ?? THEMES[0]!;
  const phone = useIsPhone();
  const [roundPref, setRound] = useState(false); // the full window first; the round one is in ☰ More › Look
  const round = roundPref && !phone;
  const [atomSize, setAtomSize] = useState(ATOM_SIZE_DEFAULT);
  const [shading, setShading] = useState(true);
  /** The molecule shown upright, top to bottom (☰ More › Look); lying across the window unless ticked. */
  const [upright, setUpright] = useState(false);
  const uprightRef = useRef(upright);
  uprightRef.current = upright;
  /** The amino acids' rows are always there (the owner, 29 December 2026): there is no tick box. */
  const aminoAcids = true;
  const [hints, setHints] = useState(false);
  /** Genes are always thrown off their own strand's side (the owner, 29 December 2026): there is no choice in the menu. */
  const geneSides = 'strand' as const;
  const [listed, setListed] = useState<ReadonlySet<InfoKey>>(DEFAULT_LISTED);
  const [hidden, setHidden] = useState<Hidden>(() => (plainOpening() ? 2 : 0));
  /** The quiet opening: true until the controls and the words have begun to fade in. */
  const [quiet, setQuiet] = useState<boolean>(plainOpening);
  /** When they began to fade in, by the frame clock (null: no fade, they are simply there). */
  const [revealedAt, setRevealedAt] = useState<number | null>(null);
  const revealedBy = useRef(0);
  const [more, setMoreOnly] = useState(false);
  const [pathsOpen, setPathsOpenOnly] = useState(false);
  // (☰ More and ▷ Paths open in the same place: one at a time.)
  const setMore = useCallback((open: boolean | ((was: boolean) => boolean)) => {
    setMoreOnly(open);
    setPathsOpenOnly(false);
  }, []);
  const setPathsOpen = useCallback((open: boolean | ((was: boolean) => boolean)) => {
    setPathsOpenOnly(open);
    setMoreOnly(false);
  }, []);
  const [help, setHelp] = useState<HelpAt | null>(null);
  const [info, setInfo] = useState<FrameInfo | null>(null);
  const infoRef = useRef(info);
  infoRef.current = info;
  const [note, setNote] = useState<{ text: string; bad: boolean } | null>(null);
  const [dragging, setDragging] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  // Every visit opens the same way: the start of the sequence, atoms, true shape, moving 5′→3′.
  // A single sequence opened later keeps the zoom and pace (and, if it is the same molecule, the place).
  // A file of several opens on the whole of it, so that every one can be seen and chosen.
  const carry = useRef<{ view: ViewController; keepPlace: boolean } | null>(null);
  const view = useMemo(() => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const n = seq.bases.length;
    const prev = carry.current;
    carry.current = null;
    const visible = prev ? prev.view.visibleWidth : w;
    const lowest = wheelPxPerBp(n, visible, h);
    const whole = !!seq.parts && !prev?.keepPlace;
    const pxPerBp = whole ? lowest : prev ? clamp(prev.view.pxPerBp, lowest, openingPx()) : openingPx();
    const v = new ViewController(n, seq.circular, {
      centre: whole ? (n - 1) / 2 : prev?.keepPlace ? clamp(prev.view.camera().centre, 0, n - 1) : 0,
      pxPerBp,
      pxPerAng: whole ? presetPxPerAng('Whole', pxPerBp, h) : prev ? prev.view.pxPerAng : trueShapePxPerAng({ centre: 0, pxPerBp, pxPerAng: 1, roll: 0 }, h),
      speed: prev ? prev.view.motion.speed : 2,
    });
    v.wholeAtStart = whole;
    v.maxPx = openingPx(); // (nothing zooms in past the opening view)
    if (prev) {
      v.roll = prev.view.roll;
      v.motion = { ...v.motion, playing: whole ? false : prev.view.motion.playing };
      v.visibleWidth = visible;
    }
    v.width = w;
    v.height = h;
    return v;
  }, [seq]);
  const viewRef = useRef(view);
  viewRef.current = view;

  const [, setVersion] = useState(0);
  useEffect(() => view.subscribe(() => setVersion((n) => n + 1)), [view]);

  // Choosing one of a file's sequences flies to it, whole, in the middle of the window.
  const pickPart = useCallback((index: number) => {
    const part = seq.parts?.[index];
    if (!part) return;
    const px = clamp((view.visibleWidth * 0.9) / part.length, view.minPx, view.maxPx);
    view.flyToIndex(part.start + (part.length - 1) / 2, px);
    view.heightTo(presetPxPerAng(px <= view.minPx * 1.05 ? 'Whole' : levelName(px), px, view.height));
  }, [seq, view]);
  const stepPart = useCallback((d: number) => {
    if (!seq.parts) return;
    const here = Math.max(0, partIndexAt(seq, Math.round(view.centreNow())));
    // Round the wheel: after the last comes the first.
    const count = seq.parts.length;
    pickPart(seq.circular ? (((here + d) % count) + count) % count : clamp(here + d, 0, count - 1));
  }, [seq, view, pickPart]);
  const pickModel = useCallback((k: number) => {
    const mine = ++asked.current;
    const entry = library[k - 1];
    if (!entry) { setOpened(null); setPicked(null); return; }
    setNote({ text: `Fetching ${entry.name}…`, bad: false });
    loadFromLibrary(entry).then((got) => {
      if (mine !== asked.current) return;
      setOpened(null);
      setPicked({ k, seq: got });
      setNote(null);
    }, (err: unknown) => {
      if (mine === asked.current) setNote({ text: `${entry.name} could not be fetched${err instanceof Error ? `: ${err.message}` : '.'}`, bad: true });
    });
  }, [library]);
  const closeFile = useCallback(() => {
    setOpened(null);
    setNote(null);
  }, []);

  const openedRef = useRef(opened);
  const pathsRef = useRef<ReturnType<typeof usePaths> | null>(null);
  openedRef.current = opened;
  const open = useCallback(async (all: readonly File[]) => {
    // (A path's file goes to ▷ Paths; everything else is a sequence or its labelling.)
    const { paths: pathFiles, others: files } = splitPathFiles(all);
    if (pathFiles.length > 0) void pathsRef.current?.openFiles(pathFiles);
    if (files.length === 0) return;
    setNote({ text: `Opening ${files.map((f) => f.name).join(', ')}…`, bad: false });
    try {
      const before = openedRef.current;
      const f = await openFiles(files, before);
      // Annotation laid on what is open keeps the view; a new sequence starts afresh.
      carry.current = { view: viewRef.current, keepPlace: !!before && f.seq.bases === before.seq.bases };
      setOpened(f);
      setNote({ text: f.note, bad: false });
    } catch (err) {
      setNote({ text: err instanceof Error ? err.message : 'That file could not be opened.', bad: true });
    }
  }, []);
  const chooseFile = useCallback(() => fileInput.current?.click(), []);
  useEffect(() => {
    if (!note) return;
    const t = window.setTimeout(() => setNote(null), note.bad ? 9000 : 6000);
    return () => clearTimeout(t);
  }, [note]);

  // A file dragged over the window can be dropped anywhere on it.
  useEffect(() => {
    let depth = 0;
    const hasFiles = (e: DragEvent): boolean => !!e.dataTransfer && [...e.dataTransfer.types].includes('Files');
    const enter = (e: DragEvent): void => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth++;
      setDragging(true);
    };
    const over = (e: DragEvent): void => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
    };
    const leave = (e: DragEvent): void => {
      if (!hasFiles(e)) return;
      depth = Math.max(0, depth - 1);
      if (depth === 0) setDragging(false);
    };
    const drop = (e: DragEvent): void => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth = 0;
      setDragging(false);
      void open([...(e.dataTransfer?.files ?? [])]);
    };
    window.addEventListener('dragenter', enter);
    window.addEventListener('dragover', over);
    window.addEventListener('dragleave', leave);
    window.addEventListener('drop', drop);
    return () => {
      window.removeEventListener('dragenter', enter);
      window.removeEventListener('dragover', over);
      window.removeEventListener('dragleave', leave);
      window.removeEventListener('drop', drop);
    };
  }, [open]);

  // The opening: for three seconds the picture alone; then the controls and the words fade in
  // together. A key or a press brings them at once (and does nothing else to what is hidden).
  const revealRef = useRef<() => void>(() => {});
  revealRef.current = () => {
    if (!quiet) return;
    const now = performance.now();
    revealedBy.current = now;
    setQuiet(false);
    setHidden(0);
    setRevealedAt(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? null : now);
  };
  useEffect(() => {
    if (!plainOpening()) return;
    const reveal = (): void => revealRef.current();
    const t = window.setTimeout(reveal, QUIET_OPENING_MS);
    window.addEventListener('keydown', reveal, true);
    window.addEventListener('pointerdown', reveal, true);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('keydown', reveal, true);
      window.removeEventListener('pointerdown', reveal, true);
    };
  }, []);
  useEffect(() => {
    if (revealedAt === null) return;
    const t = window.setTimeout(() => setRevealedAt(null), REVEAL_MS + 100);
    return () => window.clearTimeout(t);
  }, [revealedAt]);
  /** The key or the tap that ended the quiet opening does not also hide what it brought. */
  const justRevealed = (): boolean => performance.now() - revealedBy.current < 700;

  // Paths (as in sp4cetime): each point keeps the look with the view, and playing a path puts it back.
  const look = useMemo<PointLook>(() => ({ themeId: theme.id, round: roundPref, hidden, aminoAcids, shading, atomSize, geneSides }), [theme.id, roundPref, hidden, aminoAcids, shading, atomSize, geneSides]);
  const paths = usePaths({
    view, seq, theme, look,
    applyLook: (l, recording) => {
      if (THEMES.some((t) => t.id === l.themeId)) setThemeId(l.themeId);
      setRound(l.round);
      setHidden(recording ? (Math.max(1, l.hidden) as Hidden) : l.hidden);
      setShading(l.shading);
      setAtomSize(l.atomSize);
      if (recording) {
        setMoreOnly(false);
        setPathsOpenOnly(false);
      }
    },
    showControls: () => setHidden(0),
    say: (text, bad) => setNote({ text, bad: !!bad }),
  });
  pathsRef.current = paths;
  // Taking the controls while a path is flown holds it where it is (Enter plays on).
  useEffect(() => {
    const onCanvas = (e: Event): void => {
      if (e.target instanceof HTMLCanvasElement) pathsRef.current?.interrupt();
    };
    const onKey = (e: KeyboardEvent): void => {
      const k = e.key.toLowerCase();
      if ((FLY_KEYS.includes(k) || k.startsWith('arrow') || k === '+' || k === '-' || k === '=' || k === '0' || k === 'home') && !e.metaKey && !e.ctrlKey) pathsRef.current?.interrupt();
    };
    window.addEventListener('pointerdown', onCanvas, true);
    window.addEventListener('wheel', onCanvas, { capture: true, passive: true });
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('pointerdown', onCanvas, true);
      window.removeEventListener('wheel', onCanvas, true);
      window.removeEventListener('keydown', onKey, true);
    };
  }, []);

  const cycleHidden = useCallback(() => { if (!justRevealed()) setHidden((h) => ((h + 1) % 3) as Hidden); }, []);
  const onTap = useCallback(() => {
    if (justRevealed()) return;
    if (more) setMore(false);
    else setHidden((h) => (h === 0 ? 1 : 0));
  }, [more]);
  // Home: the opening view, or the view set as Home (☰ More › Go to… › Set as Home) for this sequence.
  const [homeAt, setHomeAt] = useState<HomeView | null>(null);
  const homeAtRef = useRef(homeAt);
  homeAtRef.current = homeAt;
  useEffect(() => setHomeAt(null), [seq]);
  const home = useCallback(() => view.home(openingPx(), homeAtRef.current ?? undefined), [view]);
  const setHomeHere = useCallback((on: boolean) => setHomeAt(on ? view.snapshot() : null), [view]);

  // The keys that are held (the owner, 29 Dec 2026). W A S D move the viewer up, left, down and
  // right, so the picture goes the other way: the keyboard's way of taking hold of the molecule
  // and putting it anywhere in the window. Z and X bring the viewer nearer and farther: the
  // picture larger or smaller just as it is, its shape and its scale unchanged. ↑ and ↓ travel
  // along the sequence (spin the wheel); with Shift they zoom, in and out through the levels of
  // detail; with Option the arrows turn the view. F, held with any of them, is three times as fast.
  useEffect(() => {
    const held = new Set<string>();
    const pressed = new Map<string, number>();
    let frame = 0;
    let last = 0;
    const typing = (t: EventTarget | null): boolean =>
      t instanceof HTMLElement && (t.tagName === 'SELECT' || t.tagName === 'TEXTAREA' || (t instanceof HTMLInputElement && t.type !== 'checkbox' && t.type !== 'range'));
    // Each has a speed of its own (1: full speed; 3 with F), which picks up quickly while its key
    // is held and comes slowly to a stop when it is let go (core glide).
    const vel = { spin: 0, zoom: 0, near: 0, round: 0, up: 0, tilt: 0, swing: 0 };
    const weight = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1;
    const fly = (now: number): void => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const fast = held.has('f');
      const want = (plus: string, minus: string): number => ((held.has(plus) ? 1 : 0) - (held.has(minus) ? 1 : 0)) * (fast ? 3 : 1);
      // (Up and right are forward, down and left are back.)
      vel.spin = glide(vel.spin, Math.max(-3, Math.min(3, want('arrowup', 'arrowdown') + want('arrowright', 'arrowleft'))), dt, weight);
      vel.zoom = glide(vel.zoom, want('zoom:arrowup', 'zoom:arrowdown'), dt, weight);
      vel.near = glide(vel.near, want('z', 'x'), dt, weight);
      vel.round = glide(vel.round, want('a', 'd'), dt, weight);
      vel.up = glide(vel.up, want('w', 's'), dt, weight);
      vel.tilt = glide(vel.tilt, want('turn:arrowup', 'turn:arrowdown'), dt, weight);
      vel.swing = glide(vel.swing, want('turn:arrowright', 'turn:arrowleft'), dt, weight);
      const { spin, zoom, near, round, up, tilt, swing } = vel;
      // ↑ and ↓ spin the wheel: the sequence goes round under the viewer, whose view stays put.
      // Along the straight molecule the same keys carry you along it.
      if (spin) view.panBy((spin * SPIN_RATE * dt) / view.pxPerBp);
      // Shift + ↑ ↓: the zoom (in as far as the opening view; out to the genes and the wheel).
      if (zoom) view.zoomWidthAbout(Math.exp(FLY_ZOOM * zoom * dt), view.width / 2);
      // Z and X: nearer and farther, the picture as it is. (From the straight molecule there is
      // less to back away for than from the wheel: to half its size.)
      // (Round the circle the viewer may not come nearer than NEAR_WHEEL of the way, and stops
      // dead there: the owner, 30 Dec 2026, who did not want to be pushed back.)
      // (They are put back out by the canvas as it draws: DnaCanvas, `bounceOut`.)
      const onWheel = !!infoRef.current?.wheel;
      if (near) view.flyNear(Math.exp(FLY_ZOOM * near * dt), onWheel ? MOST_AWAY : 2, onWheel ? NEAR_WHEEL : undefined);
      // W A S D: the viewer moves, and the picture the other way; nothing turns or travels.
      const px = (FLY_SPEED * dt) / view.mag;
      // (Upright, the picture is turned a quarter: across the window is up the picture.)
      if (round || up) {
        const [mx, my] = uprightRef.current ? [-up * px, round * px] : [-round * px, -up * px];
        view.flyBy(mx, my);
      }
      // Option + the arrows turn the view: about the level axis and about the upright one.
      // (Held, or scrolled: tapped, a quarter turn; see `up` below.)
      if (tilt) view.rollBy(tilt * TURN_RATE * dt);
      if (swing) view.yawBy(swing * TURN_RATE * dt);
      frame = held.size > 0 || spin || zoom || near || round || up || tilt || swing ? requestAnimationFrame(fly) : 0;
    };
    const down = (e: KeyboardEvent): void => {
      const k = e.key.toLowerCase();
      const turning = e.altKey && TURN_KEYS.includes(k);
      const zooming = e.shiftKey && !e.altKey && ZOOM_KEYS.includes(k);
      if (!(FLY_KEYS.includes(k) || SPIN_KEYS.includes(k) || turning) || e.metaKey || e.ctrlKey || (e.altKey && !turning) || typing(e.target)) return;
      e.preventDefault();
      held.add(turning ? `turn:${k}` : zooming ? `zoom:${k}` : k);
      if (turning && !e.repeat) pressed.set(k, performance.now());
      if (!frame) {
        last = performance.now();
        frame = requestAnimationFrame(fly);
      }
    };
    const up = (e: KeyboardEvent): void => {
      const k = e.key.toLowerCase();
      // Option + an arrow, tapped: the whole view turns a quarter that way, to the next of the
      // four square views (face-on, edge-on, from behind, edge-on), and stops there (the owner,
      // 30 Dec 2026). Held longer than a tap, it turns for as long as it is held.
      const since = pressed.get(k);
      pressed.delete(k);
      if (since !== undefined && held.has(`turn:${k}`) && performance.now() - since < TAP_MS) {
        const q = Math.PI / 2;
        const way = k === 'arrowup' || k === 'arrowright' ? 1 : -1;
        const tilts = k === 'arrowup' || k === 'arrowdown';
        const now = tilts ? view.camera().roll : view.camera().yaw ?? 0;
        const to = way > 0 ? (Math.floor(now / q + 0.02) + 1) * q : (Math.ceil(now / q - 0.02) - 1) * q;
        if (tilts) { vel.tilt = 0; view.rollBy(to - now, true); } else { vel.swing = 0; view.yawBy(to - now, true); }
      }
      held.delete(k);
      held.delete(`turn:${k}`);
      held.delete(`zoom:${k}`);
      if (e.key === 'Alt') for (const t of TURN_KEYS) held.delete(`turn:${t}`);
      if (e.key === 'Shift') for (const t of ZOOM_KEYS) held.delete(`zoom:${t}`);
    };
    const drop = (): void => held.clear();
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', drop);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', drop);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [view]);

  // A sideways swipe anywhere on the page (over the title, the dock or a menu as much as over the
  // molecule) is the app's, never the browser's: the browser would take it to go back a page or
  // to the next tab (the owner, 29 Dec 2026). Nothing in the app scrolls sideways, so nothing is lost.
  useEffect(() => {
    const sideways = (e: WheelEvent): void => {
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) e.preventDefault();
    };
    window.addEventListener('wheel', sideways, { capture: true, passive: false });
    return () => window.removeEventListener('wheel', sideways, true);
  }, []);

  // Keys. Option (Alt) is the one key that turns; no letter is bound with Command or Ctrl.
  useEffect(() => {
    const key = (e: KeyboardEvent): void => {
      const t = e.target as HTMLElement | null;
      // Typing in a field is typing; a ticked box still lets the keys through (but keeps Space).
      const box = t instanceof HTMLInputElement && t.type === 'checkbox';
      if (t instanceof HTMLInputElement && t.type === 'range' && e.key.startsWith('Arrow')) return;
      if (t && !box && !(t instanceof HTMLInputElement && t.type === 'range') && (t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA')) return;
      if (box && e.key === ' ') return;
      if (e.metaKey || e.ctrlKey) return;
      if (e.altKey) {
        // (Option + the arrows turn the view, held: the flying loop above has them.)
        if (e.key.startsWith('Arrow')) e.preventDefault();
        return;
      }
      // ↑ ↓, held, spin the wheel or travel along the straight molecule (the flying loop above
      // has them), and ← → set the pace, one step a press, as ◀◀ and ▶▶ do (a key held down is one press).
      if (e.key.startsWith('Arrow')) {
        e.preventDefault();
        return;
      }
      switch (e.key.length === 1 ? e.key.toLowerCase() : e.key) {
        case '+': case '=': view.zoomWidthAbout(1.25, view.width / 2); break;
        case '-': case '_': view.zoomWidthAbout(1 / 1.25, view.width / 2); break;
        case 't': view.trueShape(); break;
        case '0': case 'Home': home(); break;
        case 'j': stepPace(view, -1); break;
        case 'l': stepPace(view, 1); break;
        case 'k': view.setPlaying(!view.motion.playing); break;
        case ' ':
          // Space plays and pauses, unless a button chosen with the keyboard has focus.
          if (t && t.tagName === 'BUTTON' && t.matches(':focus-visible')) return;
          view.setPlaying(!view.motion.playing);
          break;
        case 'h': cycleHidden(); break;
        case 'm': setMore((m) => !m); break;
        case 'p': setPathsOpen((o) => !o); break;
        case 'Enter': {
          // Enter, as in sp4cetime: while a path is being made, it adds what is on screen; while
          // one is showing, it plays on or holds; otherwise it plays the first of yours.
          if (t && (t.tagName === 'BUTTON' || t.tagName === 'A')) return;
          const ps = pathsRef.current;
          if (!ps) return;
          if (ps.making) ps.add();
          else if (ps.showing) ps.toggleAuto();
          else {
            const first = ps.saved.find((p) => ps.fits(p));
            if (!first) return;
            ps.play(first);
          }
          break;
        }
        case 'o': chooseFile(); break;
        case '?': setHelp('top'); break;
        case 'PageUp': case ',': stepPart(-1); break;
        case 'PageDown': case '.': stepPart(1); break;
        case 'Escape': setHelp(null); setMore(false); pathsRef.current?.stop(); return;
        default: return;
      }
      e.preventDefault();
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [view, cycleHidden, home, chooseFile, stepPart]);

  const style = {
    '--bg': theme.background,
    '--outside': theme.outside,
    '--ink': theme.ink,
    '--muted': theme.muted,
    '--panel': theme.panel,
    '--panel-border': theme.panelBorder,
    '--accent': theme.accent,
    '--nt-a': theme.nucleotides.A,
    '--nt-c': theme.nucleotides.C,
    '--nt-g': theme.nucleotides.G,
    '--nt-t': theme.nucleotides.T,
  } as React.CSSProperties;

  return (
    <div className={`page theme-${theme.id}${phone ? ' phone' : ''}${revealedAt !== null ? ' revealing' : ''}`} style={style}>
      <DnaCanvas
        view={view} seq={seq} comp={comp} theme={theme}
        round={round} labels={hidden < 2} labelsFrom={revealedAt} atomSize={atomSize} shading={shading} aminoAcids={aminoAcids} upright={upright} geneSides={geneSides}
        onPick={pickPart} onInfo={setInfo} onTap={onTap}
      />
      <Pane
        view={view} seq={seq} comp={comp} info={info} themes={THEMES} theme={theme} setTheme={setThemeId}
        round={roundPref} setRound={setRound} phone={phone}
        atomSize={atomSize} setAtomSize={setAtomSize} shading={shading} setShading={setShading} upright={upright} setUpright={setUpright} hints={hints} setHints={setHints} listed={listed} setListed={setListed}
        hidden={hidden} quiet={quiet} more={more} setMore={setMore} pathsOpen={pathsOpen} setPathsOpen={setPathsOpen} help={help} setHelp={setHelp}
        opened={opened} pickPart={pickPart} models={models} model={model} pickModel={pickModel}
        closeFile={closeFile} chooseFile={chooseFile} home={home} homeSet={homeAt !== null} setHomeHere={setHomeHere}
      />
      {pathsOpen && hidden === 0 && !quiet && <Suspense fallback={null}><PathsPanel paths={paths} seq={seq} close={() => setPathsOpen(false)} chooseFile={chooseFile} /></Suspense>}
      <PathBar paths={paths} hidden={hidden !== 0} />
      {note && hidden === 0 && (
        <div className={`top-line${note.bad ? ' bad' : ''}`} role="status">{note.text}</div>
      )}
      {dragging && (
        <div className="drop-veil" aria-hidden="true">
          <div className="drop-card">
            <b>Drop to open</b>
            <span>FASTA, FASTQ, GenBank or GFF, or a path · it stays on this computer</span>
          </div>
        </div>
      )}
      <input
        ref={fileInput} type="file" hidden multiple
        accept=".fasta,.fa,.fna,.ffn,.fas,.fsa,.fastq,.fq,.gbk,.gb,.gbff,.genbank,.gff,.gff3,.gz,.txt,.seq,.json"
        onChange={(e) => {
          void open([...(e.target.files ?? [])]);
          e.target.value = '';
        }}
      />
    </div>
  );
}

function useIsPhone(): boolean {
  const q = '(max-width: 640px), (max-height: 500px)';
  const [phone, setPhone] = useState(() => matchMedia(q).matches);
  useEffect(() => {
    const m = matchMedia(q);
    const on = (): void => setPhone(m.matches);
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);
  return phone;
}
