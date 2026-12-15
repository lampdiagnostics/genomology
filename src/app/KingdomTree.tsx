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
const DIGITS: readonly (readonly [Point, Point])[] = [
  [[345, 520], [205, 425]], // thumb
  [[372, 440], [318, 250]], // index
  [[432, 420], [428, 205]], // middle
  [[494, 424], [538, 225]], // ring
  [[548, 452], [650, 300]], // little
];

const BOUGHS: readonly Bough[] = [
  // Prokaryotes: the base of the hand and the thumb.
  { kingdom: 'Prokaryotae · Bacteria', groups: ['Bacteria'], limb: [ROOT, BASE, DIGITS[0]![0], DIGITS[0]![1]], first: [150, 365], step: [0, 30], side: 'left', label: [268, 500] },
  { kingdom: 'Prokaryotae · Archaea', groups: ['Archaea'], limb: [ROOT, BASE, [330, 606]], first: [262, 612], step: [0, 30], side: 'left', label: [345, 634] },
  // Protoctista: the middle of the palm and the index finger. The other kingdoms of nucleated cells fork from it in the palm.
  { kingdom: 'Protoctista', groups: ['Protoctists'], limb: [ROOT, PALM, DIGITS[1]![0], DIGITS[1]![1]], first: [270, 232], step: [0, -30], side: 'left', label: [450, 532] },
  { kingdom: 'Fungi', groups: ['Fungi'], limb: [PALM, DIGITS[2]![0], DIGITS[2]![1]], first: [428, 168], step: [0, -30], side: 'above', label: [430, 318] },
  { kingdom: 'Plantae', groups: ['Plants'], limb: [PALM, DIGITS[3]![0], DIGITS[3]![1]], first: [548, 186], step: [0, -30], side: 'above', label: [517, 330] },
  { kingdom: 'Animalia', groups: ['Animals'], limb: [PALM, DIGITS[4]![0], DIGITS[4]![1]], first: [704, 150], step: [0, 30], side: 'right', label: [600, 382] },
];

/** Where viruses float, from the tip of their hosts' limb: one place after another. */
const BESIDE: readonly Point[] = [[52, -78], [96, -44], [18, -118], [128, -96], [70, -140]];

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
            <ellipse className="palm" cx="450" cy="520" rx="150" ry="104" />
            <rect className="palm" x="372" y="590" width="156" height="60" rx="26" />
            {DIGITS.map(([from, tip], k) => <line key={k} className="digit" x1={from[0]} y1={from[1]} x2={tip[0]} y2={tip[1]} />)}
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
