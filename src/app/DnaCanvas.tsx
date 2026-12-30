// The canvas: frame loop and gestures. Each gesture does one thing (move along the
// sequence, turn the molecule, zoom the width or the height), chosen when it starts and
// held until it ends.
//   Mouse: a drag travels; Option (Alt) + drag, or the right button, turns the molecule.
//   Wheel: zooms the width; Shift + wheel the height; a sideways slide travels.
//   Touch: one finger sideways travels, up or down zooms; two fingers pinch (width or
//          height) or, moved together up or down, turn.

import { useEffect, useRef } from 'react';
import { levels } from '../core/lod';
import { settleAt, settleToward, type Settle } from '../core/motion';
import { drawFrame, fitFor, GENE_FONT, SAFE_BOTTOM, SAFE_TOP, type FrameInfo, type PartHit } from '../core/render';
import type { Composition, Sequence } from '../core/sequence';
import { P_RADIUS } from '../core/helix';
import { onRim, rimTangent, turnFor } from '../core/wheel';
import type { Theme } from '../core/theme';
import { createSprites } from './sprites';
import { NEAR_WHEEL, type ViewController } from './view';

interface Props {
  view: ViewController;
  seq: Sequence;
  comp: Composition;
  theme: Theme;
  round: boolean;
  labels: boolean;
  /** The labels are fading in: when that began, by the frame clock (null: they are simply there, or not). */
  labelsFrom: number | null;
  atomSize: number;
  shading: boolean;
  aminoAcids: boolean;
  /** The molecule shown upright, top to bottom. */
  upright: boolean;
  geneSides: 'strand' | 'outside';
  /** A click on one of a file's sequences, when zoomed out far enough to tell them apart. */
  onPick: (index: number) => void;
  onInfo: (info: FrameInfo) => void;
  onTap: () => void;
}

/** How long the words on the canvas (and the controls: styles.css, `reveal`) take to fade in after the quiet opening. */
/** How fast the width zooms with a scroll and with a pinch, per pixel of the gesture. (A quarter
 * slower than they were, 0.0018 and 0.01: the levels of detail pass less quickly.) */
const SCROLL_ZOOM = 0.00135;
const PINCH_ZOOM = 0.0075;

export const REVEAL_MS = 1200;

type Lock = 'none' | 'pan' | 'move' | 'spin' | 'turn' | 'width' | 'height';

export function DnaCanvas(props: Props) {
  const { view, seq } = props;
  const ref = useRef<HTMLCanvasElement>(null);
  const live = useRef(props);
  live.current = props;
  const hits = useRef<readonly PartHit[]>([]);
  const wheelRef = useRef<FrameInfo['wheel']>(null);

  // Frame loop.
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const sprites = createSprites();
    let raf = 0;
    // The canvas does not fetch a typeface by using it: ask for the genes' one now.
    void document.fonts?.load(`600 13px ${GENE_FONT}`);
    let dprCap = Math.min(2, window.devicePixelRatio || 1);
    let slow = 0;
    let lastInfo = 0;
    // For the fade-in of the labels after the quiet opening: the same frame without them.
    let bare: HTMLCanvasElement | null = null;
    let measured = -1e9;
    // Each edge of the free space settles to what is measured (a function of the clock), so that
    // the picture glides when the title and the dock arrive, and does not jump.
    let topS: Settle = { from: SAFE_TOP, to: SAFE_TOP, t0: 0, dur: 0 };
    let bottomS: Settle = { from: SAFE_BOTTOM, to: SAFE_BOTTOM, t0: 0, dur: 0 };
    let drawn = false;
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
      const p = live.current;
      // Upright, the picture is laid out as always, in a window as wide as this one is tall, and
      // turned a quarter (render.ts): `lw` and `lh` are that window's width and height.
      const lw = p.upright ? h : w;
      const lh = p.upright ? w : h;
      // The free space, top to bottom: from under the title (however many lines it has) to over
      // the dock. Measured a few times a second while they are on screen; kept while they are hidden.
      if (t0 - measured > 200) {
        measured = t0;
        const box = canvas.getBoundingClientRect();
        const title = canvas.parentElement?.querySelector('.title-pill')?.getBoundingClientRect();
        const dock = canvas.parentElement?.querySelector('.dock')?.getBoundingClientRect();
        // (At once on the first frame, where they are there from the start, and with reduced motion.)
        const dur = !drawn || matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 0 : REVEAL_MS;
        if (title) topS = settleToward(topS, Math.max(0, title.bottom - box.top) + 10, t0, dur);
        // (In a corner the dock is not under the molecule: the space kept at
        // the bottom is then as much as at the top, so the molecule is in the middle of the window.)
        const cornered = !!dock && Math.abs((dock.left + dock.right) / 2 - (box.left + box.width / 2)) > box.width * 0.2;
        if (dock && !cornered) bottomS = settleToward(bottomS, Math.max(0, box.bottom - dock.top) + 10, t0, dur);
        else if (cornered && title) bottomS = settleToward(bottomS, Math.max(0, title.bottom - box.top) + 10, t0, dur);
      }
      drawn = true;
      // (Upright, the title and the dock lie across the molecule's ends, not beside it.)
      const safeTop = p.upright ? 12 : settleAt(topS, t0);
      const safeBottom = p.upright ? 12 : settleAt(bottomS, t0);
      // Fitting: the picture is drawn smaller, as into a larger window, where it would not
      // otherwise fit; the wheel is made smaller where its genes would not fit round it.
      const fit = fitFor({ width: lw, height: lh, round: p.round, camera: view.camera(t0), seq: p.seq, geneSides: p.geneSides, aminoAcids: p.aminoAcids, openPx: view.maxPx, safeTop, safeBottom });
      const f = fit.scale;
      view.fit = f;
      view.width = lw / f;
      view.height = lh / f;
      view.visibleWidth = (p.round ? Math.min(w, h) - 12 : lw) / f;
      view.wheelRadius = fit.wheelRadius;
      if (view.wholeAtStart) {
        view.wholeAtStart = false;
        view.pxPerBp = view.minPx;
      }
      const fitted = { safeTop: safeTop / f, safeBottom: safeBottom / f, wheelRadius: fit.wheelRadius };
      // (The magnifier enlarges the finished picture; nothing about what is drawn changes.)
      ctx.setTransform(dpr * f * view.mag, 0, 0, dpr * f * view.mag, dpr * f * view.magX, dpr * f * view.magY);
      const info = drawFrame(ctx, {
        width: lw / f, height: lh / f, upright: p.upright, shrunk: f, camera: view.camera(t0), theme: p.theme, seq: p.seq, comp: p.comp,
        round: p.round, labels: p.labels, sprites, atomSize: p.atomSize, shading: p.shading, aminoAcids: p.aminoAcids, openPx: view.maxPx, geneSides: p.geneSides, pan: { x: view.panX, y: view.panY }, away: view.away, ...fitted,
      });
      hits.current = info.partHits;
      view.keepInWindow(info.panBox);
      // (Round the circle the viewer is put back out if they have come too near: however they
      // came there, by flying in or by zooming out from near the straight molecule.)
      if (info.wheel) view.bounceOut(NEAR_WHEEL, 1 / 60);
      wheelRef.current = info.wheel;
      view.heightCap = info.wheel ? info.wheel.rimMax / P_RADIUS : Infinity;
      if (t0 - lastInfo > 120) {
        lastInfo = t0;
        p.onInfo(info);
      }
      // Adaptive resolution: draw fewer pixels while frames are slow.
      const dt = performance.now() - t0;
      // The labels fading in: the same frame drawn without them is laid over this one, and thins
      // as the clock runs. (A function of the time since they were called for; nothing is kept.)
      const fade = p.labels && p.labelsFrom !== null ? Math.min(Math.max((t0 - p.labelsFrom) / REVEAL_MS, 0), 1) : 1;
      if (fade < 1) {
        bare ??= document.createElement('canvas');
        if (bare.width !== canvas.width || bare.height !== canvas.height) {
          bare.width = canvas.width;
          bare.height = canvas.height;
        }
        const bctx = bare.getContext('2d');
        if (bctx) {
          bctx.setTransform(1, 0, 0, 1, 0, 0);
          bctx.clearRect(0, 0, bare.width, bare.height);
          bctx.setTransform(dpr * f * view.mag, 0, 0, dpr * f * view.mag, dpr * f * view.magX, dpr * f * view.magY);
          drawFrame(bctx, {
            width: lw / f, height: lh / f, upright: p.upright, shrunk: f, camera: view.camera(t0), theme: p.theme, seq: p.seq, comp: p.comp,
            round: p.round, labels: false, sprites, atomSize: p.atomSize, shading: p.shading, aminoAcids: p.aminoAcids, openPx: view.maxPx, geneSides: p.geneSides, pan: { x: view.panX, y: view.panY }, away: view.away, ...fitted,
          });
          const ease = fade * fade * (3 - 2 * fade);
          ctx.save();
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          ctx.globalAlpha = 1 - ease;
          ctx.drawImage(bare, 0, 0);
          ctx.restore();
        }
      } else bare = null;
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
    // A place in the window (px from its left and top) as a place in the picture. Upright, the
    // picture is turned a quarter: across the window is up the picture, down the window is along it.
    // (And the standing wheel is drawn turned in its own plane, about its hub: a place on it is
    // found by turning the pointer's place back.)
    const toPic = (sx: number, sy: number): [number, number] => {
      const [x, y] = live.current.upright ? view.toPicture(sy, canvas.clientWidth - sx) : view.toPicture(sx, sy);
      const w = wheelRef.current;
      if (!w || !w.turn) return [x, y];
      const c = Math.cos(-w.turn);
      const s = Math.sin(-w.turn);
      return [w.cx + (x - w.cx) * c - (y - w.cy) * s, w.cy + (x - w.cx) * s + (y - w.cy) * c];
    };
    // A move across the window (px right and down) as a move in the picture.
    const turned = (dx: number, dy: number): [number, number] => (live.current.upright ? [dy, -dx] : [dx, dy]);
    let lock: Lock = 'none';
    let start = { x: 0, y: 0, centre: 0, roll: 0, yaw: 0, px: 0, pa: 0, spanX: 0, spanY: 0, midY: 0 };
    let moved = false;
    let turning = false;
    // Taken hold of by a click and a drag, at every zoom, the molecule (straight, or the wheel)
    // goes with the pointer and can be put anywhere in the window; a drag never travels along it
    // or spins it (the owner, 29 Dec 2026): scrolling does that. A finger on a touch screen has
    // no scroll, so there a drag still travels along the straight molecule and spins the wheel
    // by its rim (a flick spins on), and off the rim moves it.
    let moving = false;
    let lastClient = { x: 0, y: 0 };
    const spans = (): { x: number; y: number; cx: number; cy: number } => {
      const ps = [...pointers.values()];
      const a = ps[0]!;
      const b = ps[1] ?? a;
      return { x: Math.abs(a.x - b.x), y: Math.abs(a.y - b.y), cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 };
    };
    // A file's sequences can be chosen once they are small enough to see whole: from the Sequence level out.
    const hitAt = (x: number, y: number): PartHit | undefined =>
      hits.current.find((h) =>
        // The map at the top edge at every zoom; the molecule itself from the Sequence level out.
        !h.bar && levels(view.pxPerBp).blocks <= 0.5
          ? false
          : h.rim && wheelRef.current
            ? onRim(wheelRef.current, x, y, h.rim.a0, h.rim.a1, h.rim.rIn, h.rim.rOut)
            : !h.rim && x >= h.x0 && x <= h.x1 && y >= h.y0 && y <= h.y1);
    // The wheel can be taken hold of once enough of it is in the window to be a wheel.
    // Tilted, the rim under the pointer runs some way across the screen for each radian the wheel
    // turns (tx, ty): a drag along that line turns it.
    const grip = (x: number, y: number): { cx: number; cy: number; bpPerRadian: number; tx: number; ty: number } | null => {
      const w = wheelRef.current;
      if (!w || w.rho > 1.5 * Math.max(view.width, view.height)) return null;
      const bpPerRadian = w.rho / view.pxPerBp;
      if (w.yaw === 0 && w.pitch === 0) {
        if (Math.hypot(x - w.cx, y - w.cy) < 24) return null; // too near the hub to tell which way it is turned
        return { cx: w.cx, cy: w.cy, bpPerRadian, tx: 0, ty: 0 };
      }
      const { tx, ty } = rimTangent(w, x, y);
      if (Math.hypot(tx, ty) < w.rho * 0.05) return null;
      return { cx: w.cx, cy: w.cy, bpPerRadian, tx, ty };
    };
    // How far from the rim's middle line a point still counts as on the rim: the rim as it is
    // drawn (it is no thicker than the wheel allows, whatever the height zoom), and a little over.
    const rimReach = (): number => 2 * Math.min(P_RADIUS * view.pxPerAng, wheelRef.current?.rimMax ?? Infinity) + 28;
    let held: ReturnType<typeof grip> = null;
    let heldAngle = 0;
    let turnedBy = 0;
    // Where the middle of the window was over the last moments of a drag, to tell a flick from a stop.
    let trail: { t: number; c: number }[] = [];
    const down = (e: PointerEvent): void => {
      canvas.setPointerCapture(e.pointerId);
      const r = canvas.getBoundingClientRect();
      const [lx, ly] = toPic(e.clientX - r.left, e.clientY - r.top);
      pointers.set(e.pointerId, { x: lx, y: ly });
      const cam = view.camera();
      const s = spans();
      const first = [...pointers.values()][0]!;
      start = { x: first.x, y: first.y, centre: cam.centre, roll: cam.roll, yaw: cam.yaw ?? 0, px: cam.pxPerBp, pa: cam.pxPerAng, spanX: s.x, spanY: s.y, midY: s.cy };
      lock = 'none';
      turning = e.altKey || e.button === 2;
      moved = pointers.size > 1;
      held = pointers.size === 1 && !turning ? grip(first.x, first.y) : null;
      // (The rim's reach is the one a two-finger swipe goes by: see `wheel` below.)
      moving = e.pointerType !== 'touch' ? pointers.size === 1 && !turning : !!held && !!wheelRef.current && rimTangent(wheelRef.current, first.x, first.y).away > rimReach();
      if (moving) held = null;
      lastClient = { x: e.clientX, y: e.clientY };
      heldAngle = held ? Math.atan2(first.x - held.cx, held.cy - first.y) : 0;
      turnedBy = 0;
      trail = [];
      if (view.spinning) view.setCentre(cam.centre); // a hand on a spinning wheel stops it
    };
    const move = (e: PointerEvent): void => {
      const r = canvas.getBoundingClientRect();
      view.pointer = [(e.clientX - r.left) / view.fit, (e.clientY - r.top) / view.fit]; // (where the magnifier magnifies about)
      const [x, y] = toPic(e.clientX - r.left, e.clientY - r.top);
      if (!pointers.has(e.pointerId)) {
        const over = hitAt(x, y);
        canvas.style.cursor = over ? 'pointer' : '';
        // The name of the sequence under the pointer, for those too small to carry a label.
        const name = over ? live.current.seq.parts?.[over.index]?.name ?? '' : '';
        if (canvas.title !== name) canvas.title = name;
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
          // Option + drag turns the view: sideways about the upright axis, up and down about the level one.
          if (turning) lock = 'turn';
          else if (moving) {
            lock = 'move';
            lastClient = { x: e.clientX, y: e.clientY };
          }
          else if (e.pointerType === 'touch') lock = held || Math.abs(dx) >= Math.abs(dy) ? 'pan' : 'width';
          else lock = 'pan';
        }
        if (lock === 'pan') {
          // Seen at an angle, the straight molecule is foreshortened: a drag still keeps hold of it.
          const across = Math.max(Math.abs(Math.cos(view.yaw)), 0.2) * (Math.cos(view.yaw) < 0 ? -1 : 1);
          if (held && (held.tx !== 0 || held.ty !== 0)) {
            // A tilted wheel: along the rim where it was taken hold of.
            turnedBy = turnFor(held, dx, dy);
            view.setCentre(start.centre - turnedBy * held.bpPerRadian);
          } else if (held) {
            // Round the wheel: the point taken hold of stays under the pointer.
            const a = Math.atan2(x - held.cx, held.cy - y);
            let d = a - heldAngle;
            if (d > Math.PI) d -= 2 * Math.PI;
            if (d < -Math.PI) d += 2 * Math.PI;
            heldAngle = a;
            turnedBy += d;
            view.setCentre(start.centre - turnedBy * held.bpPerRadian);
          } else view.setCentre(start.centre - dx / (start.px * across));
          const t = performance.now();
          trail.push({ t, c: view.centreNow() });
          while (trail.length > 2 && t - trail[0]!.t > 160) trail.shift();
        }
        if (lock === 'move') {
          // The picture goes with the pointer, px for px on the screen.
          const perPx = 1 / (view.fit * view.mag);
          const [mx, my] = turned(e.clientX - lastClient.x, e.clientY - lastClient.y);
          view.flyBy(-mx * perPx, -my * perPx);
          lastClient = { x: e.clientX, y: e.clientY };
        }
        if (lock === 'turn') {
          view.yawBy(start.yaw + (dx / (view.width / 2)) * Math.PI - view.yaw);
          turnBy(dy);
        }
        // One finger up or down zooms about the middle (up: closer), as in sp4cetime.
        if (lock === 'width') view.zoomWidthAbout((start.px * Math.exp(-dy * 0.008)) / view.pxPerBp, view.width / 2);
      } else if (pointers.size === 2) {
        const s = spans();
        const fx = (s.x + 20) / (start.spanX + 20);
        const fy = (s.y + 20) / (start.spanY + 20);
        const pinch = Math.abs(Math.log(fx)) + Math.abs(Math.log(fy));
        const dy = s.cy - start.midY;
        if (lock === 'none') {
          if (Math.abs(dy) > 14 && pinch < 0.12) lock = 'turn';
          else if (pinch > 0.08) lock = 'width'; // (a pinch zooms; it does not stretch the height)
        }
        if (lock === 'turn') turnBy(dy);
        if (lock === 'width') view.zoomWidthAbout((start.px * Math.max(fx, fy)) / view.pxPerBp, s.cx);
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
        // Let go while moving, the wheel spins on.
        if (held && lock === 'pan' && e.type === 'pointerup' && trail.length >= 2) {
          const now = performance.now();
          const last = trail[trail.length - 1]!;
          const past = trail.find((s) => last.t - s.t <= 110) ?? trail[0]!;
          const dt = (last.t - past.t) / 1000;
          const v = dt > 0.012 && now - last.t < 60 ? (last.c - past.c) / dt : 0;
          if (Math.abs(v) * view.pxPerBp > 140) view.fling(v);
        }
        held = null;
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
    let wheelLock: Lock = 'none';
    let wheelTimer = 0;
    const wheel = (e: WheelEvent): void => {
      e.preventDefault();
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1;
      const dx = e.deltaX * unit;
      const dy = e.deltaY * unit;
      if (wheelLock === 'none') {
        // Option + scroll turns the view, at every zoom: side to side about the upright axis, up
        // and down about the level one. (Shift makes a mouse wheel scroll sideways, so Option +
        // Shift + wheel is the sideways turn.)
        if (e.altKey) wheelLock = 'turn';
        // Shift + scroll (and a pinch, which arrives with Ctrl) zooms: out to the genes and the
        // wheel, and back in as far as the opening view. A plain scroll travels: up is forward
        // (toward 3′) along the straight molecule and round the wheel, wherever the pointer is
        // (the owner, 29 Dec 2026). Nothing stretches the molecule's height.
        else if (e.ctrlKey || e.shiftKey) wheelLock = 'width';
        else wheelLock = 'spin';
      }
      clearTimeout(wheelTimer);
      wheelTimer = window.setTimeout(() => (wheelLock = 'none'), 180);
      const d = Math.abs(dy) > Math.abs(dx) ? dy : dx;
      // (Up is the fingers going up the trackpad, or the wheel rolled away, as a Mac reports them
      // by default: a positive delta. Right, by the same default, is a negative one.)
      // Up and right are forward, down and left are back (the owner, 29 Dec 2026).
      if (wheelLock === 'spin') view.panBy((Math.abs(dy) > Math.abs(dx) ? dy : -dx) / view.pxPerBp);
      if (wheelLock === 'turn') {
        if (dx !== 0) view.yawBy(dx * 0.006);
        if (dy !== 0) view.rollBy(dy * 0.006);
      }
      // On the wheel the zoom is about its top, where the title's position is read.
      // The zoom is about the middle of the window, at every level: the place you set out from
      // stays in the middle, and is the top of the wheel when the molecule has closed into one
      // (the owner, 29 Dec 2026; it was about the pointer while the molecule was straight).
      if (wheelLock === 'width') view.zoomWidthAbout(Math.exp(-d * (e.ctrlKey ? PINCH_ZOOM : SCROLL_ZOOM)), view.width / 2);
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
      aria-label={`${seq.title}: a double helix lying across the window. Scroll to move along the sequence; drag to move it about the window; hold Option and drag to turn it.`}
    />
  );
}
