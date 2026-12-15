// The round buttons' icons, in sp4cetime's hand: 24-unit grid, round line ends, one weight.

import type { ReactNode } from 'react';

function Icon({ children, size = 26 }: { children: ReactNode; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  );
}

export const HomeIcon = () => (
  <Icon><path d="M3.6 11.4 12 3.9l8.4 7.5" /><path d="M5.9 9.6v9.9h4.3v-5.6h3.6v5.6h4.3V9.6" /></Icon>
);
/** Atoms: three balls touching. */
export const AtomsIcon = () => (
  <Icon><circle cx="8.3" cy="9" r="4.3" /><circle cx="15.9" cy="10.4" r="3.6" /><circle cx="11.6" cy="16.6" r="3.3" /></Icon>
);
/** Base pairs: two backbones and their rungs. */
export const PairsIcon = () => (
  <Icon><path d="M3 7c4.5 0 4.5 10 9 10s4.5-10 9-10" /><path d="M3 17c4.5 0 4.5-10 9-10s4.5 10 9 10" /><path d="M5.6 9.3v5.4M18.4 9.3v5.4" /></Icon>
);
/** Sequence: a band of blocks. */
export const BandIcon = () => (
  <Icon><rect x="3" y="8" width="18" height="8" rx="1.5" /><path d="M7.5 8v8M12 8v8M16.5 8v8M3 12h18" /></Icon>
);
/** Genes: arrows in a row. */
export const GenesIcon = () => (
  <Icon><path d="M3 6.5h9.5l3 2.5-3 2.5H3z" /><path d="M9 14h8.5l3 2.5-3 2.5H9z" /></Icon>
);
export const HelpIcon = () => (
  <Icon><path d="M8.7 9.2a3.4 3.4 0 1 1 5 3c-1 .6-1.7 1.3-1.7 2.6" /><path d="M12 18.4v.1" /></Icon>
);
/** Open a file: an arrow into a tray. */
export const OpenIcon = () => (
  <Icon><path d="M12 3.8v10.4" /><path d="M7.8 10.2 12 14.4l4.2-4.2" /><path d="M4 15.2v3.3a1.6 1.6 0 0 0 1.6 1.6h12.8a1.6 1.6 0 0 0 1.6-1.6v-3.3" /></Icon>
);
/** A hand, fingers spread: the map of reference genomes (the five kingdoms on a hand). */
export const HandIcon = () => (
  <Icon><path d="M8.2 20.2c-1.6-1.5-2.6-3.3-3.4-5.4" /><path d="M4.8 14.8 3.4 11.6" /><path d="M8 13.2 7.2 5.6" /><path d="M11.2 12.4V3.8" /><path d="M14.4 12.8 15.4 5" /><path d="M17.2 14.4l2.6-5.6" /><path d="M8.2 20.2h7.2c1.4-1.6 2-3.6 1.8-5.8" /></Icon>
);
export const MoreIcon = () => (
  <Icon><path d="M4.5 7h15M4.5 12h15M4.5 17h15" /></Icon>
);
export const BackIcon = () => (
  <Icon size={24}><path d="M11.5 6.5 5 12l6.5 5.5z" fill="currentColor" /><path d="M19 6.5 12.5 12l6.5 5.5z" fill="currentColor" /></Icon>
);
export const ForwardIcon = () => (
  <Icon size={24}><path d="M12.5 6.5 19 12l-6.5 5.5z" fill="currentColor" /><path d="M5 6.5 11.5 12 5 17.5z" fill="currentColor" /></Icon>
);
export const PlayIcon = () => (
  <Icon size={24}><path d="M8 5.5 18.5 12 8 18.5z" fill="currentColor" /></Icon>
);
export const PauseIcon = () => (
  <Icon size={24}><path d="M8.5 6v12M15.5 6v12" strokeWidth={3} /></Icon>
);
