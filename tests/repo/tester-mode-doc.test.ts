import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const doc = readFileSync('docs/TESTER-MODE.md', 'utf8');
const TICKS_PER_SECOND = 50;

/** First capture group of `re` in `text` as a number; throws when it does not match. */
const num = (re: RegExp, text: string, what: string): number => {
  const m = re.exec(text);
  if (!m?.[1]) throw new Error(`${what}: no match for ${String(re)}`);
  return Number(m[1]);
};

// Source text is read instead of imported: importing the HUD module would pull in DOM/Phaser.
const chapters = readFileSync('src/core/data/chapters.ts', 'utf8');
const actionBar = readFileSync('src/game/hud/action-bar.ts', 'utf8');

describe('docs/TESTER-MODE.md matches the game', () => {
  it('uses Snag wording, not "Capture unlocked"', () => {
    expect(doc).not.toMatch(/Capture unlocked/);
    expect(doc).toMatch(/Snag unlocked!/);
  });

  it('swap cooldown seconds equal SWAP_COOLDOWN_TICKS / 50', () => {
    const docSeconds = num(/normal (\d+) second cooldown/, doc, 'doc swap cooldown');
    const ms = num(/export const SWAP_COOLDOWN_TICKS = msToTicks\((\d+)\)/, chapters, 'SWAP_COOLDOWN_TICKS');
    expect(docSeconds).toBe(ms / 1000);
  });

  it('notice seconds equal CAPTURE_NOTICE_TICKS / 50', () => {
    const docSeconds = num(/"Snag unlocked![^"]*" for (\d+) seconds/, doc, 'doc notice duration');
    const ticks = num(/export const CAPTURE_NOTICE_TICKS = (\d+)/, actionBar, 'CAPTURE_NOTICE_TICKS');
    expect(docSeconds).toBe(ticks / TICKS_PER_SECOND);
  });
});
