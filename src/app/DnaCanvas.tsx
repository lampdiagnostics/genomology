// The canvas: frame loop and gestures. Each gesture does one thing (move along the
// sequence, turn the molecule, zoom the width or the height), chosen when it starts and
// held until it ends.

import { useEffect, useRef } from 'react';
import { drawFrame, type FrameInfo } from '../core/render';
import type { Composition, Sequence } from '../core/sequence';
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
  onInfo: (info: FrameInfo) => void;
  onTap: () => void;
}

type Lock = 'none' | 'pan' | 'roll' | 'width' | 'height';

export function DnaCanvas({ view, seq, comp, lanes, theme, round, labels, onInfo, onTap }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const props = useRef({ seq, comp, lanes, theme, round, labels, onInfo });
  props.current = { seq, comp, lanes, theme, round, labels, onInfo };
  const onTapRef = useRef(onTap);
  onTapRef.current = onTap;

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
      view.visibleWidth = props.current.round ? Math.min(w, h) - 12 : w;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const p = props.current;
      const info = drawFrame(ctx, {
        width: w, height: h, camera: view.camera(t0), theme: p.theme, seq: p.seq, comp: p.comp,
        lanes: p.lanes, round: p.round, labels: p.labels, sprites,
      });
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
    let start = { x: 0, y: 0, centre: 0, roll: 0, px: 0, pa: 0, spanX: 0, spanY: 0 };
    let moved = false;

    const spans = (): { x: number; y: number; cx: number } => {
      const ps = [...pointers.values()];
      const a = ps[0]!;
      const b = ps[1] ?? a;
      return { x: Math.abs(a.x - b.x), y: Math.abs(a.y - b.y), cx: (a.x + b.x) / 2 };
    };

    const down = (e: PointerEvent): void => {
      canvas.setPointerCapture(e.pointerId);
      const r = canvas.getBoundingClientRect();
      pointers.set(e.pointerId, { x: e.clientX - r.left, y: e.clientY - r.top });
      const cam = view.camera();
      const s = spans();
      const first = [...pointers.values()][0]!;
      start = { x: first.x, y: first.y, centre: cam.centre, roll: cam.roll, px: cam.pxPerBp, pa: cam.pxPerAng, spanX: s.x, spanY: s.y };
      lock = 'none';
      if (pointers.size === 1) moved = false;
      else moved = true;
    };

    const move = (e: PointerEvent): void => {
      if (!pointers.has(e.pointerId)) return;
      const r = canvas.getBoundingClientRect();
      pointers.set(e.pointerId, { x: e.clientX - r.left, y: e.clientY - r.top });
      if (pointers.size === 1) {
        const p = [...pointers.values()][0]!;
        const dx = p.x - start.x;
        const dy = p.y - start.y;
        if (lock === 'none' && Math.hypot(dx, dy) > 6) {
          lock = Math.abs(dx) >= Math.abs(dy) ? 'pan' : 'roll';
          moved = true;
        }
        if (lock === 'pan') view.setCentre(start.centre - dx / start.px);
        if (lock === 'roll') view.rollBy(start.roll - (dy / (view.height / 2)) * Math.PI - view.roll);
      } else if (pointers.size === 2) {
        const s = spans();
        const fx = (s.x + 20) / (start.spanX + 20);
        const fy = (s.y + 20) / (start.spanY + 20);
        if (lock === 'none' && Math.abs(Math.log(fx)) + Math.abs(Math.log(fy)) > 0.06)
          lock = Math.abs(Math.log(fx)) >= Math.abs(Math.log(fy)) ? 'width' : 'height';
        if (lock === 'width') view.zoomWidthAbout((start.px * fx) / view.pxPerBp, s.cx);
        if (lock === 'height') view.zoomHeight((start.pa * fy) / view.pxPerAng);
      }
    };

    const up = (e: PointerEvent): void => {
      pointers.delete(e.pointerId);
      if (pointers.size === 0) {
        if (!moved && e.pointerType === 'touch') onTapRef.current();
        lock = 'none';
      } else {
        // One finger left after a pinch: start a new gesture from here.
        const cam = view.camera();
        const first = [...pointers.values()][0]!;
        start = { ...start, x: first.x, y: first.y, centre: cam.centre, roll: cam.roll, px: cam.pxPerBp, pa: cam.pxPerAng };
        lock = 'none';
      }
    };

    // Wheel and trackpad: one action per gesture, locked until it pauses.
    let wheelLock: Lock = 'none';
    let wheelTimer = 0;
    const wheel = (e: WheelEvent): void => {
      e.preventDefault();
      const r = canvas.getBoundingClientRect();
      const x = e.clientX - r.left;
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1;
      const dx = e.deltaX * unit;
      const dy = e.deltaY * unit;
      if (wheelLock === 'none') {
        if (e.ctrlKey) wheelLock = 'width';
        else if (e.shiftKey) wheelLock = 'height';
        else wheelLock = Math.abs(dx) > Math.abs(dy) ? 'pan' : 'width';
      }
      clearTimeout(wheelTimer);
      wheelTimer = window.setTimeout(() => (wheelLock = 'none'), 180);
      const d = Math.abs(dy) > Math.abs(dx) ? dy : dx;
      if (wheelLock === 'pan') view.panBy(dx / view.pxPerBp);
      if (wheelLock === 'width') view.zoomWidthAbout(Math.exp(-d * (e.ctrlKey ? 0.01 : 0.0018)), x);
      if (wheelLock === 'height') view.zoomHeight(Math.exp(-d * 0.0018));
    };

    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('wheel', wheel, { passive: false });
    return () => {
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', up);
      canvas.removeEventListener('pointercancel', up);
      canvas.removeEventListener('wheel', wheel);
    };
  }, [view]);

  return (
    <canvas
      ref={ref}
      className="dna-canvas"
      role="img"
      aria-label={`${seq.title}: a double helix lying across the window. Drag sideways to move along the sequence, up or down to turn it.`}
    />
  );
}
