// The reference genomes as a tree, in the five kingdoms of Lynn Margulis and Karlene
// Schwartz, set out on a hand as in their metaphor: the thumb is the bacteria (the
// prokaryotes, the archaea among them), the four fingers the kingdoms of nucleated cells.
// Each reference is a leaf at the tip of its kingdom's digit; click one to open it. Viruses
// are in none of the five kingdoms and stand beside the hand. The drawing is this app's own
// plain diagram of that idea, not the book's picture.

import { useEffect, useRef } from 'react';
import { REFERENCES, type Reference } from './references';

interface Digit {
  readonly kingdom: string;
  readonly what: string;
  readonly groups: readonly Reference['group'][];
  /** Where it leaves the palm and where its tip is, in the picture's 900 × 640. */
  readonly from: readonly [number, number];
  readonly tip: readonly [number, number];
  /** Where its list of leaves is fixed: above the tip, or to the left of it (the thumb). */
  readonly list: 'above' | 'left';
}

const DIGITS: readonly Digit[] = [
  { kingdom: 'Bacteria', what: 'Prokaryotae: cells without nuclei, the archaea among them', groups: ['Bacteria', 'Archaea'], from: [345, 520], tip: [205, 425], list: 'left' },
  { kingdom: 'Protoctista', what: 'nucleated cells that are not animals, plants or fungi', groups: ['Protoctists'], from: [372, 440], tip: [318, 250], list: 'above' },
  { kingdom: 'Plantae', what: 'plants', groups: ['Plants'], from: [432, 420], tip: [428, 205], list: 'above' },
  { kingdom: 'Fungi', what: 'moulds, mushrooms and yeasts', groups: ['Fungi'], from: [494, 424], tip: [538, 225], list: 'above' },
  { kingdom: 'Animalia', what: 'animals', groups: ['Animals'], from: [548, 452], tip: [650, 300], list: 'above' },
];

export function KingdomTree({ onPick, onClose }: { onPick: (id: string) => void; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => ref.current?.focus({ preventScroll: true }), []);
  const viruses = REFERENCES.filter((r) => r.group === 'Viruses');
  const leaf = (r: Reference) => (
    <button key={r.id} className="leaf" onClick={() => { onPick(r.id); onClose(); }} title={`${r.name} · ${r.assembly}${r.checked ? '' : ' · lengths unchecked'}`}>
      {r.name.replace(/ \(.*\)$/, '')}
    </button>
  );
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal box tree-modal" role="dialog" aria-modal="true" aria-label="Reference genomes, as a tree of the five kingdoms" tabIndex={-1} ref={ref} onClick={(e) => e.stopPropagation()}>
        <button className="close" onClick={onClose} aria-label="Close">×</button>
        <h2>Reference genomes</h2>
        <p className="credits">The five kingdoms, on a hand, after Margulis and Schwartz: the thumb the bacteria, the fingers the kingdoms of cells with nuclei. Click a name. Each opens as a model of sizes, without its sequence.</p>
        <div className="tree">
          <svg viewBox="0 0 900 640" aria-hidden="true">
            {/* The hand: a palm and five digits, each a kingdom. */}
            <ellipse className="palm" cx="450" cy="520" rx="150" ry="104" />
            <rect className="palm" x="372" y="590" width="156" height="60" rx="26" />
            {DIGITS.map((d) => <line key={d.kingdom} className="digit" x1={d.from[0]} y1={d.from[1]} x2={d.tip[0]} y2={d.tip[1]} />)}
            {/* The lines within the hand, from the wrist out along each digit: the tree. */}
            {DIGITS.map((d) => <path key={d.kingdom} className="branch" d={`M450 632 Q450 ${d.from[1] + 40} ${d.from[0]} ${d.from[1]} L${d.tip[0]} ${d.tip[1]}`} />)}
            {DIGITS.map((d) => <circle key={d.kingdom} className="bud" cx={d.tip[0]} cy={d.tip[1]} r="5" />)}
          </svg>
          {DIGITS.map((d) => (
            <div key={d.kingdom} className={`twig ${d.list}`} style={{ left: `${(d.tip[0] / 900) * 100}%`, top: `${(d.tip[1] / 640) * 100}%` }}>
              {REFERENCES.filter((r) => d.groups.includes(r.group)).map(leaf)}
              <span className="kingdom" title={d.what}>{d.kingdom}</span>
            </div>
          ))}
          <div className="twig aside">
            {viruses.map(leaf)}
            <span className="kingdom" title="Viruses are in none of the five kingdoms">Viruses · outside the five kingdoms</span>
          </div>
        </div>
      </div>
    </div>
  );
}
