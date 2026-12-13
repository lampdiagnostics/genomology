// The window's controls, condensed as in sp4cetime:
//   top left      the title pill: name, position, and the lines chosen in ☰ More
//   top right     a row of round buttons: Home · ? · Open · ☰
//   bottom centre the dock: toward 5′, hold or move, toward 3′, and the pace
//   bottom right  the scale (a button: the next scale out) and the True shape pill
//   ☰ More        everything else: the sequence and its file, go to, width, height, turn, look,
//                 and what is listed under the title
// H hides them all; on a touch screen, a tap on empty space.

import { useState, type ReactNode } from 'react';
import { RISE } from '../core/helix';
import { WIDTH_PRESETS, presetPxPerAng, type LevelName } from '../core/lod';
import { ATOM_SIZE_MIN, type FrameInfo } from '../core/render';
import { baseAt, complement, countRange, geneSpan, genesAt, wrapIndex, type Composition, type Sequence } from '../core/sequence';
import type { Theme } from '../core/theme';
import { formatBp, formatInt, niceStep } from '../core/ticks';
import type { HelpAt, Hidden } from './App';
import type { OpenedFile } from './files';
import { HelpDialog } from './HelpDialog';
import { BackIcon, ForwardIcon, HelpIcon, HomeIcon, MoreIcon, OpenIcon, PauseIcon, PlayIcon } from './Icons';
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
  listed: ReadonlySet<InfoKey>;
  setListed: (s: ReadonlySet<InfoKey>) => void;
  hidden: Hidden;
  more: boolean;
  setMore: (m: boolean) => void;
  help: HelpAt | null;
  setHelp: (h: HelpAt | null) => void;
  opened: OpenedFile | null;
  contigIndex: number;
  pickContig: (index: number) => void;
  setCircular: (c: boolean) => void;
  closeFile: () => void;
  chooseFile: () => void;
  home: () => void;
}

const CONTIG_OPTIONS = 400;

export function Pane(p: Props) {
  const { view, seq, comp, info, theme, phone, opened } = p;
  const n = seq.bases.length;
  const centre = info?.centreIndex ?? 0;
  const pos = seq.circular ? wrapIndex(centre, n) : Math.min(Math.max(centre, 0), n - 1);
  const m = view.motion;
  const rollDeg = Math.round(((((view.roll * 180) / Math.PI) % 360) + 540) % 360 - 180);
  const yawDeg = Math.round(((((view.yaw * 180) / Math.PI) % 360) + 540) % 360 - 180);
  const atoms = (info?.level ?? 'Atoms') === 'Atoms';
  const trueNow = !info || Math.abs(info.stretch - 1) < 0.02;
  const many = !!opened && opened.contigs.length > 1;

  // The scale: a round length of sequence, as wide on screen as it is drawn.
  const scaleBp = niceStep(view.pxPerBp, 64);
  const scalePx = Math.min(180, scaleBp * view.pxPerBp);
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
        return <span title={seq.description || undefined}>{seq.title}</span>;
      case 'contig':
        return opened ? (
          <>{many ? `${formatInt(p.contigIndex + 1)} of ${formatInt(opened.contigs.length)} in ` : ''}{opened.fileName}</>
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
        if (seq.genes.length === 0) return <span className="muted">none marked in this file</span>;
        const genes = genesAt(seq, pos);
        return genes.length === 0 ? (
          <span className="muted">between genes</span>
        ) : (
          genes.map((g, k) => (
            <span key={g.name}>{k > 0 && ', '}<b>{g.name}</b>{!phone && <span className="muted"> {g.product}</span>}</span>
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
        const c = countRange(comp, 0, n);
        const gc = (c[1]! + c[2]!) / Math.max(1, n - c[4]!);
        return (
          <span className="muted">
            {formatBp(n)} · {seq.circular ? 'circular' : 'linear'} · GC {Math.round(gc * 1000) / 10}%
            {seq.genes.length > 0 && ` · ${seq.genes.length} genes`}
          </span>
        );
      }
      case 'pace':
        return m.playing ? <>{paceText(Math.abs(m.speed))} <span className="muted">toward {m.speed < 0 ? '5′' : '3′'}</span></> : <span className="muted">held</span>;
      case 'turn':
        return <>{rollDeg}°{yawDeg !== 0 && <span className="muted"> · swung {yawDeg}°</span>}</>;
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
              <b>{formatInt(pos + 1)}</b> <span className="muted">of {formatInt(n)}</span>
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
            <button className="wb" onClick={() => p.setHelp('top')} aria-label="How to" title="How to (?)"><HelpIcon /></button>
            <button className="wb" onClick={p.chooseFile} aria-label="Open a FASTA or FASTQ file" title="Open a file (O), or drop one on the window"><OpenIcon /></button>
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

          <div className="scale-corner">
            <button className="scale-btn" onClick={nextScale} aria-label="The scale: step to the next scale out" title="The next scale out">
              <span className="scale-bar" style={{ width: scalePx }} />
              <span className="scale-text">{formatBp(scaleBp)} · {formatLength(scaleBp * RISE)}</span>
            </button>
            <button className="pill" aria-pressed={trueNow} onClick={() => view.trueShape()} title="True shape (T)">
              {trueNow ? 'True shape' : info ? stretchText(info.stretch) : 'True shape'}
            </button>
          </div>

          {p.more && (
            <aside className="box panel" aria-label="More">
              <h2>Sequence</h2>
              <div className="panel-name">{seq.title}</div>
              <div className="row wrap">
                <button onClick={p.chooseFile}>Open a file…</button>
                {opened && <button onClick={p.closeFile}>Back to PhiX174</button>}
              </div>
              <p className="hint">Or drop a .fasta or .fastq file anywhere on the window. It is read here and sent nowhere.</p>
              {many && opened && (
                <div className="row">
                  <select aria-label="Sequence in this file" value={Math.min(p.contigIndex, CONTIG_OPTIONS)} onChange={(e) => p.pickContig(Number(e.target.value))}>
                    {opened.contigs.slice(0, CONTIG_OPTIONS).map((c, k) => (
                      <option key={k} value={k}>{k + 1} · {c.name} ({formatBp(c.bases.length)})</option>
                    ))}
                    {p.contigIndex >= CONTIG_OPTIONS && <option value={CONTIG_OPTIONS}>{p.contigIndex + 1} · {seq.name}</option>}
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
              <GoTo view={view} seq={seq} />
              {seq.genes.length > 0 && (
                <div className="row">
                  <select
                    aria-label="Go to a gene" value=""
                    onChange={(e) => {
                      const g = seq.genes.find((x) => x.name === e.target.value);
                      if (!g) return;
                      const s = geneSpan(g, n);
                      view.flyTo(s.start, Math.min(view.pxPerBp, (view.width * 0.8) / (s.end - s.start)));
                    }}
                  >
                    <option value="">Go to a gene…</option>
                    {seq.genes.map((g) => (
                      <option key={g.name} value={g.name}>{g.name} · {g.product} ({formatInt(geneSpan(g, n).end - geneSpan(g, n).start)} bp)</option>
                    ))}
                  </select>
                </div>
              )}

              <h2>Width</h2>
              <div className="row wrap">
                {WIDTH_PRESETS.map((z) => (
                  <button key={z.name} className={info?.level === z.name ? 'on' : ''} onClick={() => view.zoomTo(z.pxPerBp, presetPxPerAng(z.name, z.pxPerBp, view.height))}>{z.name}</button>
                ))}
                <button onClick={() => view.zoomTo(view.wholePx, presetPxPerAng('Whole', view.wholePx, view.height))}>Whole</button>
              </div>
              <h2>Height</h2>
              <div className="row">
                <button onClick={() => view.zoomHeight(1 / 1.25)} aria-label="Lower">−</button>
                <button onClick={() => view.zoomHeight(1.25)} aria-label="Taller">+</button>
                <button onClick={() => view.trueShape()} disabled={trueNow}>True shape</button>
              </div>
              <h2>Turn</h2>
              <div className="row">
                <button onClick={() => view.rollBy(Math.PI / 6, true)} aria-label="Turn up 30 degrees">⟲ 30°</button>
                <button onClick={() => view.rollBy(-Math.PI / 6, true)} aria-label="Turn down 30 degrees">⟳ 30°</button>
                <button onClick={() => view.resetRoll()} disabled={rollDeg === 0 && yawDeg === 0}>Level</button>
                <span className="muted readout">{rollDeg}°</span>
              </div>
              <div className="row">
                <button onClick={() => view.yawTo(-Math.PI / 2)} disabled={!atoms} title="Swing the 5′ end away: look along the molecule from its 3′ end">⤺ End-on</button>
                <button onClick={() => view.yawTo(0)} disabled={yawDeg === 0}>Side-on</button>
                <button onClick={() => view.yawTo(Math.PI / 2)} disabled={!atoms} title="Swing the 3′ end away: look along the molecule from its 5′ end">End-on ⤻</button>
                <span className="muted readout">{yawDeg}°</span>
              </div>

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
    </>
  );
}

function GoTo({ view, seq }: { view: ViewController; seq: Sequence }) {
  const [text, setText] = useState('');
  const n = seq.bases.length;
  const go = (): void => {
    const v = parseInt(text.replace(/[,\s_]/g, ''), 10);
    if (!Number.isFinite(v)) return;
    const target = seq.circular ? wrapIndex(v - 1, n) : Math.min(Math.max(v - 1, 0), n - 1);
    // Go the short way round a circle.
    const here = view.centreNow();
    let c = target;
    if (seq.circular) {
      const lap = Math.round((here - target) / n);
      c = target + lap * n;
    }
    view.flyTo(c);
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
      <input id="goto" inputMode="numeric" placeholder={`1 – ${formatInt(n)}`} value={text} onChange={(e) => setText(e.target.value)} size={10} />
      <button type="submit">Go</button>
    </form>
  );
}

function stretchText(s: number): string {
  if (Math.abs(s - 1) < 0.02) return 'true shape';
  const f = (v: number): string => (v < 10 ? v.toFixed(1) : formatInt(v));
  return s > 1 ? `stretched ×${f(s)} across` : `squashed ×${f(1 / s)} across`;
}
