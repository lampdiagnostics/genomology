import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { blendPose, DEFAULT_LOOK, isPathFileName, nearestLap, nearestTurn, parsePathFile, PathError, pathFileName, pointLabel, toPathFile, type Path, type PathPoint, type Pose } from './path';

const point = (over: Partial<PathPoint> = {}): PathPoint => ({
  centre: 0, pxPerBp: 34, pxPerAng: 12, roll: 0, yaw: 0, panX: 0, panY: 0, away: 1, speed: 2, playing: true, look: DEFAULT_LOOK, caption: '', ...over,
});
const path = (points: PathPoint[]): Path => ({ id: 'p1', name: 'Round PhiX174', created: '2026-12-18T22:00:00.000Z', sequence: { name: 'PhiX174', length: 5386 }, points });

describe('paths', () => {
  it('names its points START, 2, 3, … END', () => {
    expect([0, 1, 2, 3].map((i) => pointLabel(i, 4))).toEqual(['START', '2', '3', 'END']);
    expect(pointLabel(0, 1)).toBe('START');
  });

  it('a file lists only what differs from the opening look, and reads back as it was written', () => {
    const p = path([
      point(),
      point({ centre: 2694.5, pxPerBp: 0.2145, pxPerAng: 0.9, roll: 0.5, yaw: -1.2, panX: 40, panY: -12.5, away: 2, playing: false, caption: 'The whole of it', pause: 4, travel: 6, look: { ...DEFAULT_LOOK, themeId: 'bright', aminoAcids: true, hidden: 1 } }),
    ]);
    const file = toPathFile(p);
    expect(file.points[0]).toEqual({ at: 1, zoom: [34, 12], pace: 2 });
    expect(file.points[1]!.look).toEqual({ themeId: 'bright', aminoAcids: true, hidden: 1 });
    const back = parsePathFile(JSON.parse(JSON.stringify(file)));
    expect(back.name).toBe(p.name);
    expect(back.sequence).toEqual(p.sequence);
    expect(back.points[0]).toEqual(p.points[0]);
    const q = back.points[1]!;
    expect(q.centre).toBeCloseTo(2694.5, 2);
    expect(q.roll).toBeCloseTo(0.5, 3);
    expect(q.yaw).toBeCloseTo(-1.2, 3);
    expect({ ...q, centre: 0, roll: 0, yaw: 0, speed: 0 }).toEqual({ ...p.points[1]!, centre: 0, roll: 0, yaw: 0, speed: 0 });
  });

  it('writing and reading keep every point to what the eye can see (property)', () => {
    const arb = fc.record({
      centre: fc.double({ min: 0, max: 5385, noNaN: true }),
      pxPerBp: fc.double({ min: 0.01, max: 100, noNaN: true }),
      pxPerAng: fc.double({ min: 0.01, max: 60, noNaN: true }),
      roll: fc.double({ min: -7, max: 7, noNaN: true }),
      yaw: fc.double({ min: -7, max: 7, noNaN: true }),
      panX: fc.double({ min: -1500, max: 1500, noNaN: true }),
      panY: fc.double({ min: -900, max: 900, noNaN: true }),
      away: fc.double({ min: 1, max: 8, noNaN: true }),
      speed: fc.constantFrom(-500, -2, 0.5, 2, 5000),
      playing: fc.boolean(),
    });
    fc.assert(fc.property(fc.array(arb, { minLength: 1, maxLength: 6 }), (raw) => {
      const p = path(raw.map((r) => point(r)));
      const back = parsePathFile(JSON.parse(JSON.stringify(toPathFile(p))));
      expect(back.points.length).toBe(p.points.length);
      back.points.forEach((b, i) => {
        const a = p.points[i]!;
        expect(Math.abs(b.centre - a.centre)).toBeLessThanOrEqual(0.006);
        expect(Math.abs(b.pxPerBp / a.pxPerBp - 1)).toBeLessThan(1e-4);
        expect(Math.abs(b.pxPerAng / a.pxPerAng - 1)).toBeLessThan(1e-4);
        expect(Math.abs(b.roll - a.roll)).toBeLessThan(2e-4);
        expect(Math.abs(b.yaw - a.yaw)).toBeLessThan(2e-4);
        expect(Math.abs(b.panX - a.panX)).toBeLessThanOrEqual(0.051);
        expect(Math.abs(b.away / a.away - 1)).toBeLessThan(1e-3);
        expect(b.playing).toBe(a.playing);
        if (a.playing) expect(b.speed).toBe(a.speed);
      });
    }));
  });

  it('says in plain words what is wrong with a file that is not a path', () => {
    const good = JSON.parse(JSON.stringify(toPathFile(path([point()])))) as Record<string, unknown>;
    const bad: unknown[] = [
      null, 'a path', [], {}, { ...good, genomology: 'sequence' }, { ...good, version: 2 }, { ...good, points: [] }, { ...good, sequence: null },
      { ...good, points: [{ at: 1 }] }, { ...good, points: [{ at: 1, zoom: [34, 'tall'] }] }, { ...good, points: [{ at: 99999, zoom: [34, 12] }] },
      { ...good, points: [{ at: 1, zoom: [34, 12], away: 100 }] }, { ...good, points: [{ at: 1, zoom: [34, 12], look: { hidden: 5 } }] },
      { ...good, points: [{ at: 1, zoom: [Infinity, 12] }] }, { ...good, points: Array.from({ length: 501 }, () => ({ at: 1, zoom: [34, 12] })) },
    ];
    for (const b of bad) expect(() => parsePathFile(b)).toThrow(PathError);
    expect(() => parsePathFile(good)).not.toThrow();
  });

  it('never throws anything but a PathError, whatever it is given (property)', () => {
    fc.assert(fc.property(fc.anything(), (x) => {
      try {
        parsePathFile(x);
      } catch (e) {
        expect(e).toBeInstanceOf(PathError);
      }
    }));
  });

  it('names its file in plain letters', () => {
    expect(pathFileName('Round PhiX174: gene A*')).toBe('round-phix174-gene-a.genomology.json');
    expect(pathFileName('  ')).toBe('path.genomology.json');
    expect(isPathFileName('Tour.Genomology.JSON')).toBe(true);
    expect(isPathFileName('genome.fasta')).toBe(false);
  });

  it('turns the shorter way, and goes the nearest way round a circle (property)', () => {
    fc.assert(fc.property(fc.double({ min: -50, max: 50, noNaN: true }), fc.double({ min: -50, max: 50, noNaN: true }), (a, b) => {
      const to = nearestTurn(a, b);
      expect(Math.abs(to - a)).toBeLessThanOrEqual(Math.PI + 1e-9);
      expect(Math.abs(Math.sin(to) - Math.sin(b))).toBeLessThan(1e-9);
      expect(Math.abs(Math.cos(to) - Math.cos(b))).toBeLessThan(1e-9);
    }));
    fc.assert(fc.property(fc.double({ min: -1e5, max: 1e5, noNaN: true }), fc.integer({ min: 0, max: 5385 }), (from, to) => {
      const at = nearestLap(from, to, 5386, true);
      expect(Math.abs(at - from)).toBeLessThanOrEqual(5386 / 2 + 1e-6);
      expect((((at - to) % 5386) + 5386) % 5386).toBeCloseTo(0, 6);
      expect(nearestLap(from, to, 5386, false)).toBe(to);
    }));
  });

  it('a flight begins at one pose and ends at the next, zooms by ratio', () => {
    const a: Pose = { pxPerAng: 1, roll: 0, yaw: 6, panX: 0, panY: 10, away: 1 };
    const b: Pose = { pxPerAng: 16, roll: 1, yaw: 0.2, panX: 100, panY: -10, away: 4 };
    expect(blendPose(a, b, 0)).toEqual(a);
    const end = blendPose(a, b, 1);
    expect(end.pxPerAng).toBeCloseTo(16, 9);
    expect(end.away).toBeCloseTo(4, 9);
    expect(end.yaw).toBeCloseTo(0.2 + 2 * Math.PI, 9); // the shorter way from 6 is on round, not back
    const mid = blendPose(a, b, 0.5);
    expect(mid.pxPerAng).toBeCloseTo(4, 9);
    expect(mid.away).toBeCloseTo(2, 9);
    expect(mid.panX).toBeCloseTo(50, 9);
    expect(mid.panY).toBeCloseTo(0, 9);
  });
});
