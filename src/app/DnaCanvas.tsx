// The canvas: frame loop and gestures. Each gesture does one thing (move along the
// sequence, turn the molecule, zoom the width or the height), chosen when it starts and
// held until it ends.
//   Mouse: a drag travels; Option (Alt) + drag, or the right button, turns the molecule.
//   Wheel: zooms the width; Shift + wheel the height; a sideways slide travels.
//   Touch: one finger sideways travels, up or down zooms; two fingers pinch (width or
//          height) or, moved together up or down, turn.

import { useEffect, useRef } from 'react';
import { levels } from '../core/lod';
import { ease } from '../core/motion';
import { drawFrame, type FrameInfo, type Stack, type StackHit, type StackItem } from '../core/render';
import { contigProfile, type Composition, type Sequence } from '../core/sequence';
import type { Theme } from '../core/theme';
import { createSprites } from './sprites';
import type { ViewController } from './view';

interface Props {
  view: ViewController;
  seq: Sequence;
  comp: Composition;
  lanes: readonly number[];
  theme: Theme;
  round: boolean;
  labels: boolean;
  atomSize: number;
  shading: boolean;
  /** Every sequence of the opened file (one or none: no stack). */
  contigs: readonly Sequence[];
  contigIndex: number;
  longest: number;
  onPick: (index: number) => void;
  onInfo: (info: FrameInfo) => void;
  onTap: () => void;
}

type Lock = 'none' | 'pan' | 'roll' | 'yaw' | 'width' | 'height';

const PROFILE_BINS = 64;
const NEIGHBOURS = 4;
const SLIDE_MS = 450;
const profiles = new WeakMap<Sequence, Uint32Array>();
function profileOf(s: Sequence): Uint32Array {
  let p = profiles.get(s);
  if (!p) profiles.set(s, (p = contigProfile(s.bases, PROFILE_BINS)));
  return p;
}
const item = (contigs: readonly Sequence[], index: number): StackItem => {
  const s = contigs[index]!;
  return { index, name: s.name, length: s.bases.length, profile: profileOf(s) };
};

export function DnaCanvas(props: Props) {
  const { view, seq, contigIndex } = props;
  const ref = useRef<HTMLCanvasElement>(null);
  const live = useRef(props);
  live.current = props;
  const hits = useRef<readonly StackHit[]>([]);
  // A change of sequence slides in from the side of the stack it came from.
  const slide = useRef({ dir: 0, t0: 0 });
  const lastIndex = useRef(contigIndex);
  if (lastIndex.current !== contigIndex) {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    slide.current = { dir: reduced ? 0 : Math.sign(contigIndex - lastIndex.current), t0: performance.now() };
    lastIndex.current = contigIndex;
  }

  // Frame loop.
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const sprites = createSprites();
    let raf = 0;
    let dprCap = Math.min(2, window.devicePixelRatio || 1);
    let slow = 0;
    let lastInfo = 0;
    const frame = (): void => {
      raf = requestAnimationFrame(frame);
      const t0 = performance.now();
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      const dpr = dprCap;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      view.width = w;
      view.height = h;
      const p = live.current;
      view.visibleWidth = p.round ? Math.min(w, h) - 12 : w;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      let stack: Stack | undefined;
      if (p.contigs.length > 1) {
        const i = p.contigIndex;
        const before: StackItem[] = [];
        const after: StackItem[] = [];
        for (let k = 1; k <= NEIGHBOURS; k++) {
          if (i - k >= 0) before.push(item(p.contigs, i - k));
          if (i + k < p.contigs.length) after.push(item(p.contigs, i + k));
        }
        const u = slide.current.dir === 0 ? 1 : Math.min(1, (t0 - slide.current.t0) / SLIDE_MS);
        if (u >= 1) slide.current.dir = 0;
        stack = {
          before, after,
          moreBefore: Math.max(0, i - NEIGHBOURS),
          moreAfter: Math.max(0, p.contigs.length - 1 - i - NEIGHBOURS),
          longest: p.longest,
          slide: slide.current.dir * (1 - ease(u)),
        };
      }
      const info = drawFrame(ctx, {
        width: w, height: h, camera: view.camera(t0), theme: p.theme, seq: p.seq, comp: p.comp,
        lanes: p.lanes, round: p.round, labels: p.labels, sprites, atomSize: p.atomSize, shading: p.shading,
        ...(stack ? { stack } : {}),
      });
      hits.current = info.stackHits;
      if (t0 - lastInfo > 120) {
        lastInfo = t0;
        p.onInfo(info);
      }
      // Adaptive resolution: draw fewer pixels while frames are slow.
      const dt = performance.now() - t0;
      slow = dt > 28 ? slow + 1 : Math.max(0, slow - 1);
      if (slow > 20 && dprCap > 1) {
        dprCap = Math.max(1, dprCap - 0.5);
        slow = 0;
      }
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [view]);

  // Gestures.
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const pointers = new Map<number, { x: number; y: number }>();
    let lock: Lock = 'none';
    let start = { x: 0, y: 0, centre: 0, roll: 0, yaw: 0, px: 0, pa: 0, spanX: 0, spanY: 0, midY: 0 };
    let moved = false;
    let turning = false;
    const atomsNow = (): boolean => levels(view.pxPerBp).atoms > 0.5;
    const spans = (): { x: number; y: number; cx: number; cy: number } => {
      const ps = [...pointers.values()];
      const a = ps[0]!;
      const b = ps[1] ?? a;
      return { x: Math.abs(a.x - b.x), y: Math.abs(a.y - b.y), cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 };
    };
    const hitAt = (x: number, y: number): StackHit | undefined =>
      hits.current.find((h) => x >= h.x0 && x <= h.x1 && y >= h.y0 && y <= h.y1);
    const down = (e: PointerEvent): void => {
      canvas.setPointerCapture(e.pointerId);
      const r = canvas.getBoundingClientRect();
      pointers.set(e.pointerId, { x: e.clientX - r.left, y: e.clientY - r.top });
      const cam = view.camera();
      const s = spans();
      const first = [...pointers.values()][0]!;
      start = { x: first.x, y: first.y, centre: cam.centre, roll: cam.roll, yaw: cam.yaw ?? 0, px: cam.pxPerBp, pa: cam.pxPerAng, spanX: s.x, spanY: s.y, midY: s.cy };
      lock = 'none';
      turning = e.altKey || e.button === 2;
      moved = pointers.size > 1;
    };
    const move = (e: PointerEvent): void => {
      const r = canvas.getBoundingClientRect();
      const x = e.clientX - r.left;
      const y = e.clientY - r.top;
      if (!pointers.has(e.pointerId)) {
        canvas.style.cursor = hitAt(x, y) ? 'pointer' : '';
        return;
      }
      pointers.set(e.pointerId, { x, y });
      const turnBy = (dy: number): void => view.rollBy(start.roll - (dy / (view.height / 2)) * Math.PI - view.roll);
      if (pointers.size === 1) {
        const dx = x - start.x;
        const dy = y - start.y;
        if (lock === 'none' && Math.hypot(dx, dy) > 5) {
          moved = true;
          // Option + drag: up and down turns it about its own axis; at the Atoms level, sideways swings it end-on.
          if (turning) lock = Math.abs(dx) > Math.abs(dy) && atomsNow() ? 'yaw' : 'roll';
          else if (e.pointerType === 'touch') lock = Math.abs(dx) >= Math.abs(dy) ? 'pan' : 'width';
          else lock = 'pan';
        }
        if (lock === 'pan') view.setCentre(start.centre - dx / start.px);
        if (lock === 'roll') turnBy(dy);
        if (lock === 'yaw') view.yawBy(start.yaw + (dx / (view.width / 2)) * Math.PI - view.yaw);
        // One finger up or down zooms about the middle (up: closer), as in sp4cetime.
        if (lock === 'width') view.zoomWidthAbout((start.px * Math.exp(-dy * 0.008)) / view.pxPerBp, view.width / 2);
      } else if (pointers.size === 2) {
        const s = spans();
        const fx = (s.x + 20) / (start.spanX + 20);
        const fy = (s.y + 20) / (start.spanY + 20);
        const pinch = Math.abs(Math.log(fx)) + Math.abs(Math.log(fy));
        const dy = s.cy - start.midY;
        if (lock === 'none') {
          if (Math.abs(dy) > 14 && pinch < 0.12) lock = 'roll';
          else if (pinch > 0.08) lock = Math.abs(Math.log(fx)) >= Math.abs(Math.log(fy)) ? 'width' : 'height';
        }
        if (lock === 'roll') turnBy(dy);
        if (lock === 'width') view.zoomWidthAbout((start.px * fx) / view.pxPerBp, s.cx);
        if (lock === 'height') view.zoomHeight((start.pa * fy) / view.pxPerAng);
      }
    };
    const up = (e: PointerEvent): void => {
      const was = pointers.get(e.pointerId);
      pointers.delete(e.pointerId);
      if (pointers.size === 0) {
        if (!moved && was && e.type === 'pointerup') {
          const hit = hitAt(was.x, was.y);
          if (hit) live.current.onPick(hit.index);
          else if (e.pointerType === 'touch') live.current.onTap();
        }
        lock = 'none';
      } else {
        // One finger left after a pinch: start a new gesture from here.
        const cam = view.camera();
        const first = [...pointers.values()][0]!;
        start = { ...start, x: first.x, y: first.y, centre: cam.centre, roll: cam.roll, yaw: cam.yaw ?? 0, px: cam.pxPerBp, pa: cam.pxPerAng };
        lock = 'none';
      }
    };

    // Wheel and trackpad: one action per gesture, locked until it pauses.
    let wheelLock: Lock | 'held' = 'none';
    let wheelTimer = 0;
    const wheel = (e: WheelEvent): void => {
      e.preventDefault();
      const r = canvas.getBoundingClientRect();
      const x = e.clientX - r.left;
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1;
      const dx = e.deltaX * unit;
      const dy = e.deltaY * unit;
      if (wheelLock === 'none') {
        // Option + scroll turns the atom view, and only that view: up and down about the
        // molecule's own axis, side to side about the upright one, toward end-on.
        // (Shift makes a mouse wheel scroll sideways, so Option + Shift + wheel swings it too.)
        if (e.altKey) wheelLock = !atomsNow() ? 'held' : Math.abs(dx) > Math.abs(dy) ? 'yaw' : 'roll';
        else if (e.ctrlKey) wheelLock = 'width';
        else if (e.shiftKey) wheelLock = 'height';
        else wheelLock = Math.abs(dx) > Math.abs(dy) ? 'pan' : 'width';
      }
      clearTimeout(wheelTimer);
      wheelTimer = window.setTimeout(() => (wheelLock = 'none'), 180);
      const d = Math.abs(dy) > Math.abs(dx) ? dy : dx;
      if (wheelLock === 'roll') view.rollBy(dy * 0.006);
      if (wheelLock === 'yaw') view.yawBy(dx * 0.006);
      if (wheelLock === 'pan') view.panBy(dx / view.pxPerBp);
      if (wheelLock === 'width') view.zoomWidthAbout(Math.exp(-d * (e.ctrlKey ? 0.01 : 0.0018)), x);
      if (wheelLock === 'height') view.zoomHeight(Math.exp(-d * 0.0018));
    };
    const menu = (e: Event): void => e.preventDefault(); // the right button turns

    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('wheel', wheel, { passive: false });
    canvas.addEventListener('contextmenu', menu);
    return () => {
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', up);
      canvas.removeEventListener('pointercancel', up);
      canvas.removeEventListener('wheel', wheel);
      canvas.removeEventListener('contextmenu', menu);
    };
  }, [view]);

  return (
    <canvas
      ref={ref}
      className="dna-canvas"
      role="img"
      aria-label={`${seq.title}: a double helix lying across the window. Drag to move along the sequence; hold Option and drag to turn it.`}
    />
  );
}
