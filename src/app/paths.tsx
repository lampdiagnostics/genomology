// Paths, as in sp4cetime: make a path of points (each is what was on screen when it was set),
// ▷ Play flies it, ⏺ Record flies it and records it as a video. The player, the list kept in
// this browser, and their two pieces of the page: the Paths panel and the line shown while a
// path is being flown.

import { useCallback, useEffect, useRef, useState } from 'react';
import { DEFAULT_PAUSE, isPathFileName, newPathId, parsePathFile, PathError, pathFileName, pointLabel, toPathFile, type Path, type PathFile, type PathPoint, type PointLook } from '../core/path';
import type { Sequence } from '../core/sequence';
import type { Theme } from '../core/theme';
import { formatInt } from '../core/ticks';
import { canRecord, download, startRecording, type Recording } from './record';
import type { ViewController } from './view';

const STORE_KEY = 'genomology-paths';

function loadSaved(): Path[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(STORE_KEY) ?? '[]');
    if (!Array.isArray(raw)) return [];
    const out: Path[] = [];
    for (const f of raw) {
      try {
        out.push(parsePathFile(f));
      } catch {
        /* one that can no longer be read is left out */
      }
    }
    return out;
  } catch {
    return [];
  }
}
function store(paths: readonly Path[]): void {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(paths.map((p): PathFile => toPathFile(p))));
  } catch {
    /* not kept between visits (private windows, a full store) */
  }
}

/** A path being flown: which point it is at or flying to, whether it plays on by itself, whether it is being recorded. */
export interface Showing {
  readonly path: Path;
  readonly index: number;
  readonly auto: boolean;
  readonly recording: boolean;
  /** At the point (not on the way to it). */
  readonly arrived: boolean;
}
interface ShowState extends Showing { until: number; taken: boolean; starting: boolean }

export interface Paths {
  readonly saved: readonly Path[];
  readonly making: Path | null;
  readonly showing: Showing | null;
  readonly canRecord: boolean;
  /** Start a path: what is on screen becomes START. */
  make(name: string): void;
  /** Add what is on screen as the next point. */
  add(): void;
  setCaption(index: number, caption: string): void;
  /** End the path being made and keep it. */
  end(): void;
  discard(): void;
  play(path: Path, record?: boolean): void;
  /** Play on by itself, or hold at the point. */
  toggleAuto(): void;
  step(d: 1 | -1): void;
  /** End the flying of a path (a recording is saved). */
  stop(): void;
  /** The viewer took the controls: the path holds where it is. */
  interrupt(): void;
  remove(id: string): void;
  save(path: Path): void;
  openFiles(files: readonly File[]): Promise<void>;
  /** Whether a path can be flown on the sequence that is open. */
  fits(path: Path): boolean;
}

interface Options {
  view: ViewController;
  seq: Sequence;
  theme: Theme;
  /** The look now, for a new point. */
  look: PointLook;
  /** Put a point's look on screen (`recording`: the controls stay hidden whatever it says). */
  applyLook: (look: PointLook, recording: boolean) => void;
  /** After a recording: the controls come back. */
  showControls: () => void;
  say: (text: string, bad?: boolean) => void;
}

export function usePaths(o: Options): Paths {
  const [saved, setSaved] = useState<readonly Path[]>(loadSaved);
  const [making, setMaking] = useState<Path | null>(null);
  const [showing, setShowing] = useState<Showing | null>(null);
  const show = useRef<ShowState | null>(null);
  const rec = useRef<Recording | null>(null);
  const opts = useRef(o);
  opts.current = o;
  const length = o.seq.bases.length;

  const publish = (): void => {
    const s = show.current;
    setShowing(s ? { path: s.path, index: s.index, auto: s.auto, recording: s.recording, arrived: s.arrived } : null);
  };
  const keep = useCallback((next: readonly Path[]) => {
    setSaved(next);
    store(next);
  }, []);
  const fits = useCallback((path: Path) => path.sequence.length === length, [length]);

  const capture = (caption = ''): PathPoint => ({ ...opts.current.view.snapshot(), look: opts.current.look, caption });

  const goTo = (index: number, jump = false): void => {
    const s = show.current;
    const p = s?.path.points[index];
    if (!s || !p) return;
    opts.current.applyLook(p.look, s.recording);
    opts.current.view.flyToView(p, p.travel, jump);
    show.current = { ...s, index, arrived: false, taken: false };
    publish();
  };

  const finishRecording = async (): Promise<void> => {
    const r = rec.current;
    const s = show.current;
    rec.current = null;
    if (!r) return;
    const name = s ? pathFileName(s.path.name).replace(/\.genomology\.json$/, '') : 'path';
    const file = await r.stop();
    if (file) {
      download(file.blob, `genomology-${name}.${file.ext}`);
      opts.current.say(`Recorded: genomology-${name}.${file.ext} is in your Downloads.`);
    } else opts.current.say('The video could not be made in this browser.', true);
    opts.current.showControls();
  };

  const stop = useCallback(() => {
    if (!show.current) return;
    void finishRecording();
    show.current = null;
    publish();
  }, []);

  // The player: while a path is showing, a few times a second: has the flight arrived, and is it time to fly on.
  const active = showing !== null;
  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => {
      const s = show.current;
      if (!s || s.starting) return;
      const now = performance.now();
      const p = s.path.points[s.index];
      if (!p) return;
      if (!s.arrived) {
        if (opts.current.view.flying) return;
        // Arrived: the point's own pace (unless the viewer took the controls on the way).
        if (!s.taken) opts.current.view.setPace(p.speed, p.playing);
        show.current = { ...s, arrived: true, until: now + (p.pause ?? DEFAULT_PAUSE) * 1000 };
        publish();
        return;
      }
      if (!s.auto || now < s.until) return;
      if (s.index < s.path.points.length - 1) goTo(s.index + 1);
      else {
        // The last point: it stays on its last view; a recording ends and is saved.
        show.current = { ...s, auto: false, recording: false };
        publish();
        void finishRecording();
      }
    }, 50);
    return () => window.clearInterval(id);
  }, [active]);

  // A path belongs to its sequence: another sequence opened ends what is being flown or made.
  useEffect(() => {
    return () => {
      void finishRecording();
      show.current = null;
      setShowing(null);
      setMaking(null);
    };
  }, [o.view]);

  const play = useCallback((path: Path, record = false) => {
    const { view, say } = opts.current;
    if (path.sequence.length !== view.length) {
      say(`That path was made on ${path.sequence.name || 'another sequence'} (${formatInt(path.sequence.length)} base pairs). Open that sequence to fly it.`, true);
      return;
    }
    void finishRecording();
    setMaking(null);
    show.current = { path, index: 0, auto: !record, recording: record, arrived: false, until: 0, taken: false, starting: record };
    goTo(0, true);
    if (!record) return;
    // Recording: the controls go, the picture settles for a moment, and the video starts on START.
    window.setTimeout(() => {
      const canvas = document.querySelector<HTMLCanvasElement>('canvas.dna-canvas');
      const mine = show.current;
      if (!canvas || !mine || mine.path !== path) return;
      void startRecording(canvas, () => {
        const s = show.current;
        const t = opts.current.theme;
        return { caption: s && s.arrived ? s.path.points[s.index]?.caption ?? '' : '', ink: t.ink, background: t.background };
      }).then((r) => {
        const s = show.current;
        if (!s || s.path !== path || !s.recording) {
          void r?.stop();
          return;
        }
        if (!r) {
          show.current = { ...s, recording: false, starting: false, auto: true };
          publish();
          opts.current.showControls();
          opts.current.say('This browser cannot record video; the path plays without recording.', true);
          return;
        }
        rec.current = r;
        show.current = { ...s, starting: false, auto: true, arrived: false };
        publish();
      });
    }, 400);
  }, []);

  return {
    saved, making, showing, canRecord: canRecord(), fits, play, stop,
    make(name) {
      stop();
      const { seq } = opts.current;
      setMaking({ id: newPathId(), name: name.trim() || `Path ${saved.length + 1}`, created: new Date().toISOString(), sequence: { name: seq.title || seq.name, length: seq.bases.length }, points: [capture()] });
    },
    add() {
      setMaking((m) => (m ? { ...m, points: [...m.points, capture()] } : m));
    },
    setCaption(index, caption) {
      setMaking((m) => (m ? { ...m, points: m.points.map((p, i) => (i === index ? { ...p, caption } : p)) } : m));
    },
    end() {
      if (making) keep([making, ...saved]);
      setMaking(null);
    },
    discard() {
      setMaking(null);
    },
    toggleAuto() {
      const s = show.current;
      if (!s || s.starting) return;
      const last = s.index >= s.path.points.length - 1;
      // (At the end, playing on starts again from START.)
      if (!s.auto && last && s.arrived) {
        show.current = { ...s, auto: true };
        goTo(0, true);
        return;
      }
      show.current = { ...s, auto: !s.auto, until: performance.now() + 300 };
      // Playing on after looking around: back to the point first.
      if (show.current.auto && s.taken) goTo(s.index);
      else publish();
    },
    step(d) {
      const s = show.current;
      if (!s || s.starting) return;
      const to = Math.min(s.path.points.length - 1, Math.max(0, s.index + d));
      show.current = { ...s, auto: false };
      goTo(to);
    },
    interrupt() {
      const s = show.current;
      if (!s || s.starting || (!s.auto && s.taken)) return;
      show.current = { ...s, auto: false, taken: true, arrived: true };
      publish();
    },
    remove(id) {
      keep(saved.filter((p) => p.id !== id));
    },
    save(path) {
      download(new Blob([JSON.stringify(toPathFile(path), null, 1)], { type: 'application/json' }), pathFileName(path.name));
    },
    async openFiles(files) {
      const added: Path[] = [];
      for (const f of files) {
        try {
          added.push(parsePathFile(JSON.parse(await f.text()) as unknown));
        } catch (e) {
          opts.current.say(e instanceof PathError ? e.message : `${f.name} is not a path Genomology can read.`, true);
          return;
        }
      }
      if (added.length === 0) return;
      keep([...added, ...saved]);
      const first = added[0]!;
      opts.current.say(added.length === 1 ? `Path "${first.name}" (${first.points.length} points) is in ▷ Paths.` : `${added.length} paths are in ▷ Paths.`);
    },
  };
}

/** Splits dropped or chosen files into paths and everything else. */
export function splitPathFiles(files: readonly File[]): { paths: File[]; others: File[] } {
  return { paths: files.filter((f) => isPathFileName(f.name)), others: files.filter((f) => !isPathFileName(f.name)) };
}

/** ▷ Paths: make one, and the ones kept in this browser. */
export function PathsPanel({ paths, seq, close, chooseFile }: { paths: Paths; seq: Sequence; close: () => void; chooseFile: () => void }) {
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

/** While a path is being flown: its name, the point, its caption, and the buttons to step, play on and end. */
export function PathBar({ paths, hidden }: { paths: Paths; hidden: boolean }) {
  const s = paths.showing;
  if (!s) return null;
  const p = s.path.points[s.index];
  const n = s.path.points.length;
  if (s.recording) {
    return (
      <div className="path-bar recording" role="status">
        <span className="rec-dot" aria-hidden="true" /> Recording
        <button onClick={paths.stop} title="Esc">⏹ Stop and save</button>
      </div>
    );
  }
  if (hidden) return p?.caption && s.arrived ? <div className="path-caption" role="status">{p.caption}</div> : null;
  return (
    <>
      <div className="path-bar" role="group" aria-label={`The path ${s.path.name}`}>
        <button onClick={() => paths.step(-1)} disabled={s.index === 0} aria-label="Back a point" title="Back a point">‹</button>
        <span className="path-where"><b>{s.path.name}</b> <span className="muted">· {pointLabel(s.index, Math.max(2, n))} of {n}</span></span>
        <button onClick={() => paths.step(1)} disabled={s.index >= n - 1} aria-label="The next point" title="The next point">›</button>
        <button onClick={paths.toggleAuto} title="Enter">{s.auto ? '❚❚ Hold' : '▷ Play on'}</button>
        <button onClick={paths.stop} aria-label="End the path" title="End (Esc)">✕</button>
      </div>
      {p?.caption && s.arrived && <div className="path-caption" role="status">{p.caption}</div>}
    </>
  );
}
