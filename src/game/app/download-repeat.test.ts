import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReplayFile } from '@core/menu-index';
import { downloadReplay } from './download';

const download = vi.hoisted(() => vi.fn());
vi.mock('../platform/object-url', () => ({ downloadText: download }));
vi.mock('@core/lazy-index', () => ({ serializeReplay: () => '{}' }));

const replay = { header: { seed: 1, tickCount: 2 } } as ReplayFile;

describe('Download replay pressed again before the file is ready', () => {
  beforeEach(() => {
    download.mockClear();
  });

  it('downloads once, and again on a later press', async () => {
    await Promise.all([downloadReplay(replay), downloadReplay(replay), downloadReplay(replay)]);
    expect(download).toHaveBeenCalledTimes(1);
    await downloadReplay(replay);
    expect(download).toHaveBeenCalledTimes(2);
  });

  it('a failed download can be tried again', async () => {
    download.mockImplementationOnce(() => {
      throw new Error('blocked');
    });
    await expect(downloadReplay(replay)).rejects.toThrow('blocked');
    await downloadReplay(replay);
    expect(download).toHaveBeenCalledTimes(2);
  });
});
