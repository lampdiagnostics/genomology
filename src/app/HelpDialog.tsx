// ? How to: instructions, what is drawn and how sure it is, and credits. Centred, with a ×.

import { useEffect, useRef } from 'react';
import type { Theme } from '../core/theme';
import { PHIX_DIFFERENCES } from './data';

export function HelpDialog({ onClose, theme }: { onClose: () => void; theme: Theme }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => ref.current?.focus(), []);
  const nt = theme.nucleotides;
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal box" role="dialog" aria-modal="true" aria-label="How to" tabIndex={-1} ref={ref} onClick={(e) => e.stopPropagation()}>
        <button className="close" onClick={onClose} aria-label="Close">×</button>
        <h2>How to</h2>
        <p>
          A DNA double helix lies across the window. The upper strand is the sequence as given, read
          5′→3′ from left to right; the lower strand is its complement, running the other way. The marks
          above and below the middle point at the base pair named in the top-left box.
        </p>
        <ul>
          <li><b>Move along it:</b> drag sideways, scroll sideways, or ← → (Shift: 10 bp). ◀ 5′ and 3′ ▶ set it moving; Space pauses. A circular sequence goes round and round; a linear one stops at its end.</li>
          <li><b>Turn it about its own axis:</b> drag up or down, or ↑ ↓.</li>
          <li><b>Width</b> (how far apart the base pairs are): scroll or pinch, + and −, or the Width buttons.</li>
          <li><b>Height</b> (how tall the molecule is): Shift + scroll, a two-finger vertical pinch, [ and ], or the Height buttons. <b>True shape</b> (0) puts back its real proportions.</li>
          <li><b>H</b> or the eye hides the boxes, then the labels, then brings them back. On a phone, tap empty space.</li>
        </ul>
        <h3>What you see as you zoom out</h3>
        <ul>
          <li>
            <b>Atoms:</b> every atom, as a wireframe of its bonds with a round ball on each atom, coloured by nucleotide:{' '}
            <span style={{ color: nt.A }}>A</span>, <span style={{ color: nt.C }}>C</span>,{' '}
            <span style={{ color: nt.G }}>G</span>, <span style={{ color: nt.T }}>T</span>. Each base is in its
            nucleotide's full colour, its sugar and phosphate paler; nitrogen, oxygen and phosphorus are
            lighter than carbon. Dashed lines are the hydrogen bonds that hold each pair together (two for
            A·T, three for G·C). Hydrogen atoms are not drawn. Zooming stretches the wireframe, never the balls, so when the picture is stretched the bonds show between them.
          </li>
          <li><b>Base pairs:</b> the two backbones (through the phosphorus atoms) and a rung for each pair, half in each base's colour. The wide and narrow gaps between the backbones are the major and minor grooves.</li>
          <li><b>Sequence:</b> a band of colour blocks, the upper half the upper strand and the lower half its complement; each block mixes the colours of the bases in it (1, 2, 5, 10 … bp a block, as the box says).</li>
          <li><b>Genes:</b> arrows under the band, pointing 5′→3′ along the strand they are read from.</li>
        </ul>
        <h3>How true it is</h3>
        <p>
          The helix is the B-DNA fiber model of Arnott and Hukins (1972), built atom by atom: 3.38 Å
          between base pairs, 36° of twist, 10 base pairs a turn, 20 Å across. DNA in water is close to
          it, with about 10.5 base pairs a turn; real DNA also bends and breathes, and the twist varies a
          little with the sequence. Here every pair is ideal. The height and width zooms can stretch the
          picture; the top-left box says when it is not in its true shape.
        </p>
        <p>
          <b>PhiX174</b> is the small virus whose genome Illumina adds to every sequencing run as a
          control. Its 5,386 bases are shown as Illumina's PhiX reference, which differs from the NCBI
          reference sequence (NC_001422.1) at {PHIX_DIFFERENCES.length} places (
          {PHIX_DIFFERENCES.map((d) => `${d.pos} ${d.refseq}→${d.illumina}`).join(', ')}). In the virus the
          genome is a single strand; it is shown here as the double-stranded form it takes inside its host.
          Its genes overlap, some in different reading frames: B lies inside A, E inside D, and K across A
          and C.
        </p>
        <h3>Credits</h3>
        <ul className="credits">
          <li>A companion to <a href="https://sp4cetime.org" target="_blank" rel="noreferrer">sp4cetime</a> by Lamp Diagnostics; the same bones, turned from the solar system's path to a molecule's.</li>
          <li>B-DNA coordinates: S. Arnott &amp; D. W. L. Hukins, <i>Biochem. Biophys. Res. Commun.</i> 47 (1972) 1504–1509, as tabulated in Amber NAB (fd_helix) and transcribed in David O'Connor's mol_defs.</li>
          <li>PhiX174: NCBI RefSeq NC_001422.1 (genes; public domain) and Illumina's PhiX control reference (sequence).</li>
          <li>Nucleotide colours follow the convention of genome browsers (A green, C blue, G amber, T red).</li>
        </ul>
      </div>
    </div>
  );
}
