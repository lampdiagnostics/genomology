// Colour helpers (no DOM).

export type RGBA = readonly [number, number, number, number];

export function parseColour(c: string): RGBA {
  if (c.startsWith('#') && c.length === 7) {
    return [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16), 1];
  }
  const m = /rgba?\(([^)]*)\)/.exec(c);
  if (m && m[1]) {
    const p = m[1].split(',').map((s) => parseFloat(s));
    return [p[0] ?? 0, p[1] ?? 0, p[2] ?? 0, p[3] ?? 1];
  }
  return [128, 128, 128, 1];
}

export function css(c: RGBA, alpha = 1): string {
  return `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${+(c[3] * alpha).toFixed(3)})`;
}

/** a + (b − a)·t, per channel. */
export function mix(a: RGBA, b: RGBA, t: number): RGBA {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, a[3] + (b[3] - a[3]) * t];
}

/** Lighten (k > 0, toward white) or darken (k < 0, toward black). */
export function shade(c: RGBA, k: number): RGBA {
  return k >= 0 ? mix(c, [255, 255, 255, c[3]], k) : mix(c, [0, 0, 0, c[3]], -k);
}

/** Average of colours weighted by counts (in linear light, so mixes stay bright). */
export function weighted(colours: readonly RGBA[], weights: readonly number[]): RGBA {
  let r = 0, g = 0, b = 0, w = 0;
  colours.forEach((c, k) => {
    const x = weights[k] ?? 0;
    r += x * c[0] * c[0];
    g += x * c[1] * c[1];
    b += x * c[2] * c[2];
    w += x;
  });
  if (w === 0) return [128, 128, 128, 1];
  return [Math.sqrt(r / w), Math.sqrt(g / w), Math.sqrt(b / w), 1];
}

export function smoothstep(e0: number, e1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}
