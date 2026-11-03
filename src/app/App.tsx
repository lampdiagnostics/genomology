// The page: the shared state (sequence, theme, window shape, what is hidden), the keys,
// and the window with its four corner boxes.

import { useCallback, useEffect, useMemo, useState } from 'react';
import { trueShapePxPerAng } from '../core/camera';
import type { FrameInfo } from '../core/render';
import { buildComposition, geneLanes } from '../core/sequence';
import { DEFAULT_SEQUENCE, THEMES } from './data';
import { DnaCanvas } from './DnaCanvas';
import { Pane } from './Pane';
import { ViewController } from './view';

/** What H (or the eye, or a tap) hides: nothing, the boxes, the boxes and the labels. */
export type Hidden = 0 | 1 | 2;

export function App() {
  const seq = DEFAULT_SEQUENCE;
  const comp = useMemo(() => buildComposition(seq), [seq]);
  const lanes = useMemo(() => geneLanes(seq), [seq]);
  const [themeId, setThemeId] = useState('dark');
  const theme = THEMES.find((t) => t.id === themeId) ?? THEMES[0]!;
  const phone = useIsPhone();
  const [roundPref, setRound] = useState(true);
  const round = roundPref && !phone;
  const [hidden, setHidden] = useState<Hidden>(0);
  const [more, setMore] = useState(false);
  const [help, setHelp] = useState(false);
  const [info, setInfo] = useState<FrameInfo | null>(null);

  // Every visit opens the same way: the start of the sequence, atoms, true shape, moving 5′→3′.
  const view = useMemo(() => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const pxPerBp = w < 700 ? 26 : 34;
    const v = new ViewController(seq.bases.length, seq.circular, {
      centre: 0,
      pxPerBp,
      pxPerAng: trueShapePxPerAng({ centre: 0, pxPerBp, pxPerAng: 1, roll: 0 }, h),
      speed: 2,
    });
    v.width = w;
    v.height = h;
    return v;
  }, [seq]);

  const [, setVersion] = useState(0);
  useEffect(() => view.subscribe(() => setVersion((n) => n + 1)), [view]);

  const cycleHidden = useCallback(() => setHidden((h) => ((h + 1) % 3) as Hidden), []);
  const onTap = useCallback(() => {
    if (more) setMore(false);
    else setHidden((h) => (h === 0 ? 1 : 0));
  }, [more]);

  // Keys.
  useEffect(() => {
    const key = (e: KeyboardEvent): void => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA')) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const step = e.shiftKey ? 10 : 1;
      switch (e.key) {
        case 'ArrowRight': view.panBy(step); break;
        case 'ArrowLeft': view.panBy(-step); break;
        case 'ArrowUp': view.rollBy(Math.PI / 12, true); break;
        case 'ArrowDown': view.rollBy(-Math.PI / 12, true); break;
        case '+': case '=': view.zoomWidthAbout(1.25, view.width / 2); break;
        case '-': case '_': view.zoomWidthAbout(1 / 1.25, view.width / 2); break;
        case ']': view.zoomHeight(1.2); break;
        case '[': view.zoomHeight(1 / 1.2); break;
        case '0': view.trueShape(); break;
        case 'Home': view.flyTo(0); break;
        case ' ':
          // Space plays and pauses, unless a button chosen with the keyboard has focus.
          if (t && t.tagName === 'BUTTON' && t.matches(':focus-visible')) return;
          view.setPlaying(!view.motion.playing);
          break;
        case 'h': case 'H': cycleHidden(); break;
        case 'Escape': setHelp(false); setMore(false); return;
        default: return;
      }
      e.preventDefault();
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [view, cycleHidden]);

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
        round={round} labels={hidden < 2} onInfo={setInfo} onTap={onTap}
      />
      <Pane
        view={view} seq={seq} info={info} themes={THEMES} theme={theme} setTheme={setThemeId}
        round={roundPref} setRound={setRound} phone={phone}
        hidden={hidden} cycleHidden={cycleHidden} more={more} setMore={setMore}
        help={help} setHelp={setHelp}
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
