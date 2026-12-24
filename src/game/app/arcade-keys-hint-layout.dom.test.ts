// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { LOGICAL_HEIGHT } from '../boot/viewport';
import { BAR_Y } from '../hud/action-bar-layout';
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

  it('sits between the top HUD bars and the action bar: its two 14 px lines end 34% above the bottom, over no bar', () => {
    const s = keysHint().style;
    expect(s.bottom).toBe('34%');
    const bottom = LOGICAL_HEIGHT * (1 - 0.34);
    const top = bottom - (2 * 14 * 1.25 + 2 * 3); // two lines at line-height 1.25 plus the 3 px padding above and below
    expect(bottom).toBeLessThan(BAR_Y);
    const bars = hudBarRects(true).flatMap((side) => [side.life, side.super]);
    expect(bars.filter((r) => r !== null)).toHaveLength(4);
    for (const r of bars) if (r) expect(r.y + r.h, `bar ${JSON.stringify(r)}`).toBeLessThan(top);
  });
});
