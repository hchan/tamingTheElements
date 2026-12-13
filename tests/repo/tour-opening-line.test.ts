import { describe, expect, it } from 'vitest';

// The tool imports src/game (DOM code); load it with a non-literal specifier as tour-opening-damage.test.ts does.
interface Tool {
  openingLine: (player: string, rush: boolean, rows: readonly { seed: number; damage: number }[]) => string;
}
const toolPath = '../../tools/sim/tour-opening-damage';
const load = async (): Promise<Tool> => (await import(/* @vite-ignore */ toolPath)) as Tool;

describe('openingLine', () => {
  it('formats player, rush, summary JSON and the per-seed damages', async () => {
    const rows = [
      { seed: 1, damage: 3 },
      { seed: 2, damage: 4 },
      { seed: 3, damage: 4 },
    ];
    expect((await load()).openingLine('idle', true, rows)).toBe('idle rush=true {"min":3,"max":4,"mean":3.7} 3 4 4');
  });

  it('throws on empty rows', async () => {
    const { openingLine } = await load();
    expect(() => openingLine('idle', false, [])).toThrow('summarize: no rows');
  });
});
