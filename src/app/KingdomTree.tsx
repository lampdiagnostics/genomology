// The reference genomes as a map on a hand: the five kingdoms of Lynn Margulis and Karlene
// Schwartz, placed as the owner set them out. The thumb and the base of the hand are the
// prokaryotes (Bacteria and Archaea); the middle of the palm and the index finger are the
// Protoctista; the middle finger is Fungi, the ring finger Plantae, the little finger Animalia.
// Every genome in the catalogue is a leaf, joined to the wrist by branches. A leaf is a small
// picture; its name, and its kingdom's, are written only while it is pointed at or has the
// keyboard's focus, so that the map can hold many more genomes than it has room to name.
//
// The branches are ILLUSTRATIVE ONLY. They join each genome to its kingdom's part of the hand
// and the kingdoms to one root; their shapes, lengths and the order of their forks say
// nothing about how the organisms are related, and the picture says so.
//
// Viruses (bacteriophages, and in time others) are in none of the five kingdoms and are on
// no branch. Each floats in the background beside the cells it replicates in (its `hosts`).
// The drawing is this app's own plain diagram of the idea, not the book's picture.

import { useEffect, useRef } from 'react';
import { GenomeIcon } from './GenomeIcons';
import { REFERENCES, type Reference } from './references';

type Point = readonly [number, number];

/** A bough of the tree: the references of some groups, the path of its limb (from where it
 * leaves its parent to its tip), where its leaves hang and on which side their names are set. */
interface Bough {
  readonly kingdom: string;
  readonly groups: readonly Reference['group'][];
  readonly limb: readonly Point[];
  /** The first leaf's place and the step to each next one, in the picture's 900 × 640. */
  readonly first: Point;
  readonly step: Point;
  readonly side: 'left' | 'right' | 'above';
  /** Where the kingdom's name is written. */
  readonly label: Point;
}

const ROOT: Point = [450, 632];
const PALM: Point = [450, 505];
const BASE: Point = [400, 585];

/** The five digits as drawn: where each leaves the palm, and its tip. */
/** The five digits as drawn: where each leaves the palm, its tip, and how wide it is at its tip. */
const DIGITS: readonly (readonly [Point, Point, number])[] = [
  [[352, 528], [205, 425], 46], // thumb
  [[376, 446], [318, 250], 40], // index
  [[434, 428], [428, 205], 42], // middle
  [[492, 432], [538, 225], 39], // ring
  [[544, 458], [650, 300], 33], // little
];
/** A place part of the way along a digit, and `off` px to its left as it points. */
const along = (digit: number, t: number, off = 0): Point => {
  const [from, tip] = DIGITS[digit]!;
  const len = Math.hypot(tip[0] - from[0], tip[1] - from[1]);
  return [from[0] + (tip[0] - from[0]) * t + ((tip[1] - from[1]) / len) * off, from[1] + (tip[1] - from[1]) * t - ((tip[0] - from[0]) / len) * off];
};

const BOUGHS: readonly Bough[] = [
  // Prokaryotes: the base of the hand and the thumb.
  // (Bacteria and Archaea both run up through the thumb, side by side, and part near its tip.)
  { kingdom: 'Prokaryotae · Bacteria', groups: ['Bacteria'], limb: [ROOT, BASE, along(0, 0, 7), along(0, 0.62, 7), DIGITS[0]![1]], first: [140, 395], step: [0, 30], side: 'left', label: [262, 512] },
  { kingdom: 'Prokaryotae · Archaea', groups: ['Archaea'], limb: [ROOT, BASE, along(0, 0, -7), along(0, 0.62, -7), along(0, 0.86, -12)], first: [206, 352], step: [0, -30], side: 'above', label: [318, 470] },
  // Protoctista: the middle of the palm and the index finger. The other kingdoms of nucleated cells fork from it in the palm.
  { kingdom: 'Protoctista', groups: ['Protoctists'], limb: [ROOT, PALM, DIGITS[1]![0], DIGITS[1]![1]], first: [270, 232], step: [0, -30], side: 'left', label: [450, 532] },
  { kingdom: 'Fungi', groups: ['Fungi'], limb: [PALM, DIGITS[2]![0], DIGITS[2]![1]], first: [428, 168], step: [0, -30], side: 'above', label: [430, 318] },
  { kingdom: 'Plantae', groups: ['Plants'], limb: [PALM, DIGITS[3]![0], DIGITS[3]![1]], first: [548, 186], step: [0, -30], side: 'above', label: [517, 330] },
  { kingdom: 'Animalia', groups: ['Animals'], limb: [PALM, DIGITS[4]![0], DIGITS[4]![1]], first: [704, 150], step: [0, 30], side: 'right', label: [600, 382] },
];

/** Where viruses float, from the tip of their hosts' limb: one place after another. */
const BESIDE: readonly Point[] = [[74, -38], [-22, -118], [104, -84], [-70, -150], [40, -150]];

/** A smooth line through points (each corner rounded through the middle of its two sides). */
function through(points: readonly Point[]): string {
  let d = `M${points[0]![0]} ${points[0]![1]}`;
  for (let k = 1; k < points.length - 1; k++) {
    const [x, y] = points[k]!;
    const [nx, ny] = points[k + 1]!;
    d += ` Q${x} ${y} ${(x + nx) / 2} ${(y + ny) / 2}`;
  }
  const last = points[points.length - 1]!;
  return `${d} L${last[0]} ${last[1]}`;
}

export function KingdomTree({ onPick, onClose }: { onPick: (id: string) => void; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => ref.current?.focus({ preventScroll: true }), []);
  const boughs = BOUGHS.map((b) => {
    const refs = REFERENCES.filter((r) => b.groups.includes(r.group));
    const tip = b.limb[b.limb.length - 1]!;
    const leaves = refs.map((r, k) => ({ r, at: [b.first[0] + b.step[0] * k, b.first[1] + b.step[1] * k] as Point }));
    return { ...b, tip, leaves };
  });
  const viruses = REFERENCES.filter((r) => r.group === 'Viruses');
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal box tree-modal" role="dialog" aria-modal="true" aria-label="Reference genomes, as a tree on a hand of the five kingdoms" tabIndex={-1} ref={ref} onClick={(e) => e.stopPropagation()}>
        <button className="close" onClick={onClose} aria-label="Close">×</button>
        <h2>Reference genomes</h2>
        <p className="credits">The five kingdoms on a hand, after Margulis and Schwartz. Point at a picture for its name; click it to open that genome (a model of sizes, without its sequence). Viruses are on no branch: they float beside the cells they replicate in. <b>The branches are illustrative only</b>: they file each genome under its kingdom and do not show how the organisms are related.</p>
        <div className="tree">
          <svg viewBox="0 0 900 640" aria-hidden="true">
            {/* The hand. */}
            {/* The hand, as one shape: a palm narrowing to the wrist, the ball of the thumb, and five
                digits, each a little wider toward its knuckle. Then its creases. */}
            <g className="hand">
              <path d="M352 470 C350 440 372 428 400 430 L520 434 C552 436 574 452 578 480 C584 530 566 584 540 618 L536 660 L366 660 L362 618 C344 590 338 560 340 530 Z" />
              <ellipse cx="378" cy="548" rx="56" ry="70" transform="rotate(-28 378 548)" />
              {DIGITS.map(([from, tip, w], k) => (
                <g key={k}>
                  <line x1={from[0]} y1={from[1]} x2={along(k, 0.5)[0]} y2={along(k, 0.5)[1]} strokeWidth={w + 9} />
                  <line x1={from[0]} y1={from[1]} x2={tip[0]} y2={tip[1]} strokeWidth={w} />
                </g>
              ))}
            </g>
            {DIGITS.flatMap(([, , w], k) => (k === 0 ? [0.5] : [0.36, 0.68]).map((t) => {
              const a = along(k, t, w * 0.36);
              const b = along(k, t, -w * 0.36);
              return <path key={`${k}-${t}`} className="crease" d={`M${a[0].toFixed(1)} ${a[1].toFixed(1)} L${b[0].toFixed(1)} ${b[1].toFixed(1)}`} />;
            }))}
            <path className="crease" d="M372 486 C420 470 480 476 556 500" />
            <path className="crease" d="M392 600 C388 560 404 520 440 496" />
            {/* The tree: a limb for each kingdom, and a twig to each genome. */}
            {boughs.map((b) => (
              <g key={b.kingdom} className="bough">
                {/* (A wide unseen line along the limb: pointing anywhere on it shows the kingdom's name.) */}
                <path className="reach" d={through(b.limb)} />
                <path className="branch" d={through(b.limb)} />
                <text className="kingdom" x={b.label[0]} y={b.label[1]} textAnchor="middle">{b.kingdom}</text>
              </g>
            ))}
            {boughs.flatMap((b) => b.leaves.map(({ r, at }) => {
              const mid: Point = b.side === 'above' ? [b.tip[0], (b.tip[1] + at[1]) / 2] : [(b.tip[0] + at[0]) / 2, at[1]];
              return <path key={r.id} className="branch twigline" d={`M${b.tip[0]} ${b.tip[1]} Q${mid[0]} ${mid[1]} ${at[0]} ${at[1]}`} />;
            }))}
            {boughs.map((b) => <circle key={b.kingdom} className="bud" cx={b.tip[0]} cy={b.tip[1]} r="3.5" />)}
            <circle className="bud" cx={ROOT[0]} cy={ROOT[1]} r="4.5" />
          </svg>
          {boughs.flatMap((b) => b.leaves.map(({ r, at }) => (
            <button
              key={r.id} className={`leaf ${b.side}`} style={{ left: `${(at[0] / 900) * 100}%`, top: `${(at[1] / 640) * 100}%` }}
              onClick={() => { onPick(r.id); onClose(); }} aria-label={`${r.name} · ${r.assembly}`} data-name={r.name.replace(' (a set of genomes)', '')}
            >
              <GenomeIcon of={r} />
            </button>
          )))}
          {viruses.map((r, k) => {
            // Beside its hosts' limb (or, with no host given, beside the wrist), behind the leaves.
            const host = boughs.find((b) => r.hosts !== undefined && b.groups.includes(r.hosts));
            const from = host ? host.tip : ROOT;
            const nth = viruses.slice(0, k).filter((v) => v.hosts === r.hosts).length;
            const by = BESIDE[nth % BESIDE.length]!;
            return (
              <button
                key={r.id} className="leaf floating" style={{ left: `${((from[0] + by[0]) / 900) * 100}%`, top: `${((from[1] + by[1]) / 640) * 100}%`, animationDelay: `${-1.7 * k}s` }}
                onClick={() => { onPick(r.id); onClose(); }} aria-label={`${r.name} · ${r.assembly}`} data-name={r.name.replace(' (a set of genomes)', '')}
              >
                <GenomeIcon of={r} />
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
