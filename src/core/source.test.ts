import { describe, expect, it } from 'vitest';
import { twoBitSource, Windows, type ReadBytes } from './source';

/** A small .2bit file made here, to the published layout, with the reads it is asked for counted. */
function makeTwoBit(seqs: Record<string, string>): { read: ReadBytes; reads: { offset: number; length: number }[] } {
  const names = Object.keys(seqs);
  const records = names.map((name) => {
    const s = seqs[name]!;
    const nStarts: number[] = [];
    const nSizes: number[] = [];
    for (let i = 0; i < s.length; i++) {
      if (s[i] !== 'N') continue;
      let j = i;
      while (j < s.length && s[j] === 'N') j++;
      nStarts.push(i);
      nSizes.push(j - i);
      i = j;
    }
    const packed = new Uint8Array(Math.ceil(s.length / 4));
    for (let i = 0; i < s.length; i++) packed[i >> 2] = (packed[i >> 2] ?? 0) | (Math.max(0, 'TCAG'.indexOf(s[i]!)) << (6 - 2 * (i & 3)));
    const head = new DataView(new ArrayBuffer(8 + nStarts.length * 8 + 4 + 4));
    head.setUint32(0, s.length, true);
    head.setUint32(4, nStarts.length, true);
    nStarts.forEach((v, k) => head.setUint32(8 + k * 4, v, true));
    nSizes.forEach((v, k) => head.setUint32(8 + (nStarts.length + k) * 4, v, true));
    return new Uint8Array([...new Uint8Array(head.buffer), ...packed]);
  });
  const indexSize = names.reduce((sum, n) => sum + 1 + n.length + 4, 0);
  const file = new Uint8Array(16 + indexSize + records.reduce((sum, r) => sum + r.length, 0));
  const dv = new DataView(file.buffer);
  dv.setUint32(0, 0x1a412743, true);
  dv.setUint32(8, names.length, true);
  let at = 16;
  let dataAt = 16 + indexSize;
  names.forEach((n, k) => {
    file[at] = n.length;
    file.set(new TextEncoder().encode(n), at + 1);
    dv.setUint32(at + 1 + n.length, dataAt, true);
    file.set(records[k]!, dataAt);
    at += 1 + n.length + 4;
    dataAt += records[k]!.length;
  });
  const reads: { offset: number; length: number }[] = [];
  return { reads, read: async (offset, length) => { reads.push({ offset, length }); return file.slice(offset, offset + length); } };
}

describe('a 2bit file read a stretch at a time', () => {
  const chr1 = 'ACGTNNNNACGTTGCA'.repeat(700) + 'GGC';
  const chrM = 'GATTACA';

  it('lists its sequences and gives any stretch of them, N included', async () => {
    const { read } = makeTwoBit({ chr1, chrM });
    const src = twoBitSource(read);
    expect(await src.list()).toEqual([{ name: 'chr1', length: chr1.length }, { name: 'chrM', length: 7 }]);
    expect(await src.fetch('chrM', 0, 7)).toBe(chrM);
    for (const [a, b] of [[0, 16], [3, 9], [5, 6], [4999, 5021], [chr1.length - 5, chr1.length + 40]] as const) {
      expect(await src.fetch('chr1', a, b)).toBe(chr1.slice(a, b));
    }
    await expect(src.fetch('chr9', 0, 4)).rejects.toThrow('No sequence named chr9');
  });

  it('reads only the bytes of the stretch asked for, once the index is known', async () => {
    const { read, reads } = makeTwoBit({ chr1, chrM });
    const src = twoBitSource(read);
    await src.fetch('chr1', 0, 4);
    reads.length = 0;
    await src.fetch('chr1', 8000, 8400);
    expect(reads).toHaveLength(1);
    expect(reads[0]!.length).toBe(100);
  });
});

describe('the letters to hand for the drawing', () => {
  it('gives N at once, fetches the blocks in view, and then gives the letters', async () => {
    const whole = 'ACGT'.repeat(250);
    let asked = 0;
    let arrivals = 0;
    const w = new Windows({ list: async () => [], fetch: async (_n, a, b) => { asked++; return whole.slice(a, b); } }, 'x', whole.length, () => arrivals++, 100, 4);
    expect(w.get(150, 260)).toBe('N'.repeat(110));
    expect(w.get(150, 260)).toBe('N'.repeat(110)); // still coming: not asked for twice
    await new Promise((r) => setTimeout(r, 0));
    expect(asked).toBe(2);
    expect(arrivals).toBe(2);
    expect(w.get(150, 260)).toBe(whole.slice(150, 260));
    // No more than `keep` blocks are held: the oldest go.
    for (let k = 0; k < 10; k++) w.get(k * 100, k * 100 + 1);
    await new Promise((r) => setTimeout(r, 0));
    expect(w.get(100, 101)).toBe('N');
    expect(w.get(900, 904)).toBe(whole.slice(900, 904));
  });
});
