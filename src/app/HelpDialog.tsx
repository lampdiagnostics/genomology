// ? How to: short points on moving, zooming, turning, files, what is drawn, how true it is,
// this beta, and credits. Centred, with a ×. It can open at a section (the Beta mark opens
// About this beta). Kept short on purpose: one line a point.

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

        <h3>Move along the sequence</h3>
        <ul>
          <li><b>Scroll</b>: travel along the sequence; up and right are forward (toward 3′), down and left are back. The arrows, held, do the same: ↑ → forward, ↓ ← back.</li>
          <li><b>◀◀ ▶▶</b> (J, L): move toward 5′ or 3′ by itself.</li>
          <li><b>Speed</b>: ▶▶ goes a pace faster toward 3′, from 0.5 to 500,000 base pairs a second. While it is moving toward 5′, ▶▶ slows it instead, pace by pace, down to a hold, and then on toward 3′. ◀◀ is the same the other way. The pace is written beside the buttons.</li>
          <li><b>Space</b> (K): hold still or move.</li>
          <li><b>Home</b> (0): back to the start.</li>
        </ul>

        <h3>Move the molecule about the window</h3>
        <ul>
          <li><b>Click and drag</b>: take hold of the molecule and put it anywhere in the window. It cannot be put right out of it: at the letters it can go up or down until it has left from between its two rows of letters, which stay in the window, one beside the other at that edge.</li>
          <li><b>W A S D</b>, held: the same by the keyboard. You move up, left, down and right, and the picture goes the other way. Let go and it glides to a stop.</li>
          <li><b>Z, X</b>, held: nearer and farther. The picture grows or shrinks just as it is (to eight times; to half, or from the wheel to an eighth): its shape and its level of detail do not change.</li>
          <li><b>F</b>, held with any of these or with the arrows: three times as fast.</li>
          <li><b>Home</b> (0) puts everything back.</li>
        </ul>

        <h3>Zoom</h3>
        <ul>
          <li><b>Shift + scroll</b>, <b>Shift + ↑ ↓</b>, pinch, + −: out to the genes and the whole molecule as a wheel, and back in. From closest to widest: atoms, base pairs, sequence, genes, the wheel.</li>
          <li><b>No closer than the opening view</b>, and nothing stretches the molecule: it is never drawn out of shape there.</li>
          <li><b>The place you set out from stays in the middle</b> as you zoom out. First the molecule lies straight across the window, with its genes over it. Zooming out farther it curves into a circle, with that place at the top; farther still, it grows smaller.</li>
          <li><b>Upright</b> (☰ More › Look): the molecule from the top of the window to the bottom, its start at the top, with the writing still level. (A gene's name runs along its bar.)</li>
          <li><b>Amino acids</b>: at the opening view only the sequence's own letters are written; the amino acids' rows come in as soon as you begin to zoom out.</li>
          <li><b>Scale</b>, bottom right: the next step out.</li>
        </ul>

        <h3>Turn the view (any zoom)</h3>
        <ul>
          <li><b>Option + scroll or drag, sideways</b> (Option + ← →): about the upright axis. A quarter turn is end-on.</li>
          <li><b>Option + scroll or drag, up and down</b> (Option + ↑ ↓, or the right button): about the level axis (the molecule's own, when zoomed in).</li>
          <li><b>Option + an arrow, tapped</b>: a quarter turn that way, to the next square view. Held, it turns for as long as you hold it.</li>
          <li><b>On a touch screen</b>: a finger along the molecule travels, up and down zooms; a pinch zooms; two fingers moved together up or down turn it about the level axis.</li>
          <li><b>Zooming keeps the view</b>: in or out, you go on looking the same way.</li>
          <li><b>Home</b> (0): side-on and level again.</li>
          <li>At the atoms, end-on, base pairs appear or disappear one at a time as it moves.</li>
        </ul>

        <h3>Paths (presentations)</h3>
        <ul>
          <li><b>▷ Paths</b> (P): name a path and choose ＋ Make a path from here; what is on screen becomes START (the place, the zooms, the turn, the pace and the look). Go anywhere and press <b>Enter</b> for each next point; give a point a caption if you like; End the path keeps it.</li>
          <li><b>▷ Play</b> (or Enter, when none is showing) flies a path from point to point by itself. Take the controls at any moment and it holds where it is; <b>Enter</b> flies back and plays on; ‹ › step a point; <b>Esc</b> ends it.</li>
          <li><b>⏺ Record</b> plays a path with the controls hidden and records it as a video (an MP4, 30 frames a second, at most 1920 × 1080) into your Downloads, with each point's caption written in it.</li>
          <li>A path is a small .genomology.json file for the sequence it was made on. This browser keeps yours; ⤓ downloads one, and one dropped on the window is opened. Nothing is sent anywhere.</li>
        </ul>
        <h3>The wheel (zoomed right out)</h3>
        <ul>
          <li><b>Scroll</b>, wherever the pointer is: spin it; up is forward, toward 3′. <b>The arrows, held</b>: the same (↑ → forward, ↓ ← back). ◀◀ ▶▶ (J, L): its pace.</li>
          <li><b>Click and drag</b>, or <b>W A S D</b>: take hold of the wheel and move it about the window, to bring any part of it to the middle. <b>Z, X</b>: nearer and farther, the wheel just as it is. <b>Home</b> puts it back. (On a touch screen: a finger off the rim moves it; on the rim it spins it, and a flick spins it on.)</li>
          <li><b>Zoom</b> (to the next level of detail, and back to the straight molecule): Shift + scroll, Shift + ↑ ↓, pinch, + and −. Scrolling out past the whole wheel backs away from it.</li>
          <li><b>Option + scroll or drag</b>: turn it in space, as above.</li>
          <li><b>Genes</b>: slim solid bars floating off the stretch that codes for them, on a faint beam: outside the wheel for genes read along the sequence, inside it for genes on the other strand. Seen from the wheel's edge they float beside it instead, so that they do not stand between you and the rim. Genes that overlap float at different heights, each with its name on the side nearest you. Turned, a bar hides what is behind it.</li>
        </ul>
        <p className="credits">Review controls, at the bottom left when the page opens and in ☰ More, lists what the controls do in the view you are in.</p>

        <h3 id="about-files">Your files</h3>
        <ul>
          <li><b>Drop</b> FASTA, FASTQ, GenBank or GFF on the window (O to browse). .gz works.</li>
          <li><b>GFF alone</b>: adds genes to the open sequence. Drop it with its FASTA, or after. A <b>BED</b> file adds a ring of its own.</li>
          <li><b>Several sequences</b> lie end to end. Click one in the map at the top, or Page Up / Page Down.</li>
          <li><b>Private</b>: files are read in your browser and sent nowhere.</li>
        </ul>

        <h3>What you see</h3>
        <ul>
          <li>
            <b>Atoms</b>: balls on a skeleton of bonds, coloured{' '}
            <span style={{ color: nt.A }}>A</span> <span style={{ color: nt.C }}>C</span>{' '}
            <span style={{ color: nt.G }}>G</span> <span style={{ color: nt.T }}>T</span>. Shading marks out each nucleotide.
          </li>
          <li><b>Base pairs</b>: two backbones and a rung for each pair.</li>
          <li><b>Sequence</b>: blocks of colour, each the mix of its bases.</li>
          <li><b>Genes</b>: floating bars, each with an arrowhead pointing the way it is read; above the molecule for one strand, below for the other.</li>
          <li><b>Amino acids in six frames</b>, at the letters: what each three bases would make by the standard genetic code. Three rows above the letters for the sequence as given, three below for the other strand, read the other way. * is a stop. Every possible reading is shown, whether or not anything is made there. Zooming out, the genes arrive while the rows are still there: each gene's own row is marked in its colour and its beam rises from that row. Then the rows go, and the beam comes down to the strand the gene is on.</li>
        </ul>

        <h3>How true it is</h3>
        <ul>
          <li><b>Ideal B-DNA</b> (Arnott &amp; Hukins 1972): 3.38 Å a pair, 10 pairs a turn. Real DNA has about 10.5, and bends.</li>
          <li><b>Atoms</b>: no hydrogens; balls smaller than real atoms (☰ More › Atom size).</li>
          <li><b>The wheel</b> is a way to see the whole, not the molecule's shape.</li>
          <li><b>Stretched?</b> ☰ More › Listed under the title › Showing says whether the picture is in its true shape.</li>
          <li><b>PhiX174</b>: Illumina's reference; {PHIX_DIFFERENCES.length} bases differ from NC_001422.1 ({PHIX_DIFFERENCES.map((d) => `${d.pos} ${d.refseq}→${d.illumina}`).join(', ')}). Drawn double-stranded; the virus carries one strand.</li>
          <li><b>Your files</b>: other letters become N; always shown as a circle: where a file says linear, the join of end and start is marked; reads are not assembled (first 5,000 shown).</li>
        </ul>

        <h3 id="about-beta">About this beta</h3>
        <ul>
          <li><b>A public beta.</b> It works, it is not finished, it will change.</li>
          <li><b>Privacy</b>: no cookies, no accounts. Paths you make are kept in your own browser and sent nowhere; nothing else is stored. Page views are counted without identifying anyone (Cloudflare Web Analytics).</li>
          <li><b>Write to us</b>: <a href="mailto:hello@genomology.org">hello@genomology.org</a>.</li>
          <li><b>Open source</b>: <a href="https://github.com/lampdiagnostics/genomology" target="_blank" rel="noreferrer">github.com/lampdiagnostics/genomology</a>.</li>
        </ul>

        <h3>More keys</h3>
        <ul>
          <li><b>M</b> menu · <b>H</b> hide the controls · <b>O</b> open a file · <b>?</b> this page · <b>Esc</b> close.</li>
        </ul>

        <h3>Credits</h3>
        <ul className="credits">
          <li>A companion to <a href="https://sp4cetime.org" target="_blank" rel="noreferrer">sp4cetime</a>, by Lamp Diagnostics.</li>
          <li>B-DNA coordinates: Arnott &amp; Hukins, <i>Biochem. Biophys. Res. Commun.</i> 47 (1972) 1504–1509, via Amber NAB and David O'Connor's mol_defs.</li>
          <li>PhiX174: NCBI RefSeq NC_001422.1 (genes) and Illumina's PhiX reference (sequence).</li>
          <li>Atom sizes: Bondi, <i>J. Phys. Chem.</i> 68 (1964) 441–451. Colours as in genome browsers.</li>
        </ul>
        <p className="version-line">Genomology {__APP_VERSION__} · beta</p>
      </div>
    </div>
  );
}
