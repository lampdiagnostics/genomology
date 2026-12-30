import { describe, expect, it } from 'vitest';
import { parseSequence } from './sequence';

// The library (public/library/): every sequence its list names is there, reads, and is what the list says.
describe('the library', () => {
  const files = import.meta.glob('../../public/library/*.json', { eager: true, import: 'default' }) as Record<string, unknown>;
  const at = (file: string): unknown => files[`../../public/library/${file}`];
  const list = at('index.json') as { sequences: { id: string; file: string; name: string; title: string; bases: number; genes: number }[] };
  it('lists at least one sequence, each once', () => {
    expect(list.sequences.length).toBeGreaterThan(0);
    expect(new Set(list.sequences.map((e) => e.id)).size).toBe(list.sequences.length);
  });
  for (const e of list.sequences) {
    it(`${e.id} reads and has the numbers given`, () => {
      const seq = parseSequence(at(e.file));
      expect(seq.bases.length).toBe(e.bases);
      expect(seq.genes.length).toBe(e.genes);
      expect(seq.title).toBe(e.title);
      expect(seq.name).toBe(e.name);
    });
  }
});
