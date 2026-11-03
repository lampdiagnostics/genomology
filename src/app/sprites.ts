// Shaded balls for the atom view: one small canvas per colour, lit from the upper left,
// drawn (and stretched with the width and height zoom) by the renderer.

import { css, parseColour, shade } from '../core/colour';
import type { SpriteSource } from '../core/render';

const SIZE = 48;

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
        const grad = g.createRadialGradient(r * 0.68, r * 0.62, r * 0.08, r, r, r);
        grad.addColorStop(0, css(shade(base, 0.55)));
        grad.addColorStop(0.45, css(base));
        grad.addColorStop(1, css(shade(base, -0.45)));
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
