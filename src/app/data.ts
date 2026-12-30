// Content shipped with the app: themes and the default sequence, validated on load.

import { parseSequence, type Sequence } from '../core/sequence';
import { parseTheme, type Theme } from '../core/theme';
import dark from '../../content/themes/dark.json';
import bright from '../../content/themes/bright.json';
import colour from '../../content/themes/colour.json';
import phix from '../../content/sequences/phix-illumina.json';

export const THEMES: readonly Theme[] = [parseTheme(dark), parseTheme(bright), parseTheme(colour)];

export const DEFAULT_SEQUENCE: Sequence = parseSequence(phix);

/** The library: sequences that come with the app but are not inside it (public/library/, served
 * at library/). Each is fetched when it is chosen in ☰ More › Sequence, so the app stays small
 * however many there are (the owner, 30 Dec 2026: lambda was inside the script, and there will
 * be more). The list itself is fetched when the page opens. */
export interface LibraryEntry { readonly id: string; readonly file: string; readonly name: string; readonly title: string; readonly bases: number }
const LIBRARY = `${import.meta.env.BASE_URL}library/`;
async function fetched(file: string): Promise<unknown> {
  const res = await fetch(LIBRARY + file);
  if (!res.ok) throw new Error(`The library did not answer (${res.status}).`);
  // (A page that is not there is answered with the app's own page: not JSON.)
  return JSON.parse(await res.text()) as unknown;
}
/** The library's list; empty where there is none to fetch (the one-file build, opened from a disk). */
export async function loadLibrary(): Promise<LibraryEntry[]> {
  try {
    const o = (await fetched('index.json')) as { sequences?: unknown };
    if (!Array.isArray(o.sequences)) return [];
    return o.sequences.filter((e): e is LibraryEntry => {
      const r = e as Record<string, unknown> | null;
      return !!r && typeof r.id === 'string' && typeof r.file === 'string' && /^[\w.-]+$/.test(r.file) && typeof r.name === 'string' && typeof r.title === 'string' && typeof r.bases === 'number';
    });
  } catch {
    return [];
  }
}
export async function loadFromLibrary(entry: LibraryEntry): Promise<Sequence> {
  return parseSequence(await fetched(entry.file));
}

/** Where the default sequence differs from NCBI RefSeq NC_001422.1. */
export const PHIX_DIFFERENCES: readonly { pos: number; refseq: string; illumina: string }[] = phix.differencesFromRefSeq;
