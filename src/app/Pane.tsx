// The window's controls, condensed as in sp4cetime:
//   top left      the title pill: name, position, and the lines chosen in ☰ More
//   top right     a row of round buttons: Home · Open · ☰ (? How to is the first thing in ☰ More)
//   bottom centre the dock: toward 5′, hold or move, toward 3′, and the pace
//   bottom right  the scale (a button: the next scale out), with a line under it when the picture is stretched
//   ☰ More        everything else: the sequence and its file, go to, width, height, turn, look,
//                 and what is listed under the title
// H hides them all; on a touch screen, a tap on empty space.

import { REFERENCES } from './references';
import { HAND_CLOSE, KingdomTree } from './KingdomTree';
import { useEffect, useState, type ReactNode } from 'react';
import { RISE } from '../core/helix';
import { WIDTH_PRESETS, presetPxPerAng, type LevelName } from '../core/lod';
import { ATOM_SIZE_MIN, type FrameInfo } from '../core/render';
import { baseAt, complement, countRange, geneSpan, genesAt, partIndexAt, wrapIndex, type Composition, type Sequence } from '../core/sequence';
import type { Theme } from '../core/theme';
import { formatBp, formatInt, niceStep } from '../core/ticks';
import type { HelpAt, Hidden } from './App';
import type { OpenedFile } from './files';
import { HelpDialog } from './HelpDialog';
import { BackIcon, ForwardIcon, HandIcon, HelpIcon, HomeIcon, MoreIcon, OpenIcon, PauseIcon, PlayIcon } from './Icons';
import type { ViewController } from './view';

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

const PACES = [0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 5000, 50_000, 500_000];
const paceText = (v: number): string => `${v < 1 ? String(v) : formatInt(v)} bp/s`;

/** ◀◀ and ▶▶ (J and L): set it moving that way; pressed again while it is, the next pace up. */
export function stepPace(view: ViewController, direction: 1 | -1): void {
  const m = view.motion;
  if (m.playing && Math.sign(m.speed) === direction) {
    const next = PACES.find((p) => p > Math.abs(m.speed) * 1.001) ?? PACES[0]!;
    view.setSpeed(direction * next);
  } else view.go(direction);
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
  theme: Theme;
  setTheme: (id: string) => void;
  round: boolean;
  setRound: (r: boolean) => void;
  phone: boolean;
  atomSize: number;
  setAtomSize: (a: number) => void;
  shading: boolean;
  setShading: (s: boolean) => void;
  hints: boolean;
  setHints: (h: boolean) => void;
  geneSides: 'strand' | 'outside';
  setGeneSides: (g: 'strand' | 'outside') => void;
  listed: ReadonlySet<InfoKey>;
  setListed: (s: ReadonlySet<InfoKey>) => void;
  hidden: Hidden;
  more: boolean;
  setMore: (m: boolean) => void;
  help: HelpAt | null;
  setHelp: (h: HelpAt | null) => void;
  opened: OpenedFile | null;
  pickPart: (index: number) => void;
  setCircular: (c: boolean) => void;
  closeFile: () => void;
  openRef: (id: string) => void;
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
  const trueNow = !info || Math.abs(info.stretch - 1) < 0.02;
  // Laid end to end, positions are read out within the sequence the middle of the window is in.
  const parts = seq.parts;
  const partIndex = partIndexAt(seq, pos);
  const part = parts?.[partIndex];
  const local = part ? pos - part.start : pos;
  const localLength = part ? part.length : n;

  // The scale: a round length of sequence, as wide on screen as it is drawn.
  // "Review controls" is offered at the opening, and again whenever the list is put away, and
  // fades after a few seconds. (☰ More brings the list back at any time.)
  const [tree, setTree] = useState(false);
  const [offer, setOffer] = useState(true);
  useEffect(() => {
    if (p.hints) return;
    setOffer(true);
    const t = window.setTimeout(() => setOffer(false), 6000);
    return () => window.clearTimeout(t);
  }, [p.hints]);
  const scaleBp = niceStep(view.pxPerBp * view.mag, 64);
  // (Under the magnifier the same stretch is that many times longer on the screen.)
  const scalePx = Math.min(180, scaleBp * view.pxPerBp * view.mag);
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
        const circle = part ? part.circular : seq.circular;
        return (
          <span className="muted">
            {formatBp(localLength)} · {circle ? 'circular' : 'linear'} · GC {Math.round(gc * 1000) / 10}%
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
  const toggleListed = (key: InfoKey): void => {
    const s = new Set(p.listed);
    if (s.has(key)) s.delete(key);
    else s.add(key);
    p.setListed(s);
  };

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
            <button className={`wb${tree ? ' on' : ''}`} onClick={() => (tree ? window.dispatchEvent(new Event(HAND_CLOSE)) : setTree(true))} aria-label={tree ? 'Back into the genome' : 'Out to the hand: all the genomes on their tree'} aria-pressed={tree} title={tree ? 'Back into the genome' : 'Out to the hand: all the genomes'}><HandIcon /></button>
            <button className="wb" onClick={() => p.setMore(!p.more)} aria-label="More" aria-expanded={p.more} aria-pressed={p.more} title="More (M)"><MoreIcon /></button>
          </nav>

          <div className="dock" role="group" aria-label="Moving along the sequence">
            <button className={`wb${m.playing && m.speed < 0 ? ' on' : ''}`} onClick={() => stepPace(view, -1)} aria-label="Toward the 5′ end; again for the next pace" title="Toward 5′ (J)"><BackIcon /></button>
            <button className="wb" onClick={() => view.setPlaying(!m.playing)} aria-label={m.playing ? 'Hold still' : 'Move'} title="Space">
              {m.playing ? <PauseIcon /> : <PlayIcon />}
            </button>
            <button className={`wb${m.playing && m.speed > 0 ? ' on' : ''}`} onClick={() => stepPace(view, 1)} aria-label="Toward the 3′ end; again for the next pace" title="Toward 3′ (L)"><ForwardIcon /></button>
            <span className="pace" aria-live="off">{m.playing ? paceText(Math.abs(m.speed)) : 'held'}</span>
          </div>

          {!phone && (
            <button className={`box review${offer || p.hints ? '' : ' gone'}`} onClick={() => p.setHints(!p.hints)} tabIndex={offer || p.hints ? 0 : -1} aria-expanded={p.hints}>
              {p.hints ? 'Hide controls' : 'Review controls'}
            </button>
          )}
          {!phone && p.hints && (
            <dl className="hints" aria-label="What the controls do here">
              <div><dt>{wheel ? 'Scroll off the rim, pinch, W S' : 'Scroll or pinch'}</dt><dd>zoom in and out</dd></div>
              <div><dt>Shift + scroll</dt><dd>{wheel ? 'thickness of the wheel' : 'height'}</dd></div>
              <div><dt>Option + scroll or drag</dt><dd>{wheel ? 'turn the wheel in space: sideways, and up and down' : 'turn the view: sideways toward end-on, up and down about its axis'}</dd></div>
              <div><dt>Z, X</dt><dd>magnify the picture as it is, and back (nothing else changes)</dd></div>
              <div><dt>W S · A D · R F</dt><dd>fly: nearer and farther · left and right · up and down</dd></div>
              <div><dt>{wheel ? 'Swipe on the rim, arrows' : 'Drag or swipe'}</dt><dd>{wheel ? 'spin the wheel that way; your view stays put (or drag, or flick)' : 'travel along the sequence'}</dd></div>
            </dl>
          )}

          <div className="scale-corner">
            <button className="scale-btn" onClick={nextScale} aria-label="The scale: step to the next scale out" title="The next scale out">
              <span className="scale-bar" style={{ width: scalePx }} />
              <span className="scale-text">{formatBp(scaleBp * (seq.scale ?? 1))} · {formatLength(scaleBp * (seq.scale ?? 1) * RISE)}</span>
            </button>
            {!trueNow && info && <span className="stretch-note">{stretchText(info.stretch)}</span>}
            {view.mag > 1 && (
              <button className="stretch-note mag-note" onClick={() => view.magnifyReset()} title="Back to 1:1 (X, or Home)">
                magnified ×{view.mag < 10 ? view.mag.toFixed(1) : Math.round(view.mag)} · back to 1:1
              </button>
            )}
          </div>

          {p.more && (
            <aside className="box panel" aria-label="More">
              <button className="help-row" onClick={() => p.setHelp('top')}><HelpIcon /> How to <span className="muted">(?)</span></button>
              <h2>Sequence</h2>
              <div className="panel-name">{part ? `${part.name} · ${seq.title}` : seq.title}</div>
              <div className="row wrap">
                <button onClick={p.chooseFile}>Open a file…</button>
                {opened && <button onClick={p.closeFile}>Back to PhiX174</button>}
                {seq.reference?.part !== undefined && <button onClick={() => p.openRef(seq.reference!.id)}>All of {REFERENCES.find((r) => r.id === seq.reference!.id)?.name ?? 'it'}</button>}
                <button onClick={() => setTree(true)} title="The reference genomes as a tree of the five kingdoms; each a model of sizes, without its sequence">Reference genomes…</button>
              </div>
              <p className="hint">Or drop files anywhere on the window: FASTA or FASTQ for the sequence; GenBank (.gbk) or GFF for the sequence with its genes; a GFF alone adds genes to what is open. Read here, sent nowhere.</p>
              {parts && (
                <div className="row">
                  <select aria-label="Sequence in this file" value={Math.min(partIndex, PART_OPTIONS)} onChange={(e) => p.pickPart(Number(e.target.value))}>
                    {parts.slice(0, PART_OPTIONS).map((c, k) => (
                      <option key={k} value={k}>{k + 1} · {c.name} ({formatBp(c.length)})</option>
                    ))}
                    {partIndex >= PART_OPTIONS && part && <option value={PART_OPTIONS}>{partIndex + 1} · {part.name}</option>}
                  </select>
                </div>
              )}
              {opened && (
                <label className="check">
                  <input type="checkbox" checked={seq.circular} onChange={(e) => p.setCircular(e.target.checked)} /> A circle
                  <span className="muted"> (goes round and round)</span>
                </label>
              )}

              <h2>Go to</h2>
              <GoTo view={view} seq={seq} offset={part ? part.start : 0} length={localLength} />
              {seq.genes.length > 0 && seq.genes.length <= GENE_OPTIONS && (
                <div className="row">
                  <select
                    aria-label="Go to a gene" value=""
                    onChange={(e) => {
                      const g = seq.genes[Number(e.target.value)];
                      if (e.target.value !== '' && g) flyToGene(view, seq, g);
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

              <h2>Width</h2>
              <div className="row wrap">
                {WIDTH_PRESETS.map((z) => (
                  <button key={z.name} className={info?.level === z.name ? 'on' : ''} onClick={() => view.zoomTo(z.pxPerBp, presetPxPerAng(z.name, z.pxPerBp, view.height))}>{z.name}</button>
                ))}
                <button onClick={() => view.zoomTo(view.wholePx, presetPxPerAng('Whole', view.wholePx, view.height))} title="The whole sequence, as a wheel">Whole</button>
              </div>
              <h2>{wheel ? 'Thickness of the wheel' : 'Height'}</h2>
              <div className="row">
                <button onClick={() => view.zoomHeight(1 / 1.25)} aria-label={wheel ? 'Thinner' : 'Lower'}>−</button>
                <button onClick={() => view.zoomHeight(1.25)} aria-label={wheel ? 'Thicker' : 'Taller'}>+</button>
                {!wheel && <button onClick={() => view.trueShape()} disabled={trueNow}>True shape</button>}
                <span className="muted">Shift + scroll</span>
              </div>
              <h2>{wheel ? 'Turn the wheel in space' : 'Turn the view'}</h2>
              <div className="row wrap">
                <button onClick={() => view.yawBy(-Math.PI / 12, true)} aria-label="Turn to the left about the upright axis">◀</button>
                <button onClick={() => view.yawBy(Math.PI / 12, true)} aria-label="Turn to the right about the upright axis">▶</button>
                <button onClick={() => view.rollBy(Math.PI / 12, true)} aria-label="Turn back about the level axis">▲</button>
                <button onClick={() => view.rollBy(-Math.PI / 12, true)} aria-label="Turn forward about the level axis">▼</button>
                <button onClick={() => view.resetRoll()} disabled={!view.turned}>{wheel ? 'Face-on' : 'Level'}</button>
              </div>
              <div className="row wrap">
                <button onClick={() => view.yawTo(-Math.PI / 2)} title="A quarter turn about the upright axis: seen from the 3′ end, or the wheel from its edge">⤺ End-on</button>
                <button onClick={() => view.yawTo(Math.PI / 2)} title="A quarter turn the other way: seen from the 5′ end, or the wheel from its other edge">End-on ⤻</button>
                <span className="muted readout">{yawDeg}° round · {rollDeg}° over</span>
              </div>
              <div className="row"><span className="muted">Option + scroll or drag turns the view. (W A S D R F fly without turning: nearer, farther, left, right, up, down.) Zooming keeps the view.</span></div>
              {wheel && (
                <>
                  <h2>Spin the wheel</h2>
                  <div className="row"><span className="muted">With the pointer on the rim, swipe with two fingers the way you want it to go; or press an arrow key; or drag it, flick it, or ◀◀ ▶▶ below. Your view stays as it is. To zoom: scroll with the pointer off the rim (in the middle of the wheel, say), pinch, or hold W or S.</span></div>
                </>
              )}

              <h2>Look</h2>
              <div className="row wrap">
                <select aria-label="Theme" value={theme.id} onChange={(e) => p.setTheme(e.target.value)}>
                  {p.themes.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
                {!phone && <button onClick={() => p.setRound(!p.round)}>{p.round ? '▭ Full window' : '◯ Round window'}</button>}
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

              {seq.genes.length > 0 && (
                <label className="row slider" title="Where the genes float off the wheel">
                  <span className="muted">Genes</span>
                  <select aria-label="Where the genes float" value={p.geneSides} onChange={(e) => p.setGeneSides(e.target.value === 'outside' ? 'outside' : 'strand')}>
                    <option value="strand">Forward off the top rim, reverse off the bottom</option>
                    <option value="outside">All off the top rim</option>
                  </select>
                </label>
              )}

              <label className="check" title="A few lines at the bottom left saying what the controls do in the present view">
                <input type="checkbox" checked={p.hints} onChange={(e) => p.setHints(e.target.checked)} /> Review controls
              </label>

              <h2>Listed under the title</h2>
              <div className="checks">
                {INFO_ITEMS.map((it) => (
                  <label key={it.key} className="check" title={it.hint}>
                    <input type="checkbox" checked={p.listed.has(it.key)} onChange={() => toggleListed(it.key)} /> {it.label}
                  </label>
                ))}
              </div>
            </aside>
          )}
        </>
      )}

      {p.help && <HelpDialog onClose={() => p.setHelp(null)} theme={theme} at={p.help} />}
      {tree && <KingdomTree current={seq.reference?.id ?? (opened ? null : 'phages')} onPick={p.openRef} onClose={() => setTree(false)} />}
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
