// ? How to. The whole window, dimmed and blurred over the picture, with a × at the top right and
// three pages chosen along the top (the owner, 31 Dec 2026, after a virtual tour's page of
// controls): BASIC and ADVANCED are tables of controls, the keys drawn as keys on the left and
// what each does on the right, under "Mouse", "Keyboard" and "Touch"; ABOUT keeps what is not a
// control (paths, files, what is drawn, how true it is, this beta, credits). It can open at a
// section of ABOUT (the Beta mark opens About this beta). Fetched when first opened.

import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { HelpAt } from './App';
import type { Theme } from '../core/theme';
import { PHIX_DIFFERENCES } from './data';

type Page = 'basic' | 'advanced' | 'about';
const PAGES: readonly { id: Page; label: string }[] = [{ id: 'basic', label: 'Basic' }, { id: 'advanced', label: 'Advanced' }, { id: 'about', label: 'About' }];

/** A key, drawn as a key. */
const K = ({ children }: { children: ReactNode }) => <kbd>{children}</kbd>;
/** The four arrows, laid out as on a keyboard. */
const Arrows = () => <span className="keys-t"><K>↑</K><span><K>←</K><K>↓</K><K>→</K></span></span>;
const Wasd = () => <span className="keys-t"><K>W</K><span><K>A</K><K>S</K><K>D</K></span></span>;
/** One control: how it is done, and what it does. */
const Row = ({ how, children }: { how: ReactNode; children: ReactNode }) => (
  <div className="howto-row"><div className="how">{how}</div><div className="what">{children}</div></div>
);

export default function HelpDialog({ onClose, theme, at }: { onClose: () => void; theme: Theme; at: HelpAt }) {
  const ref = useRef<HTMLDivElement>(null);
  const [page, setPage] = useState<Page>(at === 'top' ? 'basic' : 'about');
  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
    if (at === 'top') return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    ref.current?.querySelector(`#about-${at}`)?.scrollIntoView({ block: 'start', behavior: reduced ? 'auto' : 'smooth' });
  }, [at]);
  const nt = theme.nucleotides;
  return (
    <div className="howto" role="dialog" aria-modal="true" aria-label="How to" tabIndex={-1} ref={ref} onClick={onClose}>
      <button className="howto-close" onClick={onClose} aria-label="Close">×</button>
      <div className="howto-page" onClick={(e) => e.stopPropagation()}>
        <div className="howto-tabs" role="tablist" aria-label="How to">
          {PAGES.map((t) => (
            <button key={t.id} role="tab" aria-selected={page === t.id} className={page === t.id ? 'on' : ''} onClick={() => { setPage(t.id); ref.current?.scrollTo({ top: 0 }); }}>{t.label}</button>
          ))}
        </div>

        {page === 'basic' && (
          <>
            <h2>Mouse</h2>
            <Row how="Scroll">Travel along the sequence</Row>
            <Row how={<><K>Shift</K> + scroll</>}>Zoom out to the genes and the circle, and back</Row>
            <Row how="Click and drag">Move the molecule about the window</Row>
            <Row how={<><K>Option</K> + drag</>}>Turn the view</Row>

            <h2>Keyboard</h2>
            <Row how={<Arrows />}>Travel along the sequence</Row>
            <Row how={<><K>Space</K></>}>Hold still, or move</Row>
            <Row how={<><K>+</K><K>−</K></>}>Zoom in and out</Row>
            <Row how={<K>0</K>}>Home: back to the start</Row>
            <Row how={<K>M</K>}>Hide or show the menu</Row>
            <Row how={<><K>?</K><K>Esc</K></>}>Open and close this page</Row>

            <h2>Touch</h2>
            <Row how="A finger, along the molecule">Travel along the sequence</Row>
            <Row how="A finger, up or down, or a pinch">Zoom</Row>
            <Row how="Two fingers, up or down">Turn the view</Row>
          </>
        )}

        {page === 'advanced' && (
          <>
            <h2>Mouse</h2>
            <Row how="Scroll">Travel along the sequence: up and right are forward (toward 3′)</Row>
            <Row how={<><K>Shift</K> + scroll</>}>Zoom: atoms, base pairs, sequence, genes, the circle</Row>
            <Row how="Click and drag">Move the molecule, or the circle, about the window</Row>
            <Row how={<><K>Option</K> + scroll or drag, sideways</>}>Turn about the upright axis</Row>
            <Row how={<><K>Option</K> + scroll or drag, up and down</>}>Turn about the level axis (also the right button)</Row>
            <Row how="The scale, bottom right">The next step out</Row>
            <Row how="◀◀ ▶▶, bottom left">A pace slower or faster, toward 5′ or 3′</Row>

            <h2>Keyboard</h2>
            <Row how={<Arrows />}>Travel: ↑ → forward, ↓ ← back</Row>
            <Row how={<Wasd />}>Move the molecule about the window</Row>
            <Row how={<><K>Z</K><K>X</K></>}>Nearer and farther, the picture just as it is</Row>
            <Row how={<K>F</K>}>Held with any of these: three times as fast</Row>
            <Row how={<><K>Shift</K> + <K>↑</K><K>↓</K> <span className="or">or</span> <K>+</K><K>−</K></>}>Zoom</Row>
            <Row how={<><K>Option</K> + <K>←</K><K>↑</K><K>↓</K><K>→</K></>}>Tapped: a quarter turn. Held: turn for as long as you hold</Row>
            <Row how={<><K>J</K><K>L</K></>}>Move by itself toward 5′ or 3′; again for the next pace</Row>
            <Row how={<><K>Space</K> <span className="or">or</span> <K>K</K></>}>Hold still, or move</Row>
            <Row how={<K>0</K>}>Home: the start, side-on and level</Row>
            <Row how={<><K>PgUp</K><K>PgDn</K></>}>The sequence before or after, in a file of several</Row>
            <Row how={<K>P</K>}>Paths: make, play and record</Row>
            <Row how={<K>Enter</K>}>Making a path: add this view. Otherwise: play</Row>
            <Row how={<K>O</K>}>Open a file</Row>
            <Row how={<K>M</K>}>Hide or show the menu</Row>
            <Row how={<K>H</K>}>Hide or show the controls</Row>
            <Row how={<><K>?</K><K>Esc</K></>}>Open and close this page</Row>

            <h2>Touch</h2>
            <Row how="A finger, along the molecule">Travel along the sequence</Row>
            <Row how="A finger, up or down, or a pinch">Zoom</Row>
            <Row how="Two fingers together, up or down">Turn about the level axis</Row>
            <Row how="On the circle: a finger on the rim">Spin it; a flick spins it on</Row>
            <Row how="On the circle: a finger off the rim">Move it about the window</Row>
            <p className="credits howto-note">Review controls, at the bottom left when the page opens and in ☰ More, lists what the controls do in the view you are in.</p>
          </>
        )}

        {page === 'about' && (
          <div className="howto-about">
        <h3>How it moves</h3>
        <ul>
          <li><b>Speed</b>: ▶▶ goes a pace faster toward 3′, from 0.5 to 500,000 base pairs a second. While it is moving toward 5′, ▶▶ slows it instead, pace by pace, down to a hold, and then on toward 3′. ◀◀ is the same the other way. The pace is written beside the buttons.</li>
          <li><b>No closer than the opening view</b>, and nothing stretches the molecule: it is never drawn out of shape there.</li>
          <li><b>The place you set out from stays in the middle</b> as you zoom out. First the molecule lies straight across the window, with its genes over it. Zooming out farther it curves into a circle, with that place at the top; farther still, it grows smaller.</li>
          <li><b>Zooming keeps the view</b>: in or out, you go on looking the same way. A quarter turn about the upright axis is end-on; there, at the atoms, base pairs appear or disappear one at a time as it moves.</li>
          <li><b>Upright</b> (☰ More › Look): the molecule from the top of the window to the bottom, its start at the top, with the writing still level.</li>
          <li><b>More sequences</b>: ☰ More › Sequence lists the ones that come with the app.</li>
        </ul>

        <h3>Paths (presentations)</h3>
        <ul>
          <li><b>▷ Paths</b> (P): name a path and choose ＋ Make a path from here; what is on screen becomes START (the place, the zooms, the turn, the pace and the look). Go anywhere and press <b>Enter</b> for each next point; give a point a caption if you like; End the path keeps it.</li>
          <li><b>▷ Play</b> (or Enter, when none is showing) flies a path from point to point by itself. Take the controls at any moment and it holds where it is; <b>Enter</b> flies back and plays on; ‹ › step a point; <b>Esc</b> ends it.</li>
          <li><b>⏺ Record</b> plays a path with the controls hidden and records it as a video (an MP4, 30 frames a second, at most 1920 × 1080) into your Downloads, with each point's caption written in it.</li>
          <li>A path is a small .genomology.json file for the sequence it was made on. This browser keeps yours; ⤓ downloads one, and one dropped on the window is opened. Nothing is sent anywhere.</li>
        </ul>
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
          <li><b>Round the circle</b>, genes are slim solid bars floating off the stretch that codes for them, on a faint beam: outside the wheel for genes read along the sequence, inside it for genes on the other strand. Seen from the wheel's edge they float beside it instead, so that they do not stand between you and the rim. Genes that overlap float at different heights, each with its name on the side nearest you. Turned, a bar hides what is behind it.</li>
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
        <h3>Credits</h3>
        <ul className="credits">
          <li>A companion to <a href="https://sp4cetime.org" target="_blank" rel="noreferrer">sp4cetime</a>, by Lamp Diagnostics.</li>
          <li>B-DNA coordinates: Arnott &amp; Hukins, <i>Biochem. Biophys. Res. Commun.</i> 47 (1972) 1504–1509, via Amber NAB and David O'Connor's mol_defs.</li>
          <li>PhiX174: NCBI RefSeq NC_001422.1 (genes) and Illumina's PhiX reference (sequence).</li>
          <li>Atom sizes: Bondi, <i>J. Phys. Chem.</i> 68 (1964) 441–451. Colours as in genome browsers.</li>
        </ul>
        <p className="version-line">Genomology {__APP_VERSION__} · beta</p>
          </div>
        )}
      </div>
    </div>
  );
}
