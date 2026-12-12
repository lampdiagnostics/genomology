// Shaded balls for the atom view: one small canvas per colour, lit from the upper left with
// a soft highlight and a dark rim, so overlapping balls read as round bodies in depth.
// Drawn (never stretched) by the renderer.

import { css, parseColour, shade } from '../core/colour';
import type { SpriteSource } from '../core/render';

const SIZE = 72;

export function createSprites(): SpriteSource {
  const cache = new Map<string, HTMLCanvasElement>();
  return {
    ball(colour: string): CanvasImageSource {
      let c = cache.get(colour);
      if (c) return c;
      c = document.createElement('canvas');
      c.width = c.height = SIZE;
      const g = c.getContext('2d');
      if (g) {
        const base = parseColour(colour);
        const r = SIZE / 2;
        const grad = g.createRadialGradient(r * 0.62, r * 0.56, r * 0.05, r, r, r);
        grad.addColorStop(0, css(shade(base, 0.62)));
        grad.addColorStop(0.28, css(shade(base, 0.12)));
        grad.addColorStop(0.72, css(shade(base, -0.22)));
        grad.addColorStop(0.94, css(shade(base, -0.58)));
        grad.addColorStop(1, css(shade(base, -0.72)));
        g.fillStyle = grad;
        g.beginPath();
        g.arc(r, r, r - 0.5, 0, Math.PI * 2);
        g.fill();
      }
      if (cache.size > 2000) cache.clear();
      cache.set(colour, c);
      return c;
    },
  };
}
