import { describe, expect, it } from 'vitest';
import dark from '../../content/themes/dark.json';
import bright from '../../content/themes/bright.json';
import colour from '../../content/themes/colour.json';
import { parseTheme } from './theme';

describe('themes', () => {
  it('the three shipped themes are valid and have every nucleotide colour', () => {
    for (const t of [dark, bright, colour]) {
      const th = parseTheme(t);
      expect(Object.keys(th.nucleotides).sort()).toEqual(['A', 'C', 'G', 'N', 'T']);
      expect(th.genes.length).toBeGreaterThanOrEqual(11);
    }
  });
  it('says plainly what is wrong', () => {
    expect(() => parseTheme({ ...dark, background: 'blue' })).toThrow(/background/);
    expect(() => parseTheme({ ...dark, fog: 3 })).toThrow(/fog/);
  });
});
