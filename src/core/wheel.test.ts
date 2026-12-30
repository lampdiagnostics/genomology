import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import type { Camera } from './camera';
import { FAR_GONE, PAST_FROM, PAST_GONE, awayAlong, faceOn, farFade, genesBeside, headOn, notPast, onRim, rimAngle, rimDepth, rimFarReach, rimInFront, rimPoint, rimRange, rimScale, rimTangent, spinAt, turnFor, turnPoint, wheelFor, wheelPxPerBp, wheelRadius, FACE_RIM, facingRim } from './wheel';

const cam = (centre: number, pxPerBp: number): Camera => ({ centre, pxPerBp, pxPerAng: 2, roll: 0 });

describe('the wheel', () => {
  it('is drawn straight until its circle would be about three times the window, and curves in gradually below', () => {
    // (PhiX174 in this window stands at 0.252 px a base pair: a true circle from 0.645, straight from 0.806 up.)
    const bends = [0.81, 0.78, 0.75, 0.72, 0.69, 0.66, 0.64, 0.3].map((px) => wheelFor(cam(10, px), 5386, 1400, 800, 1400, 400).bend);
    expect(bends[0]).toBe(0);
    expect(bends[6]).toBe(1);
    bends.forEach((b, k) => { if (k > 0) expect(b).toBeGreaterThanOrEqual(bends[k - 1]!); });
    // No step of zoom of a twenty-fifth between brings in more than two fifths of the curve.
    bends.slice(0, 7).forEach((b, k) => { if (k > 0) expect(b - bends[k - 1]!).toBeLessThan(0.4); });
    // A sequence too short to reach 0.6 px a base pair is a whole circle at its widest view all the same.
    expect(wheelFor(cam(10, wheelPxPerBp(900, 1400, 800)), 900, 1400, 800, 1400, 400).bend).toBe(1);
    // (Face-on from 1.7 px a base pair up: between there and 1.2 the straight molecule is rolled about its own length.)
    for (const px of [3, 5, 6.5, 34, 160]) {
      const w = wheelFor(cam(10, px), 5386, 1400, 800, 1400, 400);
      expect(w.k).toBe(0);
      expect(w.axisY).toBe(400);
      // Straight and face-on, a point is where the straight camera puts it.
      expect(rimPoint(w, cam(10, px), 12, 7)).toEqual([700 + 2 * px, 393]);
    }
  });
  it('at the widest view stands whole and centred in the window, closed for a circle', () => {
    fc.assert(
      fc.property(fc.integer({ min: 200, max: 10_000_000 }), fc.integer({ min: 400, max: 2400 }), fc.integer({ min: 400, max: 1600 }), (n, W, H) => {
        const px = wheelPxPerBp(n, W, H);
        fc.pre(px < 0.6);
        const c = cam(n / 3, px);
        const w = wheelFor(c, n, W, H, W, H / 2 - 20);
        expect(w.rho).toBeCloseTo(wheelRadius(W, H), 6);
        expect(w.cx).toBeCloseTo(W / 2, 9);
        expect(w.cy).toBeCloseTo(H / 2, 6);
        expect(w.standing).toBe(1);
        // Once round the sequence is once round the wheel.
        expect(rimAngle(w, c, c.centre + n)).toBeCloseTo(2 * Math.PI, 9);
        const [x, y] = rimPoint(w, c, c.centre, 0);
        expect(x).toBeCloseTo(W / 2, 6);
        // (The place looked at is at the top of the standing wheel.)
        expect(y).toBeCloseTo(H / 2 - w.rho, 6);
      }),
    );
  });
  it('closes the rim for a linear sequence too, and offers all of it to be drawn', () => {
    const n = 100_000;
    const px = wheelPxPerBp(n, 1400, 800);
    const c = cam(0, px);
    const w = wheelFor(c, n, 1400, 800, 1400, 400);
    expect(rimAngle(w, c, n)).toBeCloseTo(2 * Math.PI, 9);
    expect(rimRange(w, c, n, false, 1400, 800)).toEqual([0, n]);
  });
  it('turned, keeps every point its distance from the hub, and the hub where it is', () => {
    fc.assert(
      fc.property(fc.double({ min: -7, max: 7, noNaN: true }), fc.double({ min: -7, max: 7, noNaN: true }), fc.double({ min: 0, max: 6.28, noNaN: true }), (yaw, pitch, a) => {
        const rho = 300;
        expect(Math.hypot(...turnPoint(rho * Math.sin(a), -rho * Math.cos(a), 0, yaw, pitch))).toBeCloseTo(rho, 6);
        expect(turnPoint(0, 0, 0, yaw, pitch).map((v) => Math.abs(v))).toEqual([0, 0, 0]);
      }),
    );
    // A quarter turn about the upright axis is edge-on (no width).
    expect(Math.abs(turnPoint(300, 0, 0, Math.PI / 2, 0)[0])).toBeLessThan(1e-9);
  });
  it('is seen the camera\'s way, tipped to face its rim while it is larger than the window, and not at all straight or standing', () => {
    const n = 5_000_000;
    for (const px of [wheelPxPerBp(n, 1400, 800), 0.001, 0.05, 0.6, 0.9, 1.2, 6.5]) {
      const w = wheelFor({ ...cam(0, px), yaw: 1, roll: 0.5 }, n, 1400, 800, 1400, 400);
      expect(w.yaw).toBe(1);
      expect(w.pitch).toBeCloseTo(0.5 - facingRim(px, w.standing), 12);
    }
    // Straight (and while the amino acids' rows are there), and standing whole: the camera's own.
    expect(wheelFor({ ...cam(0, 6.5), roll: 0.5 }, n, 1400, 800, 1400, 400).pitch).toBe(0.5);
    expect(facingRim(3, 0)).toBe(0);
    expect(facingRim(4, 0)).toBe(0);
    const whole = wheelFor({ ...cam(0, wheelPxPerBp(n, 1400, 800)), roll: 0.5 }, n, 1400, 800, 1400, 400);
    // Standing whole it is seen the camera's own way; it is not turned in its own plane.
    expect(whole.pitch).toBeCloseTo(0.5, 12);
    expect(whole.turn).toBe(0);
    expect(wheelFor(cam(0, 0.05), n, 1400, 800, 1400, 400).turn).toBe(0);
    // Larger than the window, with nothing of the camera's own, it is seen nearly from its own plane, its top toward the viewer.
    const facing = wheelFor(cam(0, 0.05), n, 1400, 800, 1400, 400);
    expect(facing.pitch).toBeCloseTo(0, 12);
    expect(FACE_RIM).toBeCloseTo(Math.PI / 2, 12); // (kept, for the tip that is not used now)
  });
  it('the place in the middle of the window stays there until the wheel comes to stand', () => {
    const n = 5_000_000;
    for (const px of [6.5, 3, 1.2, 0.6, 0.05, 0.001]) {
      const w = wheelFor(cam(0, px), n, 1400, 800, 1400, 400);
      if (w.standing === 0) expect(w.axisY).toBe(400);
    }
  });
  it('whatever the view and the zoom, the base pair in the title stays at the top, at its own size', () => {
    fc.assert(
      fc.property(fc.double({ min: -3, max: 3, noNaN: true }), fc.double({ min: -3, max: 3, noNaN: true }), fc.constantFrom(0.01, 0.05, 0.3, 0.7, 1, 1.2, 6.5), (yaw, roll, px) => {
        const n = 5_000_000;
        const c = { ...cam(1234, px), yaw, roll };
        const w = wheelFor(c, n, 1400, 800, 1400, 400);
        const [x, y] = rimPoint(w, c, c.centre, 0);
        expect(x).toBeCloseTo(700, 3);
        expect(y).toBeCloseTo(w.axisY, 3);
        expect(rimDepth(w, c, c.centre, 0) - w.z0).toBeCloseTo(0, 3);
      }),
    );
  });
  it('begins to stand a little after the view widens from head-on, unless it is far larger than the window', () => {
    // (A small genome: turned up evenly from where the viewer faces its rim to where it stands.)
    const small = (px: number) => wheelFor(cam(0, px), 5386, 1280, 800, 1280, 400).standing;
    expect(small(1.6)).toBe(0);
    // (Head-on from 1.5 px a base pair, it rests there a while before it turns up.)
    expect(small(1.2)).toBe(0);
    expect(small(0.9)).toBe(0); // (still straight)
    expect(small(0.5)).toBeGreaterThan(0.05);
    expect(small(0.35)).toBeGreaterThan(small(0.5));
    expect(small(wheelPxPerBp(5386, 1280, 800))).toBeCloseTo(1, 6);
    // (A large one stays held by its top, edge-on, until it is within a few times the window.)
    expect(wheelFor(cam(0, 0.05), 5_000_000, 1400, 800, 1400, 400).standing).toBe(0);
  });
  it('standing, turns about its hub in the middle of the window', () => {
    const n = 5_000_000;
    const w = wheelFor({ ...cam(0, wheelPxPerBp(n, 1400, 800)), yaw: 1, roll: 0.5 }, n, 1400, 800, 1400, 400);
    expect(w.cx).toBeCloseTo(700, 9);
    expect(w.cy).toBeCloseTo(400, 6);
  });
  it('zoomed in a little, offers only the stretch near the top', () => {
    const n = 5_000_000;
    // (Just curving, at 3.1 times the widest view's width: the wheel is far larger than the window.)
    const px = 3.1 * wheelPxPerBp(n, 1400, 800);
    const c = cam(n / 2, px);
    const w = wheelFor(c, n, 1400, 800, 1400, 400);
    expect(w.k).toBeGreaterThan(0);
    const [a, b] = rimRange(w, c, n, true, 1400, 800);
    expect(b - a).toBeLessThan(n);
    expect(b - a).toBeGreaterThan(1400 / px);
  });
  it('face-on, turns under a sideways push at the top and a downward one at three o\'clock, and not under a push across the rim', () => {
    const w = { ox: 700, oy: 400, pivotX: 0, pivotY: 0, rho: 240, yaw: 0, pitch: 0, eye: 1200, z0: 0 };
    const top = rimTangent(w);
    expect(top.tx).toBeCloseTo(240, 1);
    expect(Math.abs(top.ty)).toBeLessThan(1);
    expect(turnFor(top, 24, 0)).toBeCloseTo(0.1, 3);
    expect(Math.abs(turnFor(top, 0, 24))).toBeLessThan(0.001);
    const right = rimTangent(w, 940, 400);
    expect(turnFor(right, 0, 24)).toBeCloseTo(0.1, 2);
    expect(Math.abs(turnFor(right, 24, 0))).toBeLessThan(0.01);
  });
  it('seen from its edge, turns under an up or down push on the near side of the rim', () => {
    const w = { ox: 700, oy: 400, pivotX: 0, pivotY: 0, rho: 240, yaw: Math.PI / 2, pitch: 0, eye: 1200, z0: 0 };
    const t = rimTangent(w);
    expect(Math.abs(t.ty)).toBeGreaterThan(200);
    expect(Math.abs(t.tx)).toBeLessThan(30);
  });
  it('knows which stretch of rim a point is on, whichever way round it is counted', () => {
    const w = { cx: 500, cy: 400 };
    expect(onRim(w, 500, 100, -0.2, 0.2, 250, 350)).toBe(true); // the top
    expect(onRim(w, 800, 400, 1.4, 1.8, 250, 350)).toBe(true); // three o'clock
    expect(onRim(w, 800, 400, 1.4 + 2 * Math.PI, 1.8 + 2 * Math.PI, 250, 350)).toBe(true);
    expect(onRim(w, 800, 400, -0.2, 0.2, 250, 350)).toBe(false);
    expect(onRim(w, 500, 390, -0.2, 0.2, 250, 350)).toBe(false); // the hub
  });
  it('a spin slows, never reverses, and stops a known distance on', () => {
    fc.assert(
      fc.property(fc.double({ min: -1e6, max: 1e6, noNaN: true }), fc.double({ min: 0, max: 30, noNaN: true }), fc.double({ min: 0, max: 30, noNaN: true }), (v, t1, t2) => {
        const [a, b] = t1 < t2 ? [t1, t2] : [t2, t1];
        const p = spinAt(0, v, a);
        const q = spinAt(0, v, b);
        expect(Math.abs(q.speed)).toBeLessThanOrEqual(Math.abs(p.speed) + 1e-9);
        expect(Math.sign(q.centre - p.centre) * Math.sign(v)).toBeGreaterThanOrEqual(0);
        expect(Math.abs(q.centre)).toBeLessThanOrEqual(Math.abs(v) / 0.8 + 1e-6);
      }),
    );
  });
});

describe('looking along the rim: only what has gone past the viewer is not drawn', () => {
  const N = 5386;
  const view = (px: number, yaw: number, roll = 0, centre = 300): { c: Camera; w: ReturnType<typeof wheelFor> } => {
    const c: Camera = { centre, pxPerBp: px, pxPerAng: 2, roll, yaw };
    return { c, w: wheelFor(c, N, 1400, 800, 1400, 400) };
  };
  it('draws all of what is in front of the viewer, however near, and nothing that is level with them or behind', () => {
    const w = { eye: 1000, z0: 0 };
    for (const z of [-5000, 0, 300, 700, PAST_FROM * 1000]) expect(notPast(z, w)).toBe(1);
    for (const z of [PAST_GONE * 1000, 1000, 5000]) expect(notPast(z, w)).toBe(0);
    let last = 1;
    for (let z = 700; z <= 900; z += 5) {
      expect(notPast(z, w)).toBeLessThanOrEqual(last);
      last = notPast(z, w);
    }
    // Face-on nothing is past the viewer, at any zoom.
    for (const px of [6.5, 1, 0.3]) for (const d of [-2000, -50, 0, 50, 2000]) expect(rimInFront(view(px, 0).w, view(px, 0).c, 300 + d)).toBe(1);
  });
  it('a wheel that is all in front of the viewer is whole from every side', () => {
    fc.assert(
      fc.property(fc.double({ min: -7, max: 7, noNaN: true }), fc.double({ min: -7, max: 7, noNaN: true }), fc.double({ min: 1, max: 1.15, noNaN: true }), fc.double({ min: 0, max: 1, noNaN: true }), (yaw, roll, times, round) => {
        // The widest view, and a little closer: every point of the rim is drawn.
        const { c, w } = view(wheelPxPerBp(N, 1400, 800) * times, yaw, roll);
        expect(rimInFront(w, c, c.centre + round * N)).toBe(1);
      }),
    );
    // Swung without a tip, it is whole while it is a true circle (up to a fifth closer than the widest view).
    for (const deg of [45, 70, 90, -90]) for (const times of [1.1, 1.2]) {
      const { c, w } = view(wheelPxPerBp(N, 1400, 800) * times, (deg * Math.PI) / 180);
      for (let k = 0; k < 40; k++) expect(rimInFront(w, c, c.centre + (k / 40) * N)).toBe(1);
    }
  });
  it('swung round, a wheel far larger than the window (or the straight molecule) goes past the viewer on one side only', () => {
    fc.assert(
      // (At widths where the wheel is not tipped to face its rim: there the swing alone decides.)
      fc.property(fc.constantFrom(6.5, 4, 3), fc.double({ min: 0.6, max: 2.5, noNaN: true }), fc.boolean(), (px, swing, left) => {
        const { c, w } = view(px, left ? -swing : swing);
        const away = awayAlong(w);
        const step = Math.min(1.2 * w.eye / Math.abs(Math.sin(swing)) / px, w.k > 0 ? (0.45 * Math.PI) / (px * w.k) : Infinity);
        // The title's position, and all of the side going away, are drawn.
        expect(rimInFront(w, c, c.centre)).toBe(1);
        for (let k = 1; k <= 10; k++) expect(rimInFront(w, c, c.centre + (away * step * k) / 10)).toBe(1);
        // The other side comes toward the viewer: nearer and nearer, drawn whole while it is in
        // front of them, and never again once it is past.
        let z = rimDepth(w, c, c.centre, 0);
        let last = 1;
        for (let k = 1; k <= 40; k++) {
          const i = c.centre - (away * step * k) / 40;
          expect(rimDepth(w, c, i, 0)).toBeGreaterThan(z);
          z = rimDepth(w, c, i, 0);
          const front = rimInFront(w, c, i);
          expect(front).toBeLessThanOrEqual(last);
          if ((z - w.z0) / w.eye < PAST_FROM) expect(front).toBe(1);
          last = front;
        }
      }),
    );
  });
  it('follows the far side until it leaves the window or is lost in the distance, and no farther', () => {
    const win = [0, 0, 1400, 800] as const;
    expect(farFade(1)).toBe(1);
    expect(farFade(FAR_GONE)).toBe(0);
    // Face-on there is nothing to follow.
    expect(rimFarReach(view(6.5, 0).w, view(6.5, 0).c, ...win)).toBe(0);
    fc.assert(
      fc.property(fc.constantFrom(8, 6.5, 5.2), fc.double({ min: 1.2, max: 1.94, noNaN: true }), fc.boolean(), (px, swing, left) => {
        // Straight, and swung nearly head-on: the molecule goes away to a point, inside the window.
        const { c, w } = view(px, left ? -swing : swing);
        const far = rimFarReach(w, c, ...win);
        const end = c.centre + awayAlong(w) * far;
        // Where it stops it is lost in the distance (drawn at under a twentieth of its size) …
        expect(rimScale(w, c, end)).toBeLessThan(FAR_GONE * 1.05);
        expect(farFade(rimScale(w, c, end))).toBeLessThan(0.01);
        // … and it grows smaller all the way there.
        let last = Infinity;
        for (let k = 0; k <= 20; k++) {
          const scale = rimScale(w, c, c.centre + (awayAlong(w) * far * k) / 20);
          expect(scale).toBeLessThan(last);
          last = scale;
        }
      }),
    );
    fc.assert(
      fc.property(fc.constantFrom(3, 2, 1), fc.double({ min: 0.9, max: 2.2, noNaN: true }), fc.boolean(), (px, swing, left) => {
        // Curved and larger than the window: followed to where it leaves the window, or is lost, and not past its foot.
        const { c, w } = view(px, left ? -swing : swing);
        const far = rimFarReach(w, c, ...win);
        const half = Math.PI / (px * w.k);
        expect(far).toBeGreaterThan(0);
        expect(far).toBeLessThanOrEqual(half + 1e-6);
        const end = c.centre + awayAlong(w) * far;
        const [x, y] = rimPoint(w, c, end, 0);
        const out = x < 0 || x > 1400 || y < 0 || y > 800;
        expect(out || rimScale(w, c, end) < FAR_GONE * 1.05 || far > half - 1e-6).toBe(true);
      }),
    );
  });
});

describe('where the genes float', () => {
  const deg = (d: number): number => (d * Math.PI) / 180;
  it('over the rim while the wheel\'s face is seen, beside it from the edge, and back as soon as the view is', () => {
    for (const d of [0, 20, 45, 50, 130, 180, 310]) expect(genesBeside(deg(d), 0)).toBe(0);
    for (const d of [65.01, 80, 90, 100, 114.9, 270]) expect(genesBeside(deg(d), 0)).toBeCloseTo(1, 9);
    // Tipped over is edge-on too.
    expect(genesBeside(0, deg(90))).toBeCloseTo(1, 9);
    expect(genesBeside(0, deg(30))).toBe(0);
    // It depends on the view alone, the same from either side, and goes over evenly between.
    fc.assert(
      fc.property(fc.double({ min: -7, max: 7, noNaN: true }), fc.double({ min: -7, max: 7, noNaN: true }), (yaw, pitch) => {
        const g = genesBeside(yaw, pitch);
        expect(g).toBeGreaterThanOrEqual(0);
        expect(g).toBeLessThanOrEqual(1);
        expect(genesBeside(-yaw, pitch)).toBeCloseTo(g, 9);
        expect(genesBeside(yaw + Math.PI, -pitch)).toBeCloseTo(g, 9);
        expect(faceOn(yaw, pitch) ** 2 + headOn(yaw, pitch) ** 2).toBeLessThanOrEqual(1 + 1e-9);
      }),
    );
    let last = 0;
    for (let d = 50; d <= 65; d += 0.5) {
      const g = genesBeside(deg(d), 0);
      expect(g).toBeGreaterThanOrEqual(last);
      last = g;
    }
  });
});
