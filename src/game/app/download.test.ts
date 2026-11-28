import { describe, expect, it } from 'vitest';
import type { ReplayFile } from '@core/menu-index';
import { replayFilename } from './download';

const replay = (seed: number, tickCount: number): ReplayFile => ({ header: { seed, tickCount } }) as unknown as ReplayFile;

describe('replayFilename', () => {
  it('joins seed and tick count into the .replay.json name', () => {
    expect(replayFilename(replay(1234, 5000))).toBe('tte-1234-5000.replay.json');
  });

  it('prints zero and negative seeds as plain numbers', () => {
    expect(replayFilename(replay(0, 0))).toBe('tte-0-0.replay.json');
    expect(replayFilename(replay(-7, 12))).toBe('tte--7-12.replay.json');
  });
});
