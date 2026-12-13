// The page: the shared state (sequence, theme, window shape, what is hidden), the keys,
// opening files, and the window with its controls.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { clamp, minPxPerBp, trueShapePxPerAng, MAX_PX_PER_BP } from '../core/camera';
import { levels } from '../core/lod';
import { ATOM_SIZE_DEFAULT, type FrameInfo } from '../core/render';
import { buildComposition, geneLanes, type Sequence } from '../core/sequence';
import { DEFAULT_SEQUENCE, THEMES } from './data';
import { DnaCanvas } from './DnaCanvas';
import { openSequenceFile, type OpenedFile } from './files';
import { DEFAULT_LISTED, Pane, stepPace, type InfoKey } from './Pane';
import { ViewController } from './view';

/** What H (or a tap) hides: nothing, the controls, the controls and the labels. */
export type Hidden = 0 | 1 | 2;
/** Where ? How to opens. */
export type HelpAt = 'top' | 'beta' | 'files';

const openingPx = (): number => (window.innerWidth < 700 ? 26 : 34);
const NO_CONTIGS: readonly Sequence[] = [];

export function App() {
  const [opened, setOpened] = useState<OpenedFile | null>(null);
  const [contigIndex, setContigIndex] = useState(0);
  const seq = opened ? opened.contigs[contigIndex] ?? opened.contigs[0]! : DEFAULT_SEQUENCE;
  const comp = useMemo(() => buildComposition(seq), [seq]);
  const lanes = useMemo(() => geneLanes(seq), [seq]);
  const [themeId, setThemeId] = useState('dark');
  const theme = THEMES.find((t) => t.id === themeId) ?? THEMES[0]!;
  const phone = useIsPhone();
  const [roundPref, setRound] = useState(false); // the full window first; the round one is in ☰ More › Look
  const round = roundPref && !phone;
  const [atomSize, setAtomSize] = useState(ATOM_SIZE_DEFAULT);
  const [shading, setShading] = useState(true);
  const [listed, setListed] = useState<ReadonlySet<InfoKey>>(DEFAULT_LISTED);
  const [hidden, setHidden] = useState<Hidden>(0);
  const [more, setMore] = useState(false);
  const [help, setHelp] = useState<HelpAt | null>(null);
  const [info, setInfo] = useState<FrameInfo | null>(null);
  const [note, setNote] = useState<{ text: string; bad: boolean } | null>(null);
  const [dragging, setDragging] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  // Every visit opens the same way: the start of the sequence, atoms, true shape, moving 5′→3′.
  // A sequence chosen later keeps the zoom, pace and (for the same molecule) the place.
  const carry = useRef<{ view: ViewController; keepPlace: boolean } | null>(null);
  const view = useMemo(() => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const n = seq.bases.length;
    const prev = carry.current;
    carry.current = null;
    const visible = prev ? prev.view.visibleWidth : w;
    const pxPerBp = prev ? clamp(prev.view.pxPerBp, minPxPerBp(n, seq.circular, visible), MAX_PX_PER_BP) : openingPx();
    const v = new ViewController(n, seq.circular, {
      centre: prev?.keepPlace ? clamp(prev.view.camera().centre, 0, n - 1) : 0,
      pxPerBp,
      pxPerAng: prev ? prev.view.pxPerAng : trueShapePxPerAng({ centre: 0, pxPerBp, pxPerAng: 1, roll: 0 }, h),
      speed: prev ? prev.view.motion.speed : 2,
    });
    if (prev) {
      v.roll = prev.view.roll;
      v.motion = { ...v.motion, playing: prev.view.motion.playing };
      v.visibleWidth = visible;
    }
    v.width = w;
    v.height = h;
    return v;
  }, [seq]);
  const viewRef = useRef(view);
  viewRef.current = view;

  const [, setVersion] = useState(0);
  useEffect(() => view.subscribe(() => setVersion((n) => n + 1)), [view]);

  const pickContig = useCallback((index: number) => {
    carry.current = { view: viewRef.current, keepPlace: false };
    setContigIndex(index);
  }, []);
  const stepContig = useCallback((d: number) => {
    if (!opened) return;
    const next = clamp(contigIndex + d, 0, opened.contigs.length - 1);
    if (next !== contigIndex) pickContig(next);
  }, [opened, contigIndex, pickContig]);
  const setCircular = useCallback((circular: boolean) => {
    if (!opened) return;
    carry.current = { view: viewRef.current, keepPlace: true };
    setOpened({ ...opened, contigs: opened.contigs.map((c, k) => (k === contigIndex ? { ...c, circular } : c)) });
  }, [opened, contigIndex]);
  const closeFile = useCallback(() => {
    setOpened(null);
    setContigIndex(0);
    setNote(null);
  }, []);

  const openFile = useCallback(async (file: File) => {
    setNote({ text: `Opening ${file.name}…`, bad: false });
    try {
      const f = await openSequenceFile(file);
      carry.current = { view: viewRef.current, keepPlace: false };
      setContigIndex(0);
      setOpened(f);
      setNote({ text: f.note, bad: false });
    } catch (err) {
      setNote({ text: err instanceof Error ? err.message : 'That file could not be opened.', bad: true });
    }
  }, []);
  const chooseFile = useCallback(() => fileInput.current?.click(), []);
  useEffect(() => {
    if (!note) return;
    const t = window.setTimeout(() => setNote(null), note.bad ? 9000 : 6000);
    return () => clearTimeout(t);
  }, [note]);

  // A file dragged over the window can be dropped anywhere on it.
  useEffect(() => {
    let depth = 0;
    const hasFiles = (e: DragEvent): boolean => !!e.dataTransfer && [...e.dataTransfer.types].includes('Files');
    const enter = (e: DragEvent): void => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth++;
      setDragging(true);
    };
    const over = (e: DragEvent): void => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
    };
    const leave = (e: DragEvent): void => {
      if (!hasFiles(e)) return;
      depth = Math.max(0, depth - 1);
      if (depth === 0) setDragging(false);
    };
    const drop = (e: DragEvent): void => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth = 0;
      setDragging(false);
      const file = e.dataTransfer?.files[0];
      if (file) void openFile(file);
    };
    window.addEventListener('dragenter', enter);
    window.addEventListener('dragover', over);
    window.addEventListener('dragleave', leave);
    window.addEventListener('drop', drop);
    return () => {
      window.removeEventListener('dragenter', enter);
      window.removeEventListener('dragover', over);
      window.removeEventListener('dragleave', leave);
      window.removeEventListener('drop', drop);
    };
  }, [openFile]);

  const cycleHidden = useCallback(() => setHidden((h) => ((h + 1) % 3) as Hidden), []);
  const onTap = useCallback(() => {
    if (more) setMore(false);
    else setHidden((h) => (h === 0 ? 1 : 0));
  }, [more]);
  const home = useCallback(() => view.home(openingPx()), [view]);

  // Keys. Option (Alt) is the one key that turns; no letter is bound with Command or Ctrl.
  useEffect(() => {
    const key = (e: KeyboardEvent): void => {
      const t = e.target as HTMLElement | null;
      // Typing in a field is typing; a ticked box still lets the keys through (but keeps Space).
      const box = t instanceof HTMLInputElement && t.type === 'checkbox';
      if (t instanceof HTMLInputElement && t.type === 'range' && e.key.startsWith('Arrow')) return;
      if (t && !box && !(t instanceof HTMLInputElement && t.type === 'range') && (t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA')) return;
      if (box && e.key === ' ') return;
      if (e.metaKey || e.ctrlKey) return;
      const fast = e.shiftKey ? 10 : 1;
      const turn = Math.PI / 12;
      if (e.altKey) {
        switch (e.key) {
          case 'ArrowUp': view.rollBy(turn, true); break;
          case 'ArrowDown': view.rollBy(-turn, true); break;
          // Swing toward end-on, at the Atoms level only.
          case 'ArrowRight': if (levels(view.pxPerBp).atoms > 0.5) view.yawBy(turn, true); break;
          case 'ArrowLeft': if (levels(view.pxPerBp).atoms > 0.5) view.yawBy(-turn, true); break;
          default: return;
        }
        e.preventDefault();
        return;
      }
      const step = Math.max(1, Math.round(24 / view.pxPerBp)) * fast;
      switch (e.key.length === 1 ? e.key.toLowerCase() : e.key) {
        case 'ArrowRight': view.panBy(step); break;
        case 'ArrowLeft': view.panBy(-step); break;
        case 'ArrowUp': case '+': case '=': view.zoomWidthAbout(1.25, view.width / 2); break;
        case 'ArrowDown': case '-': case '_': view.zoomWidthAbout(1 / 1.25, view.width / 2); break;
        case ']': view.zoomHeight(1.2); break;
        case '[': view.zoomHeight(1 / 1.2); break;
        case 't': view.trueShape(); break;
        case '0': case 'Home': home(); break;
        case 'j': stepPace(view, -1); break;
        case 'l': stepPace(view, 1); break;
        case 'k': view.setPlaying(!view.motion.playing); break;
        case ' ':
          // Space plays and pauses, unless a button chosen with the keyboard has focus.
          if (t && t.tagName === 'BUTTON' && t.matches(':focus-visible')) return;
          view.setPlaying(!view.motion.playing);
          break;
        case 'h': cycleHidden(); break;
        case 'm': setMore((m) => !m); break;
        case 'o': chooseFile(); break;
        case '?': setHelp('top'); break;
        case 'PageUp': case ',': stepContig(-1); break;
        case 'PageDown': case '.': stepContig(1); break;
        case 'Escape': setHelp(null); setMore(false); return;
        default: return;
      }
      e.preventDefault();
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [view, cycleHidden, home, chooseFile, stepContig]);

  const style = {
    '--bg': theme.background,
    '--outside': theme.outside,
    '--ink': theme.ink,
    '--muted': theme.muted,
    '--panel': theme.panel,
    '--panel-border': theme.panelBorder,
    '--accent': theme.accent,
    '--nt-a': theme.nucleotides.A,
    '--nt-c': theme.nucleotides.C,
    '--nt-g': theme.nucleotides.G,
    '--nt-t': theme.nucleotides.T,
  } as React.CSSProperties;

  return (
    <div className={`page theme-${theme.id}${phone ? ' phone' : ''}`} style={style}>
      <DnaCanvas
        view={view} seq={seq} comp={comp} lanes={lanes} theme={theme}
        round={round} labels={hidden < 2} atomSize={atomSize} shading={shading}
        contigs={opened ? opened.contigs : NO_CONTIGS} contigIndex={contigIndex} longest={opened?.longest ?? seq.bases.length}
        onPick={pickContig} onInfo={setInfo} onTap={onTap}
      />
      <Pane
        view={view} seq={seq} comp={comp} info={info} themes={THEMES} theme={theme} setTheme={setThemeId}
        round={roundPref} setRound={setRound} phone={phone}
        atomSize={atomSize} setAtomSize={setAtomSize} shading={shading} setShading={setShading} listed={listed} setListed={setListed}
        hidden={hidden} more={more} setMore={setMore} help={help} setHelp={setHelp}
        opened={opened} contigIndex={contigIndex} pickContig={pickContig} setCircular={setCircular}
        closeFile={closeFile} chooseFile={chooseFile} home={home}
      />
      {note && hidden === 0 && (
        <div className={`top-line${note.bad ? ' bad' : ''}`} role="status">{note.text}</div>
      )}
      {dragging && (
        <div className="drop-veil" aria-hidden="true">
          <div className="drop-card">
            <b>Drop to open</b>
            <span>FASTA or FASTQ · it stays on this computer</span>
          </div>
        </div>
      )}
      <input
        ref={fileInput} type="file" hidden
        accept=".fasta,.fa,.fna,.ffn,.fas,.fsa,.fastq,.fq,.gz,.txt,.seq"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void openFile(f);
          e.target.value = '';
        }}
      />
    </div>
  );
}

function useIsPhone(): boolean {
  const q = '(max-width: 640px), (max-height: 500px)';
  const [phone, setPhone] = useState(() => matchMedia(q).matches);
  useEffect(() => {
    const m = matchMedia(q);
    const on = (): void => setPhone(m.matches);
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);
  return phone;
}
