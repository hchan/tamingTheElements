import { describe, expect, it } from 'vitest';
import { summarize as summarizeDirect } from '../../tools/sim/tour-opening-damage-summarize';

// tools/sim/tour-opening-damage.ts imports src/game (DOM code). The tests/ tsconfig project has no DOM lib, so the
// module is loaded with a non-literal specifier: vitest resolves it at run time and `tsc -b` does not follow it.
type Player = 'idle' | 'easy-bot' | 'normal-bot';
interface Row {
  readonly seed: number;
  readonly damage: number;
}
interface Tool {
  openingDamage: (seed: number, player: Player, rush: boolean, seconds?: number, hero?: readonly string[]) => Row;
  summarize: typeof summarizeDirect;
}
const toolPath = '../../tools/sim/tour-opening-damage';
const load = async (): Promise<Tool> => (await import(/* @vite-ignore */ toolPath)) as Tool;

describe('tools/sim/tour-opening-damage', () => {
  it('re-exports summarize from the summarize module', async () => {
    expect((await load()).summarize).toBe(summarizeDirect);
  });

  it('is deterministic for the same seed and settings', async () => {
    const { openingDamage } = await load();
    expect(openingDamage(1, 'idle', false, 1)).toEqual(openingDamage(1, 'idle', false, 1));
  });

  it('returns the run seed and a non-negative integer damage', async () => {
    const r = (await load()).openingDamage(3, 'idle', false, 1);
    expect(r.seed).toBe(3);
    expect(Number.isInteger(r.damage)).toBe(true);
    expect(r.damage).toBeGreaterThanOrEqual(0);
  });

  it.each(['idle', 'easy-bot', 'normal-bot'] as const)('runs the %s player with and without the rush', async (player) => {
    const { openingDamage } = await load();
    for (const rush of [false, true]) {
      const r = openingDamage(1, player, rush, 1);
      expect(r.seed).toBe(1);
      expect(Number.isFinite(r.damage)).toBe(true);
    }
  });

  it('accepts a custom three-hero roster and rejects any other size', async () => {
    const { openingDamage } = await load();
    expect(openingDamage(1, 'idle', false, 1, ['curomo', 'fiara', 'rokcore']).damage).toBeGreaterThanOrEqual(0);
    expect(() => openingDamage(1, 'idle', false, 1, ['fiara'])).toThrow(RangeError);
  });

  it('feeds summarize with real rows', async () => {
    const { openingDamage, summarize } = await load();
    const s = summarize([1, 2].map((n) => openingDamage(n, 'idle', false, 1)));
    expect(s.min).toBeLessThanOrEqual(s.mean);
    expect(s.mean).toBeLessThanOrEqual(s.max);
  });
});
