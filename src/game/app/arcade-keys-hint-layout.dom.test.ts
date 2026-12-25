// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { LOGICAL_HEIGHT } from '../boot/viewport';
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

  it('sits between the top HUD bars and the action bar: its two 14 px lines end 40% above the bottom, over no bar', () => {
    const s = keysHint().style;
    expect(s.bottom).toBe('40%');
    const bottom = LOGICAL_HEIGHT * (1 - 0.4);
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
/** The `bottom: calc(N% + Mpx)` of a rule, in logical px above the foot of the 720 high arena. */
const lift = (css: string, rule: RegExp): number => {
  const m = rule.exec(css);
  return (Number(m?.[1] ?? 0) / 100) * LOGICAL_HEIGHT + Number(m?.[2] ?? 0);
};

describe('first-fight card stays off the action bars', () => {
  // The titles above the boxes (HERO, COMMON, TEAM) are HEADER_H tall on top of the bar.
  const titles = LOGICAL_HEIGHT - (BAR_Y + 1 - HEADER_H);

  it('clears the group titles in a tall window and in the 720p strip', async () => {
    const css = await cardCss();
    expect(lift(css, /\n\.firstRunHint \{[^}]*?bottom: calc\(([\d.]+)% \+ (\d+)px\)/)).toBeGreaterThanOrEqual(titles);
    expect(lift(css, /max-height: 800px\) \{\s*\.firstRunHint:not\(\.firstRunWait\) \{[^}]*?bottom: calc\(([\d.]+)% \+ (\d+)px\)/)).toBeGreaterThanOrEqual(titles);
  });

  it('sits above Player 2 bar in a two-player fight, and under the key list', async () => {
    const card = lift(await cardCss(), /\n\.firstRunHint\.firstRunTwo:not\(\.firstRunWait\) \{[^}]*?bottom: calc\(([\d.]+)% \+ (\d+)px\)/);
    expect(card).toBeGreaterThanOrEqual(LOGICAL_HEIGHT - readoutTop(1));
    // The tallest card (block layout at 1920x1080, about 170 px there) is about 16 percent of the arena.
    const keysBottom = (parseFloat(keysHint().style.bottom) / 100) * LOGICAL_HEIGHT;
    expect(keysBottom).toBeGreaterThanOrEqual(card + 0.16 * LOGICAL_HEIGHT);
  });
});
