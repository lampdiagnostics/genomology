// The window's controls, condensed as in sp4cetime:
//   top left      the title pill: name, position, and the lines chosen in ☰ More
//   top right     a row of round buttons: Home · Open · ☰ (? How to is the first thing in ☰ More)
//   bottom left   the dock (bottom centre on a phone): toward 5′, hold or move, toward 3′, and the pace
//   bottom right  the scale (a button: the next scale out), with a line under it while the picture is magnified (whether it is stretched is said under the title, when Showing is listed)
//   ☰ More        everything else: the sequence and its file, go to, look,
//                 and what is listed under the title
// H hides them all; on a touch screen, a tap on empty space.

import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import { RISE } from '../core/helix';
import { WIDTH_PRESETS, presetPxPerAng, type LevelName } from '../core/lod';
import { stepPace as nextPace } from '../core/motion';
import { ATOM_SIZE_MIN, type FrameInfo } from '../core/render';
import { baseAt, complement, countRange, geneSpan, genesAt, partIndexAt, wrapIndex, type Composition, type Sequence } from '../core/sequence';
import type { Theme } from '../core/theme';
import { formatBp, formatInt, niceStep } from '../core/ticks';
import type { HelpAt, Hidden } from './App';
import type { OpenedFile } from './files';
import { BackIcon, ForwardIcon, HelpIcon, HomeIcon, MoreIcon, OpenIcon, PathsIcon, PauseIcon, PlayIcon } from './Icons';
import type { ViewController } from './view';

/** ? How to is fetched when it is first opened. */
const HelpDialog = lazy(() => import('./HelpDialog'));

/** The lines that can be listed under the title, in the order they are shown. */
export type InfoKey = 'sequence' | 'contig' | 'basePair' | 'gene' | 'showing' | 'whole' | 'pace' | 'turn';
export const INFO_ITEMS: readonly { key: InfoKey; label: string; hint: string }[] = [
  { key: 'sequence', label: 'Sequence', hint: 'its name' },
  { key: 'contig', label: 'File', hint: 'which sequence of the file this is' },
  { key: 'basePair', label: 'Base pair', hint: 'the pair in the middle' },
  { key: 'gene', label: 'Gene', hint: 'the gene in the middle' },
  { key: 'showing', label: 'Showing', hint: 'the level of detail and the shape' },
  { key: 'whole', label: 'Whole', hint: 'length, GC and genes' },
  { key: 'pace', label: 'Pace', hint: 'how fast it is moving' },
  { key: 'turn', label: 'Turn', hint: 'the angle about its axis' },
];
export const DEFAULT_LISTED: ReadonlySet<InfoKey> = new Set<InfoKey>(['sequence']);

const paceText = (v: number): string => `${v < 1 ? String(v) : formatInt(v)} bp/s`;

/** ◀◀ and ▶▶ (J and L; ← and → on the wheel): one step along the paces (core stepPace). ▶▶ slows
 * a move toward 5′, pace by pace, to a hold, and then goes faster and faster toward 3′; ◀◀ the other way. */
export function stepPace(view: ViewController, direction: 1 | -1): void {
  const m = view.motion;
  const next = nextPace(m.speed, m.playing, direction);
  if (!next.playing) view.setPlaying(false);
  else if (m.playing) view.setSpeed(next.speed);
  else {
    // From a hold: set the pace, then set it moving (a line at its end starts again from the other).
    view.setSpeed(next.speed);
    view.go(direction);
  }
}

/** How long that much DNA really is (3.38 Å a base pair). */
export function formatLength(angstrom: number): string {
  const f = (v: number): string => (v >= 100 ? v.toFixed(0) : v >= 10 ? v.toFixed(1) : v.toFixed(2)).replace(/\.?0+$/, '');
  if (angstrom < 100) return `${f(angstrom)} Å`;
  if (angstrom < 1e4) return `${f(angstrom / 10)} nm`;
  if (angstrom < 1e7) return `${f(angstrom / 1e4)} µm`;
  return `${f(angstrom / 1e7)} mm`;
}

interface Props {
  view: ViewController;
  seq: Sequence;
  comp: Composition;
  info: FrameInfo | null;
  themes: readonly Theme[];
  /** The sequences that come with the app (PhiX174, and the library's, fetched when chosen), and which is shown when no file is open. */
  models: readonly { readonly name: string; readonly title: string; readonly bases: number }[];
  model: number;
  pickModel: (k: number) => void;
  theme: Theme;
  setTheme: (id: string) => void;
  round: boolean;
  setRound: (r: boolean) => void;
  phone: boolean;
  atomSize: number;
  setAtomSize: (a: number) => void;
  shading: boolean;
  setShading: (s: boolean) => void;
  upright: boolean;
  setUpright: (u: boolean) => void;
  hints: boolean;
  setHints: (h: boolean) => void;
  listed: ReadonlySet<InfoKey>;
  setListed: (s: ReadonlySet<InfoKey>) => void;
  hidden: Hidden;
  /** The quiet opening is still on: nothing is on screen yet. */
  quiet: boolean;
  more: boolean;
  pathsOpen: boolean;
  setPathsOpen: (open: boolean) => void;
  setMore: (m: boolean) => void;
  help: HelpAt | null;
  setHelp: (h: HelpAt | null) => void;
  /** Whether a view has been set as Home, and setting the present one (or going back to the opening view). */
  homeSet: boolean;
  setHomeHere: (on: boolean) => void;
  opened: OpenedFile | null;
  pickPart: (index: number) => void;
  closeFile: () => void;
  chooseFile: () => void;
  home: () => void;
}

const PART_OPTIONS = 400;
/** More genes than this and the list becomes a box to type a name in. */
const GENE_OPTIONS = 400;

export function Pane(p: Props) {
  const { view, seq, comp, info, theme, phone, opened } = p;
  const n = seq.bases.length;
  const centre = info?.centreIndex ?? 0;
  const pos = seq.circular ? wrapIndex(centre, n) : Math.min(Math.max(centre, 0), n - 1);
  const m = view.motion;
  const rollDeg = Math.round(((((view.roll * 180) / Math.PI) % 360) + 540) % 360 - 180);
  const yawDeg = Math.round(((((view.yaw * 180) / Math.PI) % 360) + 540) % 360 - 180);
  // The whole sequence standing as a wheel: the controls then mean other things, and say so.
  const wheel = (info?.wheel?.standing ?? 0) > 0.5;
  // Laid end to end, positions are read out within the sequence the middle of the window is in.
  const parts = seq.parts;
  const partIndex = partIndexAt(seq, pos);
  const part = parts?.[partIndex];
  const local = part ? pos - part.start : pos;
  const localLength = part ? part.length : n;

  // The scale: a round length of sequence, as wide on screen as it is drawn.
  // "Review controls" is offered at the opening, and again whenever the list is put away, and
  // fades after a few seconds. (☰ More brings the list back at any time.)
  const [offer, setOffer] = useState(true);
  // (Its few seconds are counted from when the controls come on screen, after the quiet opening.)
  useEffect(() => {
    if (p.hints || p.quiet) return;
    setOffer(true);
    const t = window.setTimeout(() => setOffer(false), 6000);
    return () => window.clearTimeout(t);
  }, [p.hints, p.quiet]);
  const scaleBp = niceStep((view.pxPerBp * view.mag * view.fit) / view.away, 64);
  // (Under the magnifier the same stretch is that many times longer on the screen.)
  const scalePx = Math.min(180, (scaleBp * view.pxPerBp * view.mag * view.fit) / view.away);
  const nextScale = (): void => {
    const whole = view.wholePx;
    const stops = WIDTH_PRESETS.filter((z) => z.pxPerBp > whole * 1.25).map((z) => ({ name: z.name as LevelName | 'Whole', px: z.pxPerBp }));
    stops.push({ name: 'Whole', px: whole });
    const next = stops.find((s) => s.px < view.pxPerBp * 0.97) ?? stops[0]!;
    view.zoomTo(next.px, presetPxPerAng(next.name, next.px, view.height));
  };

  const line = (key: InfoKey): ReactNode => {
    switch (key) {
      case 'sequence':
        return <span title={(part ? part.description : seq.description) || undefined}>{part ? part.name : seq.title}</span>;
      case 'contig':
        return opened ? (
          <>{parts ? `${formatInt(partIndex + 1)} of ${formatInt(parts.length)} in ` : ''}{opened.fileName}</>
        ) : (
          <span className="muted">the built-in example</span>
        );
      case 'basePair': {
        const b = baseAt(seq, pos);
        if (!b) return null;
        return (
          <>
            <span className={`nt nt-${b}`}>{b}</span>·<span className={`nt nt-${complement(b)}`}>{complement(b)}</span>
            <span className="muted"> {b === 'N' ? 'unknown' : b === 'G' || b === 'C' ? '3 hydrogen bonds' : '2 hydrogen bonds'}</span>
          </>
        );
      }
      case 'gene': {
        if (seq.genes.length === 0) return <span className="muted">none marked (drop a .gff or .gbk)</span>;
        const genes = genesAt(seq, pos);
        return genes.length === 0 ? (
          <span className="muted">between genes</span>
        ) : (
          genes.slice(0, 3).map((g, k) => (
            <span key={k}>{k > 0 && ', '}<b>{g.name}</b>{!phone && <span className="muted"> {g.product}</span>}</span>
          ))
        );
      }
      case 'showing':
        return (
          <>
            {info?.level ?? 'Atoms'}
            {info?.level === 'Sequence' && info.blockBp > 1 && <span className="muted"> · blocks of {formatInt(info.blockBp)} bp</span>}
            <span className="muted"> · {info ? stretchText(info.stretch) : 'true shape'}</span>
          </>
        );
      case 'whole': {
        const a = part ? part.start : 0;
        const c = countRange(comp, a, a + localLength);
        const gc = (c[1]! + c[2]!) / Math.max(1, localLength - c[4]!);
        const circle = part ? part.circular : !seq.linear;
        return (
          <span className="muted">
            {formatBp(localLength)} · {circle ? 'circular' : 'linear, shown as a circle'} · GC {Math.round(gc * 1000) / 10}%
            {seq.genes.length > 0 && ` · ${formatInt(seq.genes.length)} genes${parts ? ' in the file' : ''}`}
          </span>
        );
      }
      case 'pace':
        return m.playing ? <>{paceText(Math.abs(m.speed))} <span className="muted">toward {m.speed < 0 ? '5′' : '3′'}</span></> : <span className="muted">held</span>;
      case 'turn':
        return <>{yawDeg}° round · {rollDeg}° over</>;
    }
  };
  const lines = INFO_ITEMS.filter((it) => p.listed.has(it.key)).map((it) => ({ ...it, node: line(it.key) })).filter((l) => l.node !== null);
  // ☰ More: a short stack of rows; Sequences, Go to… and Look each open a list under them, one at a time (the owner, 31 Dec 2026).
  const [menu, setMenu] = useState<'seq' | 'goto' | 'look' | null>(null);
  useEffect(() => { if (!p.more) setMenu(null); }, [p.more]);

  return (
    <>
      {p.hidden === 0 && (
        <>
          <section className="box title-pill" aria-label="Where you are">
            <h1>
              <span className="name">Genomology</span>
              <button className="beta" onClick={() => p.setHelp('beta')} title="About this beta" aria-label="Beta: about this beta">Beta</button>
            </h1>
            <div className="readout">
              <b>{formatInt(local + 1)}</b> <span className="muted">of {formatInt(localLength)}</span>
            </div>
            {lines.length > 0 && (
              <dl>
                {lines.map((l) => (
                  <div key={l.key} className="info-line">
                    {lines.length > 1 && <dt>{l.label}</dt>}
                    <dd>{l.node}</dd>
                  </div>
                ))}
              </dl>
            )}
          </section>

          <nav className="watch-row" aria-label="Views and controls">
            <button className="wb" onClick={p.home} aria-label="Home: back to the opening screen" title="Home (0)"><HomeIcon /></button>
            <button className="wb" onClick={p.chooseFile} aria-label="Open a FASTA or FASTQ file" title="Open a file (O), or drop one on the window"><OpenIcon /></button>
            <button className="wb" onClick={() => p.setPathsOpen(!p.pathsOpen)} aria-label="Paths: make, play and record" aria-expanded={p.pathsOpen} aria-pressed={p.pathsOpen} title="Paths (P)"><PathsIcon /></button>
            <button className="wb" onClick={() => p.setMore(!p.more)} aria-label="More" aria-expanded={p.more} aria-pressed={p.more} title="More (M)"><MoreIcon /></button>
          </nav>

          <div className="dock" role="group" aria-label="Moving along the sequence">
            <button className={`wb${m.playing && m.speed < 0 ? ' on' : ''}`} onClick={() => stepPace(view, -1)} aria-label="Toward the 5′ end: slower toward 3′, down to a hold, then faster toward 5′" title="Toward 5′ (J)"><BackIcon /></button>
            <button className="wb" onClick={() => view.setPlaying(!m.playing)} aria-label={m.playing ? 'Hold still' : 'Move'} title="Space">
              {m.playing ? <PauseIcon /> : <PlayIcon />}
            </button>
            <button className={`wb${m.playing && m.speed > 0 ? ' on' : ''}`} onClick={() => stepPace(view, 1)} aria-label="Toward the 3′ end: slower toward 5′, down to a hold, then faster toward 3′" title="Toward 3′ (L)"><ForwardIcon /></button>
            <span className="pace" aria-live="off">{m.playing ? paceText(Math.abs(m.speed)) : 'held'}</span>
          </div>

          {!phone && (
            <button className={`box review${offer || p.hints ? '' : ' gone'}`} onClick={() => p.setHints(!p.hints)} tabIndex={offer || p.hints ? 0 : -1} aria-expanded={p.hints}>
              {p.hints ? 'Hide controls' : 'Review controls'}
            </button>
          )}
          {!phone && p.hints && (
            <dl className="hints" aria-label="What the controls do here">
              <div><dt>Scroll</dt><dd>{wheel ? 'spin the wheel: up and right are forward' : 'travel along the sequence: up and right are forward'}</dd></div>
              <div><dt>↑ → and ↓ ←, held</dt><dd>the same by the keys: forward and back</dd></div>
              <div><dt>J, L</dt><dd>the pace: a step toward 5′ or 3′, through a hold</dd></div>
              <div><dt>Shift + scroll, Shift + ↑ ↓</dt><dd>zoom out and in (pinch, + −)</dd></div>
              <div><dt>Click and drag, W A S D</dt><dd>{wheel ? 'move the wheel about the window' : 'move the molecule about the window'}</dd></div>
              <div><dt>Z, X</dt><dd>nearer and farther: the picture as it is</dd></div>
              <div><dt>F, held</dt><dd>three times as fast</dd></div>
              <div><dt>Option + scroll, drag or arrows</dt><dd>{wheel ? 'turn the wheel in space: sideways, and up and down' : 'turn the view: sideways toward end-on, up and down about its axis'}</dd></div>
              <div><dt>Home</dt><dd>everything back</dd></div>
            </dl>
          )}

          <div className="scale-corner">
            <button className="scale-btn" onClick={nextScale} aria-label="The scale: step to the next scale out" title="The next scale out">
              <span className="scale-bar" style={{ width: scalePx }} />
              <span className="scale-text">{formatBp(scaleBp)} · {formatLength(scaleBp * RISE)}</span>
            </button>
            {view.mag > 1 && (
              <button className="stretch-note mag-note" onClick={() => view.magnifyReset()} title="Back to 1:1 (X, or Home)">
                magnified ×{view.mag < 10 ? view.mag.toFixed(1) : Math.round(view.mag)} · back to 1:1
              </button>
            )}
          </div>

          {p.more && (
            <aside className="box panel menu" aria-label="More">
              <button className="menu-row" onClick={() => p.setHelp('top')}><HelpIcon /> How to <span className="menu-key">?</span></button>

              <button className="menu-row" aria-expanded={menu === 'seq'} onClick={() => setMenu(menu === 'seq' ? null : 'seq')}>Sequences <span className="chev" aria-hidden="true">▾</span></button>
              {menu === 'seq' && (
                <div className="menu-body">
                  {opened && <div className="menu-item" aria-current="true"><span>{part ? `${part.name} · ${seq.title}` : seq.title}</span><span className="muted">your file</span></div>}
                  {p.models.map((s, k) => (
                    <button key={k} className="menu-item" aria-current={!opened && p.model === k ? 'true' : undefined} onClick={() => { p.pickModel(k); p.setMore(false); }}>
                      <span>{s.title}</span><span className="muted">{formatBp(s.bases)}</span>
                    </button>
                  ))}
                  {parts && (
                    <div className="row">
                      <select aria-label="Sequence in this file" value={Math.min(partIndex, PART_OPTIONS)} onChange={(e) => { p.pickPart(Number(e.target.value)); p.setMore(false); }}>
                        {parts.slice(0, PART_OPTIONS).map((c, k) => (
                          <option key={k} value={k}>{k + 1} · {c.name} ({formatBp(c.length)})</option>
                        ))}
                        {partIndex >= PART_OPTIONS && part && <option value={PART_OPTIONS}>{partIndex + 1} · {part.name}</option>}
                      </select>
                    </div>
                  )}
                </div>
              )}

              <button className="menu-row" aria-expanded={menu === 'goto'} onClick={() => setMenu(menu === 'goto' ? null : 'goto')}>Go to… <span className="chev" aria-hidden="true">▾</span></button>
              {menu === 'goto' && (
                <div className="menu-body">
                  <GoTo view={view} seq={seq} offset={part ? part.start : 0} length={localLength} />
                  {seq.genes.length > 0 && seq.genes.length <= GENE_OPTIONS && (
                    <div className="row">
                      <select
                        aria-label="Go to a gene" value=""
                        onChange={(e) => {
                          const g = seq.genes[Number(e.target.value)];
                          if (e.target.value !== '' && g) { flyToGene(view, seq, g); p.setMore(false); }
                        }}
                      >
                        <option value="">Go to a gene…</option>
                        {seq.genes.map((g, k) => (
                          <option key={k} value={k}>{g.name}{g.product && ` · ${g.product}`} ({formatInt(geneSpan(g, n).end - geneSpan(g, n).start)} bp)</option>
                        ))}
                      </select>
                    </div>
                  )}
                  {seq.genes.length > GENE_OPTIONS && <GoToGene view={view} seq={seq} />}
                  <label className="check" title="The Home button comes back to the view you have now, at once. Untick for the opening view. To change it, untick and tick again where you want it.">
                    <input type="checkbox" checked={p.homeSet} onChange={(e) => p.setHomeHere(e.target.checked)} /> Set as Home
                  </label>
                </div>
              )}

              <button className="menu-row" aria-expanded={menu === 'look'} onClick={() => setMenu(menu === 'look' ? null : 'look')}>Look <span className="chev" aria-hidden="true">▾</span></button>
              {menu === 'look' && (
                <div className="menu-body">
                  <div className="look-line">
                    <span className="muted">Mode</span>
                    <div className="seg2" role="group" aria-label="Mode">
                      {p.themes.map((t) => <button key={t.id} className={theme.id === t.id ? 'on' : ''} aria-pressed={theme.id === t.id} onClick={() => p.setTheme(t.id)}>{t.name}</button>)}
                    </div>
                  </div>
                  {!phone && (
                    <div className="look-line">
                      <span className="muted">Window</span>
                      <div className="seg2" role="group" aria-label="Window">
                        <button className={p.round ? 'on' : ''} aria-pressed={p.round} onClick={() => p.setRound(true)}>Round</button>
                        <button className={!p.round ? 'on' : ''} aria-pressed={!p.round} onClick={() => p.setRound(false)}>Full</button>
                      </div>
                    </div>
                  )}
                  <div className="look-line">
                    <span className="muted">View</span>
                    <div className="seg2" role="group" aria-label="View" title="Horizontal: the molecule across the window. Vertical: from the top of the window to the bottom, its start at the top; the writing stays level">
                      <button className={!p.upright ? 'on' : ''} aria-pressed={!p.upright} onClick={() => p.setUpright(false)}>Horizontal</button>
                      <button className={p.upright ? 'on' : ''} aria-pressed={p.upright} onClick={() => p.setUpright(true)}>Vertical</button>
                    </div>
                  </div>
                  <label className="row slider">
                    <span className="muted">Atom size</span>
                    <input
                      type="range" min={ATOM_SIZE_MIN} max={1} step={0.05} value={p.atomSize}
                      onChange={(e) => p.setAtomSize(Number(e.target.value))}
                      aria-valuetext={`${Math.round(p.atomSize * 100)}% of full size`}
                    />
                    <span className="muted readout">{p.atomSize >= 0.999 ? 'full' : `${Math.round(p.atomSize * 100)}%`}</span>
                  </label>
                  <label className="check" title="Shade the space each nucleotide fills, so the molecule's outline and the line between base pairs show">
                    <input type="checkbox" checked={p.shading} onChange={(e) => p.setShading(e.target.checked)} /> Shading round the atoms
                  </label>
                  <label className="check" title="A few lines at the bottom left saying what the controls do in the present view">
                    <input type="checkbox" checked={p.hints} onChange={(e) => p.setHints(e.target.checked)} /> Review controls
                  </label>
                </div>
              )}

              <button className="menu-row" onClick={() => p.setPathsOpen(true)}><PathsIcon /> Paths <span className="menu-key">P</span></button>
            </aside>
          )}
        </>
      )}

      {p.help && <Suspense fallback={null}><HelpDialog onClose={() => p.setHelp(null)} theme={theme} at={p.help} /></Suspense>}
    </>
  );
}

function flyToGene(view: ViewController, seq: Sequence, g: Sequence['genes'][number]): void {
  const s = geneSpan(g, seq.bases.length);
  view.flyToIndex((s.start + s.end - 1) / 2, Math.min(view.pxPerBp, (view.visibleWidth * 0.8) / (s.end - s.start)));
}

/** For a genome's thousands of genes: type a name (or the start of one, or of its product). */
function GoToGene({ view, seq }: { view: ViewController; seq: Sequence }) {
  const [text, setText] = useState('');
  const [missed, setMissed] = useState(false);
  const go = (): void => {
    const t = text.trim().toLowerCase();
    if (!t) return;
    const g =
      seq.genes.find((x) => x.name.toLowerCase() === t) ??
      seq.genes.find((x) => x.name.toLowerCase().startsWith(t)) ??
      seq.genes.find((x) => x.product.toLowerCase().includes(t));
    setMissed(!g);
    if (g) flyToGene(view, seq, g);
  };
  return (
    <form
      className="row"
      onSubmit={(e) => {
        e.preventDefault();
        go();
      }}
    >
      <label className="muted" htmlFor="gotogene">Gene</label>
      <input id="gotogene" placeholder="name or product" value={text} onChange={(e) => { setText(e.target.value); setMissed(false); }} size={12} aria-invalid={missed} />
      <button type="submit">Go</button>
      {missed && <span className="muted" role="status">not found</span>}
    </form>
  );
}

/** Go to a position, counted within the sequence the window is in (offset: where that one starts). */
function GoTo({ view, seq, offset, length }: { view: ViewController; seq: Sequence; offset: number; length: number }) {
  const [text, setText] = useState('');
  const n = seq.bases.length;
  const go = (): void => {
    const v = parseInt(text.replace(/[,\s_]/g, ''), 10);
    if (!Number.isFinite(v)) return;
    // Within the sequence the window is in; on a single circle, any number wraps round.
    const within = seq.circular && length === n ? wrapIndex(v - 1, n) : Math.min(Math.max(v - 1, 0), length - 1);
    view.flyToIndex(offset + within);
  };
  return (
    <form
      className="row"
      onSubmit={(e) => {
        e.preventDefault();
        go();
      }}
    >
      <label className="muted" htmlFor="goto">Position</label>
      <input id="goto" inputMode="numeric" placeholder={`1 – ${formatInt(length)}`} value={text} onChange={(e) => setText(e.target.value)} size={10} />
      <button type="submit">Go</button>
    </form>
  );
}

function stretchText(s: number): string {
  if (Math.abs(s - 1) < 0.02) return 'true shape';
  const f = (v: number): string => (v < 10 ? v.toFixed(1) : formatInt(v));
  return s > 1 ? `stretched ×${f(s)} across` : `squashed ×${f(1 / s)} across`;
}
