// @vitest-environment happy-dom
// A returning player after an update: what was saved or shared under the previous rules version, read by the real replay
// store (IndexedDB) and the real replay parser (only WebGL and Phaser are faked).
import 'fake-indexeddb/auto';
import golden from '@fixtures/replays/random-vs-random.replay.json';
import { SIM_VERSION, type ReplayFile } from '@core/menu-index';
import { byIdAs as $ } from '@ui/typed-byid-testkit';
import { describe, expect, it, vi } from 'vitest';
import { createReplayStore } from '../platform/storage/replay-store';
import { h, phaserConfigMock, webglMock } from './replay-viewer-mocks-testkit';

vi.mock('../boot/webgl-check', () => webglMock());
vi.mock('../boot/phaser-config', () => phaserConfigMock());

import { flush } from './flow-kit';
import { encodeShareText, matchup } from './replay-share';
import { formatReplayClock, REPLAY_STATUS_ID } from './replay-viewer';
import { host, mount, useViewerHarness } from './replay-viewer-testkit';

useViewerHarness();

const stamped = (simVersion: number): ReplayFile => {
  const file = golden as unknown as ReplayFile;
  return { ...file, header: { ...file.header, simVersion } };
};
const REFUSED = `This replay is from a different version of the game, so it cannot be played (replay version ${String(SIM_VERSION - 1)}, game version ${String(SIM_VERSION)}).`;
const recent = (): HTMLButtonElement[] => [...host.querySelectorAll('button')].filter((b) => b.textContent.startsWith('#'));

describe('replays from before an update', () => {
  it('keeps a saved one, marks it in Recent and refuses it on click while the current one still plays', async () => {
    const store = createReplayStore(() => 1, 5, 'after-update');
    await store.add(stamped(SIM_VERSION - 1));
    await store.add(stamped(SIM_VERSION));
    mount({ replays: store });
    await vi.waitFor(() => { expect(recent()).toHaveLength(2); });
    const clock = formatReplayClock(golden.header.tickCount);
    const who = matchup(golden.header);
    expect(who).toContain(' vs ');
    expect(recent().map((b) => b.textContent)).toEqual([`#1 ${who} (${clock})`, `#2 ${who} (${clock}, older version)`]);

    recent()[1]?.click();
    await flush();
    expect($(REPLAY_STATUS_ID).textContent).toBe(REFUSED);
    expect(h.created).toHaveLength(0);
    expect(await store.list()).toHaveLength(2);

    recent()[0]?.click();
    await vi.waitFor(() => { expect(h.created).toHaveLength(1); });
  });

  it('refuses an old replay link with the same sentence', async () => {
    mount({ hash: () => `#replay?t=${encodeURIComponent(encodeShareText(JSON.stringify(stamped(SIM_VERSION - 1))))}` });
    await vi.waitFor(() => { expect($(REPLAY_STATUS_ID).textContent).toBe(REFUSED); });
    expect(h.created).toHaveLength(0);
  });
});
