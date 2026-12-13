// ? How to: instructions, what is drawn and how sure it is, opening files, about this beta,
// and credits. Centred, with a ×. It can open at a section (the Beta mark opens About this beta).

import { useEffect, useRef } from 'react';
import type { HelpAt } from './App';
import type { Theme } from '../core/theme';
import { PHIX_DIFFERENCES } from './data';

export function HelpDialog({ onClose, theme, at }: { onClose: () => void; theme: Theme; at: HelpAt }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
    if (at === 'top') return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    ref.current?.querySelector(`#about-${at}`)?.scrollIntoView({ block: 'start', behavior: reduced ? 'auto' : 'smooth' });
  }, [at]);
  const nt = theme.nucleotides;
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal box" role="dialog" aria-modal="true" aria-label="How to" tabIndex={-1} ref={ref} onClick={(e) => e.stopPropagation()}>
        <button className="close" onClick={onClose} aria-label="Close">×</button>
        <h2>How to</h2>
        <p>
          A DNA double helix lies across the window. The upper strand is the sequence as given, read
          5′→3′ from left to right; the lower strand is its complement, running the other way. The marks
          above and below the middle point at the base pair whose position is in the title box.
        </p>
        <ul>
          <li><b>Move along it:</b> drag, slide sideways, or ← → (Shift: ten times as far). ◀◀ and ▶▶ (J and L) set it moving toward 5′ or 3′, and pressed again step up the pace; Space or K holds it still. A circular sequence goes round and round; a linear one stops at its end.</li>
          <li><b>Turn it about its own axis:</b> hold Option (Alt) and scroll or drag up and down, or drag with the right button, or Option + ↑ ↓. On a touch screen, two fingers moved up or down together.</li>
          <li><b>Swing it round to see it end-on</b> (in the atom view): hold Option (Alt) and scroll or drag from side to side, or Option + ← →, or ☰ More › Turn. It goes round and round with no stop: a quarter turn is end-on, half a turn shows the molecule from behind (the sequence then reads right to left), and so on. One way you look along the molecule from its 3′ end: as it moves toward 3′, base pairs appear in front, one at a time. The other way you look from its 5′ end, and they disappear one at a time. The pair in the middle of the window is always the nearest one drawn; about thirty pairs beyond it fade into the distance. The letters stay with their base pairs as it swings, closing up; near end-on only the letters of the pair in the middle are left: the one arriving or leaving.</li>
          <li><b>Width</b> (how far apart the base pairs are): scroll or pinch, ↑ ↓, the Width buttons in ☰ More, or the scale at the bottom right, which steps to the next scale out. On a touch screen, one finger up or down.</li>
          <li><b>Height</b> (how tall the molecule is): Shift + scroll, a two-finger vertical pinch, [ and ]. <b>True shape</b> (T, or ☰ More › Height) puts back its real proportions. A line under the scale says when the picture is stretched.</li>
          <li><b>Home</b> (0) goes back to the opening screen: position 1, the atoms, side-on and level. ☰ More › Go to takes you to any position.</li>
          <li><b>☰ More</b> (M) has the rest: opening a file, going to a position or a gene, the three looks, and what is listed under the title.</li>
          <li>The picture fills the window; ☰ More › Look › Round window puts it in a round one, as sp4cetime's.</li>
          <li><b>H</b> hides the controls, then the labels, then brings them back. On a touch screen, tap empty space.</li>
        </ul>
        <h3>What you see as you zoom out</h3>
        <ul>
          <li>
            <b>Atoms:</b> every atom as a round ball on a skeleton of its bonds, coloured by nucleotide:{' '}
            <span style={{ color: nt.A }}>A</span>, <span style={{ color: nt.C }}>C</span>,{' '}
            <span style={{ color: nt.G }}>G</span>, <span style={{ color: nt.T }}>T</span>. Each base is in its
            nucleotide's full colour, its sugar and phosphate paler; nitrogen, oxygen and phosphorus are
            lighter than carbon. The balls are drawn smaller than the atoms really are, so there is space
            between them and the bonds show. Behind them, a flat-sided shading with a dark edge marks out the space
            each nucleotide takes up (its base as a plate, its sugar and phosphate beside it), a little lighter for one base pair and darker for the next,
            so the shape of the molecule and the line between neighbouring pairs can be seen (☰ More ›
            Look turns it off); dashed lines are the hydrogen bonds that hold each pair
            together (two for A·T, three for G·C). ☰ More › Look › <b>Atom size</b> grows them, up to their
            full size (the van der Waals radius), where the balls merge into the solid shape of each
            nucleotide and neighbours along a strand are shaded a little apart. Hydrogen atoms are not
            drawn. Zooming stretches the skeleton, never the balls.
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
          picture; a line under the scale at the bottom right says when it is not in its true shape.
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
        <h3 id="about-files">Your own sequences</h3>
        <p>
          Drop files anywhere on the window, or press the open button (O). A bacterial genome of 10 MB
          opens in a fraction of a second; .gz files open too. Files are read by your browser and are
          sent nowhere.
        </p>
        <ul>
          <li><b>FASTA</b> or <b>FASTQ</b>: the sequence. <b>GenBank</b> (.gbk, .gb): the sequence with its genes. <b>GFF</b> with the sequence inside it (as Prokka and Bakta write it): the same. A <b>GFF</b> alone adds genes to the sequence that is already open, matching by name; a FASTA and its GFF can be dropped together.</li>
          <li>Genes are the coding sequences and RNA genes (CDS, rRNA, tRNA and the like), named by gene name, or locus tag where there is none. ☰ More › Go to finds one by name or product.</li>
          <li>If the file holds several sequences (contigs, a chromosome and its plasmids), they are laid end to end in the file's order, each numbered from its own 1, with a line where one ends and the next begins. The file opens on the whole of it. Zoomed out, a bar above shows every one side by side (on a square-root scale, so a small plasmid can still be seen beside a chromosome): click one there, or on the molecule, or press Page Up and Page Down (, and .), to fly to it.</li>
          <li>Laid end to end, the molecule is drawn straight through from one sequence to the next, but they are not joined: the line marks the break, and at the atom level the backbone is left open there. None of them goes round and round, even one its file calls circular; a file with a single sequence still does.</li>
          <li>Letters other than A, C, G and T are shown as N. A single sequence is taken to be linear unless its file says it is circular; ☰ More › Sequence › A circle changes that.</li>
          <li>From a FASTQ file only the bases are used. A file of sequencing reads opens as its first 5,000 reads.</li>
        </ul>
        <h3 id="about-beta">About this beta</h3>
        <p>
          This is the first public version of Genomology, and it is a beta: it works, it is not finished, and
          it will change.
        </p>
        <ul>
          <li><b>Privacy:</b> no cookies, no accounts, nothing kept in your browser, and the files you open stay on your computer. The site counts page views without identifying anyone (Cloudflare Web Analytics, which uses no cookies).</li>
          <li><b>Tell us</b> what you think or what went wrong: <a href="mailto:hello@genomology.org">hello@genomology.org</a>. The kind of device and browser helps.</li>
          <li><b>Open source:</b> the code (Apache 2.0) and these notes (CC BY 4.0) are at <a href="https://github.com/lampdiagnostics/genomology" target="_blank" rel="noreferrer">github.com/lampdiagnostics/genomology</a>.</li>
        </ul>
        <h3>Credits</h3>
        <ul className="credits">
          <li>A companion to <a href="https://sp4cetime.org" target="_blank" rel="noreferrer">sp4cetime</a> by Lamp Diagnostics; the same bones, turned from the solar system's path to a molecule's.</li>
          <li>B-DNA coordinates: S. Arnott &amp; D. W. L. Hukins, <i>Biochem. Biophys. Res. Commun.</i> 47 (1972) 1504–1509, as tabulated in Amber NAB (fd_helix) and transcribed in David O'Connor's mol_defs.</li>
          <li>PhiX174: NCBI RefSeq NC_001422.1 (genes; public domain) and Illumina's PhiX control reference (sequence).</li>
          <li>Nucleotide colours follow the convention of genome browsers (A green, C blue, G amber, T red).</li>
          <li>Full atom sizes: van der Waals radii of A. Bondi, <i>J. Phys. Chem.</i> 68 (1964) 441–451.</li>
        </ul>
        <p className="version-line">Genomology {__APP_VERSION__} · beta</p>
      </div>
    </div>
  );
}
