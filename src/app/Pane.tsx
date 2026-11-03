// The window's boxes, in the same corners as sp4cetime:
//   top left      title, sequence, position, the base pair and gene in the middle
//   top right     ⏮ Start, theme, Round / Full
//   bottom left   MOVE (go to a position or a gene) and TURN (roll about the axis)
//   bottom right  SPEED, WIDTH, HEIGHT, the scale, ? How to
//   bottom centre the eye (H)
// On phones the bottom boxes live behind ☰ More.

import { useState } from 'react';
import { RISE, BP_PER_TURN } from '../core/helix';
import { WIDTH_PRESETS, presetPxPerAng } from '../core/lod';
import type { FrameInfo } from '../core/render';
import { baseAt, complement, geneSpan, genesAt, wrapIndex, type Sequence } from '../core/sequence';
import type { Theme } from '../core/theme';
import { formatBp, formatInt } from '../core/ticks';
import type { Hidden } from './App';
import { HelpDialog } from './HelpDialog';
import type { ViewController } from './view';

interface Props {
  view: ViewController;
  seq: Sequence;
  info: FrameInfo | null;
  themes: readonly Theme[];
  theme: Theme;
  setTheme: (id: string) => void;
  round: boolean;
  setRound: (r: boolean) => void;
  phone: boolean;
  hidden: Hidden;
  cycleHidden: () => void;
  more: boolean;
  setMore: (m: boolean) => void;
  help: boolean;
  setHelp: (h: boolean) => void;
}

const SPEEDS = [0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 5000];

export function Pane(p: Props) {
  const { view, seq, info, theme, phone, hidden } = p;
  const n = seq.bases.length;
  const centre = info?.centreIndex ?? 0;
  const pos = seq.circular ? wrapIndex(centre, n) : Math.min(Math.max(centre, 0), n - 1);
  const b = baseAt(seq, pos);
  const genes = genesAt(seq, pos);
  const gc = (seq.bases.match(/[GC]/g)?.length ?? 0) / n;
  const m = view.motion;
  const rollDeg = Math.round(((((view.roll * 180) / Math.PI) % 360) + 540) % 360 - 180);
  const showBottom = !phone || p.more;
  const boxes = hidden === 0;

  return (
    <>
      {boxes && (
        <>
          <section className="box top-left" aria-label="Where you are">
            <h1>
              Genomology <span className="sub">· DNA viewer</span> <span className="beta">Beta</span>
            </h1>
            <div className="seq-title">{seq.title}</div>
            <dl>
              <dt>Position</dt>
              <dd>
                <b>{formatInt(pos + 1)}</b> of {formatInt(n)} · {seq.circular ? 'circular' : 'linear'}
              </dd>
              {b && (
                <>
                  <dt>Base pair</dt>
                  <dd>
                    <span className={`nt nt-${b}`}>{b}</span>·<span className={`nt nt-${complement(b)}`}>{complement(b)}</span>
                    <span className="muted"> {b === 'G' || b === 'C' ? '3 hydrogen bonds' : b === 'N' ? 'unknown' : '2 hydrogen bonds'}</span>
                  </dd>
                </>
              )}
              <dt>Gene</dt>
              <dd>
                {genes.length === 0 ? (
                  <span className="muted">between genes</span>
                ) : (
                  genes.map((g, k) => (
                    <span key={g.name}>
                      {k > 0 && ', '}
                      <b>{g.name}</b>
                      {!phone && <span className="muted"> {g.product}</span>}
                    </span>
                  ))
                )}
              </dd>
              {!phone && (
                <>
                  <dt>Showing</dt>
                  <dd>
                    {info?.level ?? 'Atoms'}
                    {info?.level === 'Sequence' && info.blockBp > 1 && <span className="muted"> · blocks of {formatInt(info.blockBp)} bp</span>}
                    <span className="muted"> · {info ? stretchText(info.stretch) : 'true shape'}</span>
                  </dd>
                  <dt>Whole</dt>
                  <dd className="muted">
                    {formatBp(n)} · GC {Math.round(gc * 1000) / 10}% · {seq.genes.length} genes
                  </dd>
                </>
              )}
            </dl>
          </section>

          <section className="box top-right" aria-label="View">
            <div className="row">
              <button onClick={() => view.flyTo(0)} title="Fly to position 1 (Home)">⏮ Start</button>
              {!phone && (
                <select aria-label="Theme" value={theme.id} onChange={(e) => p.setTheme(e.target.value)}>
                  {p.themes.map((t) => (
                    <option key={t.id} value={t.id}>{t.name}</option>
                  ))}
                </select>
              )}
              {!phone && (
                <button onClick={() => p.setRound(!p.round)} aria-pressed={!p.round}>
                  {p.round ? '▭ Full' : '◯ Round'}
                </button>
              )}
            </div>
          </section>

          {showBottom && (
            <div className={phone ? 'sheet-stack' : 'contents'}>
            <section className={`box bottom-left${phone ? ' sheet' : ''}`} aria-label="Move and turn">
              <h2>Move</h2>
              <GoTo view={view} seq={seq} />
              <div className="row">
                <select
                  aria-label="Go to a gene"
                  value=""
                  onChange={(e) => {
                    const g = seq.genes.find((x) => x.name === e.target.value);
                    if (!g) return;
                    const s = geneSpan(g, n);
                    view.flyTo(s.start, Math.min(view.pxPerBp, (view.width * 0.8) / (s.end - s.start)));
                  }}
                >
                  <option value="">Go to a gene…</option>
                  {seq.genes.map((g) => (
                    <option key={g.name} value={g.name}>
                      {g.name} · {g.product} ({formatInt(geneSpan(g, n).end - geneSpan(g, n).start)} bp)
                    </option>
                  ))}
                </select>
              </div>
              <h2>Turn</h2>
              <div className="row">
                <button onClick={() => view.rollBy(Math.PI / 6, true)} aria-label="Turn up 30 degrees">⟲ 30°</button>
                <button onClick={() => view.rollBy(-Math.PI / 6, true)} aria-label="Turn down 30 degrees">⟳ 30°</button>
                <button onClick={() => view.resetRoll()} disabled={rollDeg === 0}>Reset</button>
                <span className="muted readout">{rollDeg}°</span>
              </div>
              {phone && (
                <div className="row">
                  <select aria-label="Theme" value={theme.id} onChange={(e) => p.setTheme(e.target.value)}>
                    {p.themes.map((t) => (
                      <option key={t.id} value={t.id}>{t.name}</option>
                    ))}
                  </select>
                </div>
              )}
            </section>
            <section className={`box bottom-right${phone ? ' sheet' : ''}`} aria-label="Speed and zoom">
              <h2>Speed</h2>
              <div className="row">
                <button
                  className={m.playing && m.speed < 0 ? 'on' : ''}
                  onClick={() => view.go(-1)}
                  title="Move toward the 5′ end"
                >◀ 5′</button>
                <button onClick={() => view.setPlaying(!m.playing)} aria-label={m.playing ? 'Pause' : 'Play'} title="Space">
                  {m.playing ? '❚❚' : '▶'}
                </button>
                <button
                  className={m.playing && m.speed > 0 ? 'on' : ''}
                  onClick={() => view.go(1)}
                  title="Move toward the 3′ end"
                >3′ ▶</button>
                <select
                  aria-label="Speed"
                  value={Math.abs(m.speed)}
                  onChange={(e) => view.setSpeed(Math.sign(m.speed || 1) * Number(e.target.value))}
                >
                  {SPEEDS.map((s) => (
                    <option key={s} value={s}>{s < 1 ? String(s) : formatInt(s)} bp/s</option>
                  ))}
                </select>
              </div>
              <h2>Width</h2>
              <div className="row wrap">
                {WIDTH_PRESETS.map((z) => (
                  <button key={z.name} className={info?.level === z.name ? 'on' : ''} onClick={() => view.zoomTo(z.pxPerBp, presetPxPerAng(z.name, z.pxPerBp, view.height))}>
                    {z.name}
                  </button>
                ))}
                <button onClick={() => view.zoomTo(view.wholePx, presetPxPerAng('Whole', view.wholePx, view.height))}>Whole</button>
              </div>
              <h2>Height</h2>
              <div className="row">
                <button onClick={() => view.zoomHeight(1 / 1.25)} aria-label="Lower">−</button>
                <button onClick={() => view.zoomHeight(1.25)} aria-label="Taller">+</button>
                <button onClick={() => view.trueShape()} disabled={!!info && Math.abs(info.stretch - 1) < 0.02}>True shape</button>
              </div>
              <div className="scale muted">
                1 bp = {RISE} Å along the axis · {BP_PER_TURN} bp a turn · 20 Å across
              </div>
              <div className="row">
                <button className="link" onClick={() => p.setHelp(true)}>? How to</button>
              </div>
            </section>
            </div>
          )}
        </>
      )}

      <div className="bottom-centre" data-no-capture>
        {phone && hidden === 0 && (
          <button onClick={() => p.setMore(!p.more)} aria-expanded={p.more}>☰ More</button>
        )}
        <button
          className="eye"
          onClick={p.cycleHidden}
          aria-label={hidden === 0 ? 'Hide the boxes (H)' : hidden === 1 ? 'Hide the labels too (H)' : 'Show everything (H)'}
          title="H"
        >
          {hidden === 0 ? '◉' : hidden === 1 ? '◎' : '○'}
        </button>
      </div>

      {p.help && <HelpDialog onClose={() => p.setHelp(false)} theme={theme} />}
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
      <label className="muted" htmlFor="goto">Go to</label>
      <input
        id="goto"
        inputMode="numeric"
        placeholder={`1 – ${formatInt(n)}`}
        value={text}
        onChange={(e) => setText(e.target.value)}
        size={8}
      />
      <button type="submit">Go</button>
    </form>
  );
}

function stretchText(s: number): string {
  if (Math.abs(s - 1) < 0.02) return 'true shape';
  return s > 1 ? `stretched ×${s < 10 ? s.toFixed(1) : Math.round(s)} across` : `squashed ×${(1 / s) < 10 ? (1 / s).toFixed(1) : Math.round(1 / s)} across`;
}
