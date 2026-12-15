// A small picture for each reference genome on the map (KingdomTree), drawn here in the same
// hand as the round buttons' icons: a 24-unit grid, round line ends, one weight. A reference
// with no picture of its own (as genomes added later will be, until one is drawn) gets its
// group's.

import type { ReactNode } from 'react';
import type { Reference } from './references';

const dot = (cx: number, cy: number, r = 0.9): ReactNode => <circle cx={cx} cy={cy} r={r} fill="currentColor" stroke="none" />;

const OWN: Record<string, ReactNode> = {
  human: <><circle cx="12" cy="5.6" r="2.3" /><path d="M12 8v7.2M7.4 11h9.2M12 15.2l-3.6 5.4M12 15.2l3.6 5.4" /></>,
  chimp: <><circle cx="12" cy="12" r="5.2" /><circle cx="5.6" cy="10.6" r="1.7" /><circle cx="18.4" cy="10.6" r="1.7" /><ellipse cx="12" cy="14.6" rx="2.7" ry="1.8" />{dot(10.2, 10.6, 0.7)}{dot(13.8, 10.6, 0.7)}</>,
  mouse: <><ellipse cx="10.6" cy="14.4" rx="6.2" ry="4" /><circle cx="6.6" cy="9.6" r="2.2" /><path d="M16.6 15.2c3 .2 4.4-1.8 3.6-4.2" />{dot(6.2, 13.6, 0.7)}</>,
  zebrafish: <><path d="M3.4 12c3.2-4.2 9.2-4.2 12.6 0-3.4 4.2-9.4 4.2-12.6 0z" /><path d="M16 12l4.6-3.4v6.8z" /><path d="M7.6 10.6h5.2M7.6 13.4h5.2" />{dot(5.8, 11.6, 0.6)}</>,
  fly: <><ellipse cx="12" cy="14" rx="1.9" ry="5" /><circle cx="12" cy="7" r="1.7" /><path d="M11.4 11.4C7 7.6 3.4 9.4 4.4 12.2c.8 2.2 4 2.2 7 .2zM12.6 11.4c4.4-3.8 8-2 7 .8-.8 2.2-4 2.2-7 .2z" /></>,
  worm: <path d="M3.4 14.6c2.4-5.2 4.6 3.6 7.2-.2s4.4-6 6.8-1.2 2.6 2.6 3.2 0" />,
  yeast: <><circle cx="10.4" cy="13.4" r="5.3" /><circle cx="16.9" cy="7.7" r="2.7" /></>,
  arabidopsis: <><path d="M12 21V9.6" /><path d="M12 13.4c-4 0-6-2-6.4-5 3.4-.6 6 1.4 6.4 5zM12 9.8c0-3.6 2-5.6 5.6-6 .4 3.6-1.6 5.8-5.6 6z" /></>,
  plasmodium: <><circle cx="12" cy="12" r="8.2" /><circle cx="10.2" cy="11.4" r="2.8" />{dot(12.5, 9.5, 1)}</>,
  dictyostelium: <><path d="M5.8 9.2c2-4 6-3 8-2s5.2 0 5 4-3 3-4 6-5 4-8 2-3-6-1-10z" /><circle cx="11" cy="12.2" r="1.6" /></>,
  enterobacterales: <><rect x="4" y="9" width="13" height="6" rx="3" /><path d="M17 11c1.6-1.4 2.4.6 3.8-.6M17 13.2c1.6 1.2 2.4-.8 3.8.4" /></>,
  streptococcus: <><circle cx="5" cy="15.4" r="2.2" /><circle cx="9.6" cy="13" r="2.2" /><circle cx="14.4" cy="11.4" r="2.2" /><circle cx="19" cy="9" r="2.2" /></>,
  lactic: <><rect x="3.6" y="6.6" width="8" height="4.2" rx="2.1" /><rect x="12" y="13.2" width="8.4" height="4.2" rx="2.1" /><rect x="5" y="14" width="4.6" height="4.2" rx="2.1" /></>,
  sulfur: <><rect x="3.6" y="8.4" width="16.8" height="7.2" rx="3.6" />{dot(8, 12, 1.1)}{dot(12, 12, 1.1)}{dot(16, 12, 1.1)}</>,
  intracellular: <><circle cx="12" cy="12" r="8.4" /><rect x="8.6" y="10.4" width="6.8" height="3.2" rx="1.6" /></>,
  archaea: <path d="M7.4 5.4h9.4l2.6 4.8-1.6 8.4H7.6L4.8 12z" />,
  phages: <><path d="M12 3l4 2.3v4.6l-4 2.3-4-2.3V5.3z" /><path d="M12 12.2V17M12 17l-4.2 3.6M12 17l4.2 3.6M12 17l-1.6 4M12 17l1.6 4" /></>,
};

const BY_GROUP: Record<Reference['group'], ReactNode> = {
  Animals: OWN.worm, Plants: OWN.arabidopsis, Fungi: OWN.yeast, Protoctists: OWN.dictyostelium,
  Bacteria: OWN.enterobacterales, Archaea: OWN.archaea, Viruses: OWN.phages,
};

export function GenomeIcon({ of: r }: { of: Reference }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {OWN[r.id] ?? BY_GROUP[r.group]}
    </svg>
  );
}
