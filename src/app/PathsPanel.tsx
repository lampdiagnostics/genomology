// The ▷ Paths panel. Its own piece of the app, fetched the first time the panel is opened, so
// it is not part of what the page opens with (the owner, 30 Dec 2026: Paths and recording are
// "open on demand"). What plays a path, and the bar shown while one plays, are in paths.tsx.

import { useState } from 'react';
import { pointLabel } from '../core/path';
import type { Sequence } from '../core/sequence';
import { formatInt } from '../core/ticks';
import type { Paths } from './paths';

/** ▷ Paths: make one, and the ones kept in this browser. */
export default function PathsPanel({ paths, seq, close, chooseFile }: { paths: Paths; seq: Sequence; close: () => void; chooseFile: () => void }) {
  const [name, setName] = useState('');
  const { making } = paths;
  const n = seq.bases.length;
  return (
    <aside className="box panel paths-panel" aria-label="Paths">
      <h2 className="first">Paths</h2>
      {!making && (
        <form className="row" onSubmit={(e) => { e.preventDefault(); paths.make(name); setName(''); }}>
          <input aria-label="Name of a new path" placeholder="Name of a new path" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} />
          <button type="submit" title="What is on screen becomes START">＋ Make a path from here</button>
        </form>
      )}
      {making && (
        <>
          <div className="panel-name">Making: {making.name}</div>
          <ol className="path-points">
            {making.points.map((p, i) => (
              <li key={i}>
                <span className="muted">{pointLabel(i, Math.max(2, making.points.length))} · {formatInt(Math.round(p.centre) + 1)}</span>
                <input aria-label={`Caption of point ${i + 1}`} placeholder="Caption (optional)" value={p.caption} onChange={(e) => paths.setCaption(i, e.target.value)} maxLength={400} />
              </li>
            ))}
          </ol>
          <p className="hint">Go anywhere, then add what is on screen as the next point.</p>
          <div className="row wrap">
            <button onClick={paths.add} title="Enter">＋ Add this view <span className="muted">(Enter)</span></button>
            <button onClick={paths.end}>End the path</button>
            <button onClick={paths.discard}>Discard</button>
          </div>
        </>
      )}
      {paths.saved.length > 0 && <h2>Yours</h2>}
      <ul className="path-list">
        {paths.saved.map((p) => {
          const ok = paths.fits(p);
          return (
            <li key={p.id}>
              <div className="path-name" title={ok ? p.name : `Made on ${p.sequence.name} (${formatInt(p.sequence.length)} base pairs); this sequence has ${formatInt(n)}`}>
                {p.name} <span className="muted">· {p.points.length} {p.points.length === 1 ? 'point' : 'points'}{ok ? '' : ` · on ${p.sequence.name || 'another sequence'}`}</span>
              </div>
              <div className="row wrap">
                <button disabled={!ok} onClick={() => { paths.play(p); close(); }}>▷ Play</button>
                {paths.canRecord && <button disabled={!ok} onClick={() => { paths.play(p, true); close(); }} title="Plays the path and records it as a video">⏺ Record</button>}
                <button onClick={() => paths.save(p)} title="Download this path as a small file" aria-label={`Download the path ${p.name}`}>⤓</button>
                <button onClick={() => { if (window.confirm(`Delete the path "${p.name}" from this browser?`)) paths.remove(p.id); }} title="Delete from this browser" aria-label={`Delete the path ${p.name}`}>✕</button>
              </div>
            </li>
          );
        })}
      </ul>
      <div className="row wrap">
        <button onClick={chooseFile}>Open a path file…</button>
      </div>
      <p className="hint">A path is a small .genomology.json file. This browser keeps yours; download one to keep it elsewhere, or drop one on the window to open it.</p>
    </aside>
  );
}

