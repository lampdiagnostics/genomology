// Content shipped with the app: themes and the default sequence, validated on load.

import { parseSequence, type Sequence } from '../core/sequence';
import { parseTheme, type Theme } from '../core/theme';
import dark from '../../content/themes/dark.json';
import bright from '../../content/themes/bright.json';
import colour from '../../content/themes/colour.json';
import phix from '../../content/sequences/phix-illumina.json';

export const THEMES: readonly Theme[] = [parseTheme(dark), parseTheme(bright), parseTheme(colour)];

export const DEFAULT_SEQUENCE: Sequence = parseSequence(phix);

/** Where the default sequence differs from NCBI RefSeq NC_001422.1. */
export const PHIX_DIFFERENCES: readonly { pos: number; refseq: string; illumina: string }[] = phix.differencesFromRefSeq;
