// @vitest-environment happy-dom
// A saved replay whose length or date is damaged still gets a list label without "NaN" or the like.
import { describe, expect, it, vi } from 'vitest';
import { SIM_VERSION } from '@core/menu-index';
import type { ReplayStore } from '../platform/storage/replay-store';
import { lazyIndexMock, phaserConfigMock, webglMock } from './replay-viewer-mocks-testkit';

vi.mock('../boot/webgl-check', () => webglMock());
vi.mock('../boot/phaser-config', () => phaserConfigMock());
vi.mock('@core/lazy-index', () => lazyIndexMock());

import { flush } from './flow-kit';
import { host, mount, useViewerHarness } from './replay-viewer-testkit';
import { ghostReplayLabel } from './training-panel-model';

useViewerHarness();

describe('damaged saved replay labels', () => {
  it('leaves an unreadable length out of the recent list', async () => {
    const list = () => Promise.resolve([undefined, 'long', null, {}, -5, 1e308, 1.5].map((tickCount) => ({ replay: { header: { simVersion: SIM_VERSION, tickCount } } })));
    mount({ replays: { list } as unknown as ReplayStore });
    await flush();
    const labels = [...host.querySelectorAll('button')].map((b) => b.textContent).filter((t) => t.startsWith('#'));
    expect(labels).toEqual(['#1', '#2', '#3', '#4', '#5', '#6', '#7']);
  });

  it('leaves an impossible save date out of the Training ghost row', () => {
    expect(ghostReplayLabel([{ id: 1, savedAt: 1e300 }], 1)).toBe('Newest');
    expect(ghostReplayLabel([{ id: 1, savedAt: -1e300, mark: 'older version' }], 1)).toBe('Newest (older version)');
  });
});
