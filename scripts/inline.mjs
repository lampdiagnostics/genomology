// Inline the built page's script and stylesheet into one self-contained HTML file.
// Usage: node scripts/inline.mjs dist/index.html dist/genomology.html
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const [src, out] = process.argv.slice(2);
const dir = dirname(src);
let html = readFileSync(src, 'utf8');
html = html.replace(/<script type="module" crossorigin src="([^"]+)"><\/script>/g, (_, p) =>
  `<script type="module">${readFileSync(join(dir, p), 'utf8').replace(/<\/script/g, '<\\/script')}</script>`);
html = html.replace(/<link rel="stylesheet" crossorigin href="([^"]+)">/g, (_, p) => `<style>${readFileSync(join(dir, p), 'utf8')}</style>`);
// The script needs the page's #root, so run it after the body has loaded.
const scripts = [];
html = html.replace(/<script type="module">[\s\S]*?<\/script>/g, (m) => (scripts.push(m), ''));
// (a function, so that $ sequences in the script are not read as replacement patterns)
html = html.replace('</body>', () => `${scripts.join('\n')}\n</body>`);
writeFileSync(out, html);
console.log(`${out}: ${(html.length / 1024).toFixed(0)} KB`);
