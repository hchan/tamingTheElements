// @vitest-environment happy-dom
// Phaser can refuse to start after detectWebgl passed: the replay viewer must not blame the replay file for it.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { byIdAs as $ } from '@ui/typed-byid-testkit';
import { h, lazyIndexMock, webglMock } from './replay-viewer-mocks-testkit';

vi.mock('../boot/webgl-check', () => webglMock());
vi.mock('../boot/phaser-config', () => ({
  createGame: () => { throw new Error('Framebuffer status: Incomplete Attachment'); },
}));
vi.mock('@core/lazy-index', () => lazyIndexMock());

import { REPLAY_STATUS_ID } from './replay-viewer';
import { chooseFile, host, mount, replayOf, useViewerHarness } from './replay-viewer-testkit';

useViewerHarness();

describe('replay viewer when the game cannot start', () => {
  const logged = vi.fn();
  beforeEach(() => {
    logged.mockClear();
    vi.spyOn(console, 'error').mockImplementation(logged);
  });
  afterEach(() => { vi.restoreAllMocks(); });

  it('says the replay could not start, not that the file is bad, and leaves no empty game box', async () => {
    mount();
    await chooseFile(JSON.stringify(replayOf()));
    await vi.waitFor(() => { expect($(REPLAY_STATUS_ID).textContent).toBe('The replay could not start. Reload the page and try again.'); });
    expect(host.querySelector('#game')).toBeNull();
    expect(logged).toHaveBeenCalledTimes(1);
    expect(h.created).toHaveLength(0);
  });
});
