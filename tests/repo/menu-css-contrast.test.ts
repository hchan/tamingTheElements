import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// WCAG AA (4.5:1) for text colour tokens declared as CSS custom properties in the main-menu, Versus and Help stylesheets.
// Pairs are the declared text/background relationships in the CSS (menu-controls hover, .readyTo* buttons, heading on --color-bg, ...).
const BASE = readFileSync('src/ui/styles/main/01-base.css', 'utf8');
const VERSUS = readFileSync('src/ui/styles/main/06-versus-picker.css', 'utf8');
const HELP = [
  'src/ui/styles/help.css',
  'src/ui/styles/main/09-help-first-run.css',
  'src/ui/styles/main/12-short-window-help.css',
].map((f) => readFileSync(f, 'utf8')).join('\n');

type Rgb = [number, number, number];
const NAMED: Record<string, string> = { red: '#ff0000', green: '#008000', gold: '#ffd700', white: '#ffffff', black: '#000000' };

function parseHex(v: string): Rgb | null {
  const raw = NAMED[v] ?? v;
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(raw);
  if (!m) return null;
  let h = m[1] as string;
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as Rgb;
}
function lum([r, g, b]: Rgb): number {
  const f = (c: number): number => { const s = c / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}
function ratio(a: Rgb, b: Rgb): number {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}
/** Custom properties of the block opened by `selector {`. */
function tokens(css: string, selector: string): Record<string, string> {
  const start = css.indexOf(selector + ' {');
  if (start < 0) throw new Error(`selector not found: ${selector}`);
  const body = css.slice(css.indexOf('{', start) + 1, css.indexOf('}', start));
  const out: Record<string, string> = {};
  for (const m of body.matchAll(/(--[a-z0-9-]+):\s*([^;]+);/g)) out[m[1] as string] = (m[2] as string).trim();
  return out;
}

const normal = { ...tokens(BASE, ':root'), ...tokens(VERSUS, '#menu #arcadePick') };
const high = { ...normal, ...tokens(BASE, "html[data-high-contrast='true']") };

/** Text colour over background token, checked in both schemes. */
const PAIRS: [fg: string, bg: string][] = [
  ['--color-fg', '--color-bg'],
  ['--color-heading', '--color-bg'],
  ['--color-focus', '--color-bg'],
  ['--color-hover-fg', '--color-hover-bg'],
  ['--color-fire', '--color-bg'],
  ['--color-water', '--color-bg'],
  ['--color-earth', '--color-bg'],
  ['--color-air', '--color-bg'],
  ['--color-gold', '--color-bg'],
  ['--color-fg', '--color-ready'],
  ['--color-fg', '--color-ready-hover'],
  ['--vs-p1', '--color-bg'],
  ['--vs-p2', '--color-bg'],
];
/** Pairs that cannot be resolved statically (image or translucent backdrops, alpha values). */
const SKIP = [
  'help.css text over the help backdrop (image + overlay, see help-backdrop.css)',
  'text over .menuBackdrop layers (fixed image layers)',
  'rgba()/color-mix() values with alpha (no opaque backdrop to composite on)',
];
/** Known sub-AA pairs (see ideas/brainstorm/menu-css-contrast-failures.md); pinned so a fix must delete the entry. */
const KNOWN_FAIL = new Set<string>([
  'normal:--color-earth/--color-bg',
  'high:--color-earth/--color-bg',
  'normal:--color-fg/--color-ready-hover',
]);

describe('menu CSS text contrast (WCAG AA 4.5:1)', () => {
  it('has a documented skip list and finds help stylesheet content', () => {
    expect(SKIP.length).toBeGreaterThan(0);
    expect(HELP.length).toBeGreaterThan(0);
  });
  for (const [scheme, t] of [['normal', normal], ['high', high]] as const) {
    for (const [fg, bg] of PAIRS) {
      const key = `${scheme}:${fg}/${bg}`;
      it(`${key}${KNOWN_FAIL.has(key) ? ' (known sub-AA)' : ''}`, () => {
        const a = parseHex(t[fg] ?? '');
        const b = parseHex(t[bg] ?? '');
        expect(a, `${fg} unresolved`).not.toBeNull();
        expect(b, `${bg} unresolved`).not.toBeNull();
        const r = ratio(a as Rgb, b as Rgb);
        if (KNOWN_FAIL.has(key)) expect(r, `${key} now passes: remove from KNOWN_FAIL`).toBeLessThan(4.5);
        else expect(r, `${key} = ${r.toFixed(2)}`).toBeGreaterThanOrEqual(4.5);
      });
    }
  }
});
