// Where sequence comes from when it is not held whole: a source is asked for the stretch in
// view, and answers when it has it. A reference genome is far too long to load; with a source
// the app needs only the few thousand letters on the screen, however long the genome.
//
// Three pieces:
//   SequenceSource  anything that can give the letters of a stretch (a file in memory, a
//                   2bit file read a few bytes at a time over the network, ...).
//   SourceSpec      how a catalogue entry says where its sequence is (a format and an address).
//   Windows         what the drawing asks, at once and without waiting: the letters it has
//                   for a stretch (N where they have not arrived), fetching what is missing.
//
// Nothing here is wired to the drawing yet: the references open as models of sizes. This is
// the place the drawing is to ask, and `openSource` is where a new format is added.

/** The letters of a stretch [start, end) of one named sequence, upper case, N where unknown. */
export interface SequenceSource {
  /** The sequences it holds, and their lengths. */
  list(): Promise<readonly { readonly name: string; readonly length: number }[]>;
  fetch(name: string, start: number, end: number): Promise<string>;
}

/** Where a reference's sequence is. `format` chooses the reader; add a format in `openSource`. */
export interface SourceSpec {
  readonly format: 'twobit';
  readonly url: string;
}

/** Reads `length` bytes at `offset` of a file: over HTTP (a Range request), or from memory in tests. */
export type ReadBytes = (offset: number, length: number) => Promise<Uint8Array>;

export function httpBytes(url: string): ReadBytes {
  return async (offset, length) => {
    const res = await fetch(url, { headers: { Range: `bytes=${offset}-${offset + length - 1}` } });
    if (!res.ok) throw new Error(`Could not read ${url}: ${res.status}`);
    return new Uint8Array(await res.arrayBuffer());
  };
}

export function openSource(spec: SourceSpec): SequenceSource {
  // (One format so far. A new one is a new case here and a reader like twoBitSource.)
  return twoBitSource(httpBytes(spec.url));
}

const TWOBIT_SIGNATURE = 0x1a412743;
const TWOBIT_LETTERS = 'TCAG';

interface TwoBitRecord {
  readonly length: number;
  /** Stretches of N: starts and sizes. */
  readonly nStarts: readonly number[];
  readonly nSizes: readonly number[];
  /** Where its packed letters begin in the file. */
  readonly dataAt: number;
}

/** A UCSC .2bit file: every sequence at two bits a base, with the stretches of N listed apart.
 * The header and index are read once; a stretch then costs one read of a quarter as many
 * bytes as it has letters. (Lower-case masking is not kept: letters come back upper case.) */
export function twoBitSource(read: ReadBytes): SequenceSource {
  let index: Promise<Map<string, number>> | null = null;
  const records = new Map<string, Promise<TwoBitRecord>>();
  let little = true;
  const view = (b: Uint8Array): DataView => new DataView(b.buffer, b.byteOffset, b.byteLength);

  const loadIndex = (): Promise<Map<string, number>> => (index ??= (async () => {
    const head = view(await read(0, 16));
    little = head.getUint32(0, true) === TWOBIT_SIGNATURE;
    if (!little && head.getUint32(0, false) !== TWOBIT_SIGNATURE) throw new Error('Not a 2bit file.');
    if (head.getUint32(4, little) !== 0) throw new Error('A 2bit file of a version this cannot read.');
    const count = head.getUint32(8, little);
    // Each entry: a length byte, the name, a 4-byte offset. Names are short; read generously, and more if need be.
    const offsets = new Map<string, number>();
    let at = 16;
    let buf: Uint8Array = new Uint8Array(0);
    let bufAt = at;
    for (let k = 0; k < count; k++) {
      if (at + 260 > bufAt + buf.length) {
        buf = await read(at, Math.max(4096, (count - k) * 24));
        bufAt = at;
      }
      const p = at - bufAt;
      const nameLen = buf[p]!;
      const name = new TextDecoder().decode(buf.subarray(p + 1, p + 1 + nameLen));
      offsets.set(name, view(buf).getUint32(p + 1 + nameLen, little));
      at += 1 + nameLen + 4;
    }
    return offsets;
  })());

  const loadRecord = (name: string): Promise<TwoBitRecord> => {
    let rec = records.get(name);
    if (!rec) {
      rec = (async () => {
        const at = (await loadIndex()).get(name);
        if (at === undefined) throw new Error(`No sequence named ${name} in this file.`);
        const first = view(await read(at, 8));
        const length = first.getUint32(0, little);
        const nCount = first.getUint32(4, little);
        const nBlock = view(await read(at + 8, nCount * 8 + 4));
        const nStarts: number[] = [];
        const nSizes: number[] = [];
        for (let k = 0; k < nCount; k++) {
          nStarts.push(nBlock.getUint32(k * 4, little));
          nSizes.push(nBlock.getUint32((nCount + k) * 4, little));
        }
        const maskCount = nBlock.getUint32(nCount * 8, little);
        return { length, nStarts, nSizes, dataAt: at + 8 + nCount * 8 + 4 + maskCount * 8 + 4 };
      })();
      records.set(name, rec);
    }
    return rec;
  };

  return {
    async list() {
      const names = [...(await loadIndex()).keys()];
      return Promise.all(names.map(async (name) => ({ name, length: (await loadRecord(name)).length })));
    },
    async fetch(name, start, end) {
      const rec = await loadRecord(name);
      const a = Math.max(0, Math.min(start, rec.length));
      const b = Math.max(a, Math.min(end, rec.length));
      if (b === a) return '';
      const firstByte = a >> 2;
      const bytes = await read(rec.dataAt + firstByte, ((b + 3) >> 2) - firstByte);
      const out = new Array<string>(b - a);
      for (let i = a; i < b; i++) out[i - a] = TWOBIT_LETTERS[(bytes[(i >> 2) - firstByte]! >> (6 - 2 * (i & 3))) & 3]!;
      rec.nStarts.forEach((s, k) => {
        for (let i = Math.max(a, s); i < Math.min(b, s + rec.nSizes[k]!); i++) out[i - a] = 'N';
      });
      return out.join('');
    },
  };
}

/** The letters the drawing has to hand for one sequence: kept in blocks, the blocks in view
 * fetched as they are asked for and the least lately used dropped. `get` never waits: it
 * gives N for what has not arrived and calls `arrived` when more has (to draw again). */
export class Windows {
  private readonly blocks = new Map<number, string | 'coming'>();
  constructor(
    private readonly source: SequenceSource,
    private readonly name: string,
    private readonly length: number,
    private readonly arrived: () => void = () => undefined,
    private readonly blockSize = 16_384,
    private readonly keep = 64,
  ) {}

  /** The letters of [start, end), N where not yet known; asks for whatever is missing. */
  get(start: number, end: number): string {
    const a = Math.max(0, start);
    const b = Math.min(this.length, end);
    let out = '';
    for (let k = Math.floor(a / this.blockSize); k * this.blockSize < b; k++) {
      const from = Math.max(a, k * this.blockSize);
      const to = Math.min(b, (k + 1) * this.blockSize);
      const block = this.blocks.get(k);
      if (typeof block === 'string' && block !== 'coming') {
        // (Asked for again: now the most lately used.)
        this.blocks.delete(k);
        this.blocks.set(k, block);
        out += block.slice(from - k * this.blockSize, to - k * this.blockSize);
      } else {
        if (block === undefined) this.want(k);
        out += 'N'.repeat(to - from);
      }
    }
    return out;
  }

  private want(k: number): void {
    this.blocks.set(k, 'coming');
    this.source.fetch(this.name, k * this.blockSize, Math.min(this.length, (k + 1) * this.blockSize)).then(
      (letters) => {
        this.blocks.set(k, letters);
        for (const [old, held] of this.blocks) {
          if (this.blocks.size <= this.keep) break;
          if (held !== 'coming' && old !== k) this.blocks.delete(old);
        }
        this.arrived();
      },
      () => this.blocks.delete(k), // (not arrived: it will be asked for again when next in view)
    );
  }
}
