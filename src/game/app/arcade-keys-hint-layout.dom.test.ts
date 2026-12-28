// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { canvasFraction } from '@ui/display-scale';
import { DISPLAY_SCALE } from '@core/menu-index';
import { LOGICAL_HEIGHT, LOGICAL_WIDTH } from '../boot/viewport';
import { BAR_Y } from '../hud/action-bar-layout';
import { HEADER_H, readoutTop } from '../hud/bar-groups';
import { hudBarRects } from '../hud/hud-bar-rects';
import { keysHint } from './arcade-keys-hint';

// Local Versus HUD layout at the logical 1280x720: where the key hint sits against the action bar and the top HUD bars
// (tests/e2e/arcade-local.spec.ts measured pixels in a browser; e2e-trophy-move-arcade-local-1223).

describe('local Versus key hint: text, floor and band', () => {
  it('lists both players in the compact words, including the tag keys and Player 2 on I J K L', () => {
    const [p1, p2] = [...keysHint().querySelectorAll('span')].map((s) => s.textContent);
    expect(p1).toMatch(/^Player 1: W A S D move, /);
    expect(p2).toBe('Player 2: I J K L move, U attack, O attack 2, Y dash, N guard, B super, . tag, , tag 2');
  });

  it('keeps the 14 px text floor and a dark backing plate', () => {
    const s = keysHint().style;
    expect(parseFloat(s.fontSize)).toBeGreaterThanOrEqual(14);
    expect(s.background).toMatch(/^rgba\(10, 10, 14, \.9\d?\)$/);
  });

  it('sits between the top HUD bars and the action bar: its two 14 px lines end 40% up the picture, over no bar', () => {
    const bottom = LOGICAL_HEIGHT - keysBottom(LOGICAL_WIDTH, LOGICAL_HEIGHT);
    expect(keysBottom(LOGICAL_WIDTH, LOGICAL_HEIGHT)).toBeCloseTo(0.4 * LOGICAL_HEIGHT);
    const top = bottom - (2 * 14 * 1.25 + 2 * 3); // two lines at line-height 1.25 plus the 3 px padding above and below
    expect(bottom).toBeLessThan(BAR_Y);
    const bars = hudBarRects(true).flatMap((side) => [side.life, side.super]);
    expect(bars.filter((r) => r !== null)).toHaveLength(4);
    for (const r of bars) if (r) expect(r.y + r.h, `bar ${JSON.stringify(r)}`).toBeLessThan(top);
  });
});

// The first-fight card (10-help-first-run.css) against both action bars and the key list above it.
const fsSpecifier: string = 'node:fs';
const read = async (path: string): Promise<string> => {
  const { readFileSync } = (await import(/* @vite-ignore */ fsSpecifier)) as { readFileSync: (p: string, encoding: 'utf8') => string };
  return readFileSync(path, 'utf8');
};
/** The main sheet is an import list: read each partial it names. */
async function cardCss(): Promise<string> {
  const names = [...(await read('src/ui/styles/main.css')).matchAll(/@import '\.\/([^']+)';/g)].map((m) => m[1] ?? '');
  return (await Promise.all(names.map((n) => read(`src/ui/styles/${n}`)))).join('\n');
}
/** Evaluates the CSS lengths these rules use (px, %, cqw, cqh, var, calc, min, max) inside a #game box of `w` x `h` (a `bottom` percentage is of its height). */
function cssPx(expr: string, w: number, h: number, vars: Readonly<Record<string, string>> = {}): number {
  const src = expr.replace(/var\((--[\w-]+)(?:,\s*([^()]+))?\)/g, (_, name: string, fallback?: string) => `(${String(cssPx(vars[name] ?? fallback ?? '', w, h, vars))}px)`);
  const tokens = src.match(/calc\(|min\(|max\(|\d*\.?\d+(?:px|cqw|cqh|%)?|[-+*/(),]/g) ?? [];
  expect(tokens.join(''), expr).toBe(src.replace(/\s+/g, '')); // nothing the evaluator would skip
  let i = 0;
  const unit: Record<string, number> = { px: 1, '%': h / 100, cqw: w / 100, cqh: h / 100 };
  const atom = (): number => {
    const t = tokens[i++] ?? '';
    if (t === 'min(' || t === 'max(') {
      const args = [sum()];
      while (tokens[i] === ',') { i++; args.push(sum()); }
      i++;
      return t === 'min(' ? Math.min(...args) : Math.max(...args);
    }
    if (t === '(' || t === 'calc(') { const v = sum(); i++; return v; }
    return parseFloat(t) * (unit[t.replace(/^[\d.]+/, '')] ?? 1);
  };
  const product = (): number => {
    let v = atom();
    while (tokens[i] === '*' || tokens[i] === '/') v = tokens[i++] === '*' ? v * atom() : v / atom();
    return v;
  };
  function sum(): number {
    let v = product();
    while (tokens[i] === '+' || tokens[i] === '-') v = tokens[i++] === '+' ? v + product() : v - product();
    return v;
  }
  return sum();
}

/** The key list's lift above the foot of a #game box. */
function keysBottom(w: number, h: number): number {
  const expr = /(?:^|;)\s*bottom:\s*([^;]+)/.exec(keysHint().getAttribute('style') ?? '')?.[1] ?? '';
  return cssPx(expr, w, h);
}

/** The `bottom` the first rule with exactly this selector gives, and the custom properties the card's base rule sets for it. */
async function cardBottom(selector: string): Promise<(w: number, h: number, published?: Readonly<Record<string, string>>) => number> {
  const css = (await cardCss()).replace(/\/\*[\s\S]*?\*\//g, '');
  const body = (sel: string): string => css.slice(css.indexOf(`\n${sel} {`)).split('}')[0] ?? '';
  const vars = Object.fromEntries([...body('.firstRunHint').matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((m) => [m[1] ?? '', m[2] ?? '']));
  const expr = /\sbottom:\s*([^;]+);/.exec(body(selector))?.[1] ?? '';
  return (w, h, published = {}) => cssPx(expr, w, h, { ...vars, ...published });
}

/** 1280x720 and 1920x1080 (16:9), 900x700 and 800x1000 (taller, bands above and below), 2200x800 (wider). */
const WINDOWS = [[1280, 720], [1920, 1080], [900, 700], [800, 1000], [2200, 800]] as const;
/** #game is the window times the Display Size fraction; Phaser fits a 16:9 picture (wider boxes only widen it) in its middle. */
const boxes = Object.values(DISPLAY_SCALE).flatMap((scale) =>
  WINDOWS.map(([vw, vh]) => {
    const w = vw * canvasFraction(scale);
    const h = vh * canvasFraction(scale);
    const picture = Math.min(h, (w * LOGICAL_HEIGHT) / LOGICAL_WIDTH);
    return { name: `${String(vw)}x${String(vh)} at ${String(scale)}`, w, h, picture, foot: (h - picture) / 2 };
  }),
);

describe('first-fight card stays off the action bars', () => {
  // The titles above the boxes (HERO, COMMON, TEAM) are HEADER_H tall on top of the bar.
  const titles = LOGICAL_HEIGHT - (BAR_Y + 1 - HEADER_H);

  it('sits just above the group titles of the picture in every window shape and Display Size', async () => {
    const bottom = await cardBottom('.firstRunHint');
    for (const b of boxes) {
      const gap = bottom(b.w, b.h) - b.foot - (titles / LOGICAL_HEIGHT) * b.picture;
      expect(gap, b.name).toBeGreaterThanOrEqual(0);
      expect(gap, b.name).toBeLessThanOrEqual(8);
    }
    expect(bottom(LOGICAL_WIDTH, LOGICAL_HEIGHT)).toBeCloseTo(0.132 * LOGICAL_HEIGHT + 4); // 1280x720 as before
  });

  it('sits above Player 2 bar in a two-player fight, and under the key list', async () => {
    const bottom = await cardBottom('.firstRunHint.firstRunTwo:not(.firstRunWait)');
    for (const b of boxes) {
      const card = bottom(b.w, b.h) - b.foot;
      expect(card, b.name).toBeGreaterThanOrEqual(((LOGICAL_HEIGHT - readoutTop(1)) / LOGICAL_HEIGHT) * b.picture);
      // The tallest card (block layout at 1920x1080, about 170 px there) is about 16 percent of the arena.
      expect(keysBottom(b.w, b.h) - b.foot, b.name).toBeGreaterThanOrEqual(card + 0.16 * b.picture - 8);
    }
  });

  it('lifts the key list to under the top HUD while the full two-player card shows in a tall window', async () => {
    const css = await cardCss();
    const rule = /@media \(min-height: 801px\) \{\s*@container game \(max-width: 1720px\) or \(max-height: 968px\) \{\s*#arcadeKeysHint:has\(~ \.firstRunTwo:not\(\.firstRunWait\)\) \{\s*top: ([^;]+) !important;\s*bottom: auto !important;/.exec(css);
    const top = rule?.[1] ?? '';
    const bottom = await cardBottom('.firstRunHint.firstRunTwo:not(.firstRunWait)');
    const hud = Math.max(...hudBarRects(true).flatMap((side) => [side.life, side.super]).map((r) => (r ? r.y + r.h : 0)));
    // A 1200x1000 window at the Smallest size: a 750x422 picture, a 192 px card and a key list wrapped to 72 px (measured on the PC).
    const [w, h, picture] = [750, 625, 421.875];
    const listTop = cssPx(top, w, h);
    expect(listTop - (h - picture) / 2).toBeGreaterThanOrEqual((hud / LOGICAL_HEIGHT) * picture);
    expect(listTop + 72).toBeLessThanOrEqual(h - bottom(w, h) - 192);
  });

  it('goes above a bar that has grown in a small picture, as the bar itself reports it', async () => {
    const bottom = await cardBottom('.firstRunHint');
    const two = await cardBottom('.firstRunHint.firstRunTwo:not(.firstRunWait)');
    // 800x1000 at the Smallest size: a 500x281 picture with 108 px of picture foot under the titles of a two-row bar.
    expect(bottom(500, 625, { '--bar-lift': '108px' })).toBeCloseTo((625 - 281.25) / 2 + 108 + 4);
    expect(two(500, 625, { '--mirror-lift': '113px' })).toBeCloseTo((625 - 281.25) / 2 + 113 + 8);
    // A bar at its normal size changes nothing.
    expect(bottom(1280, 720, { '--bar-lift': '95px' })).toBeCloseTo(0.132 * 720 + 4);
  });

  it('is the compact card in a small picture on a desktop window', async () => {
    const css = await cardCss();
    expect(css).toMatch(/@media \(min-height: 501px\) \{\s*@container game \(max-width: 700px\) \{\s*\.firstRunHint:not\(\.firstRunWait\) \{[^}]*font-size: 14px;/);
    // Tighter in the smallest pictures: at 500x281 the two-player card otherwise reaches 16 px into the top HUD (measured on the PC).
    expect(css).toMatch(/@container game \(max-width: 520px\) \{\s*\.firstRunHint:not\(\.firstRunWait\) \{\s*padding-block: 0\.15em;\s*line-height: 1\.2;/);
  });
});

// tips-card-small-windows-1228: pictures at 800x1000, 1000x500 and 900x450 showed the card over the fighters.
describe('first-fight card in small desktop windows', () => {
  /** The height of the two-player card under the picture, measured on the PC: compact in a 500px box, full at 800 and 960 wide. */
  const cardNeeds = (w: number): number => (w <= 700 ? 131 : w < 900 ? 218 : 171);

  /** The tall-window rule: whether a #game box matches its container condition, and the `top` it gives the card. */
  async function tallRule(): Promise<{ matches: (w: number, h: number) => boolean; top: (w: number, h: number) => number }> {
    const css = (await cardCss()).replace(/\/\*[\s\S]*?\*\//g, '');
    const rule = /@container game \(\(max-aspect-ratio: (\d+)\/(\d+)\) and \(min-height: (\d+)px\)\) or \(\(max-aspect-ratio: (\d+)\/(\d+)\) and \(min-height: (\d+)px\)\) \{\s*\.firstRunHint:not\(\.firstRunWait\),\s*\.firstRunHint\.firstRunTwo:not\(\.firstRunWait\) \{([^}]*)\}/.exec(css);
    expect(rule, 'the tall-window rule of the card').not.toBeNull();
    const n = (i: number): number => Number(rule?.[i]);
    const body = rule?.[7] ?? '';
    expect(body).toMatch(/bottom: auto;/);
    const base = css.slice(css.indexOf('\n.firstRunHint {')).split('}')[0] ?? '';
    const vars = Object.fromEntries([...base.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((m) => [m[1] ?? '', m[2] ?? '']));
    const top = /\stop: ([^;]+);/.exec(body)?.[1] ?? '';
    return {
      matches: (w, h) => (w / h <= n(1) / n(2) && h >= n(3)) || (w / h <= n(4) / n(5) && h >= n(6)),
      top: (w, h) => cssPx(top, w, h, vars),
    };
  }

  it('stands in the empty band under the arena in a tall window, clear of the picture and on screen', async () => {
    const rule = await tallRule();
    const more = ([[900, 1100], [960, 950], [960, 900]] as const).map(([w, h]) => ({ name: `${String(w)}x${String(h)}`, w, h, picture: (w * 9) / 16, foot: (h - (w * 9) / 16) / 2 }));
    for (const b of [...boxes.filter((x) => x.name.startsWith('800x1000 ')), ...more]) {
      expect(rule.matches(b.w, b.h), b.name).toBe(true);
      const top = rule.top(b.w, b.h);
      expect(top, b.name).toBeGreaterThanOrEqual(b.foot + b.picture);
      expect(top + cardNeeds(b.w), b.name).toBeLessThanOrEqual(b.h);
    }
  });

  it('stays in the picture where there is no room under it', async () => {
    const rule = await tallRule();
    for (const [w, h] of [[1280, 720], [1920, 1080], [900, 700], [1000, 500], [900, 450], [2200, 800], [1200, 1000]] as const) {
      expect(rule.matches(w, h), `${String(w)}x${String(h)}`).toBe(false);
    }
  });

  it('keeps its place just above the action bar in a window 500px tall or less, and takes one row where it fits', async () => {
    const css = (await cardCss()).replace(/\/\*[\s\S]*?\*\//g, '');
    const short = [...css.matchAll(/@media \(max-height: 500px\) \{((?:[^{}]|\{(?:[^{}]|\{[^{}]*\})*\})*)\}/g)].map((m) => m[1] ?? '').filter((b) => b.includes('.firstRunHint'));
    expect(short.length).toBeGreaterThan(0);
    for (const b of short) expect(b, 'no own height for the card').not.toMatch(/\sbottom:/);
    expect(short.join('')).toMatch(/@container game \(min-width: 701px\) \{\s*\.firstRunHint:not\(\.firstRunWait\) \{\s*grid-template-columns: auto 1fr auto;/);
  });
});
