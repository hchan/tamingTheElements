// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { byIdAs as $ } from '@ui/typed-byid-testkit';
import { NO_FILE_BY_PAD } from '@ui/file-choice';
import { lazyIndexMock, phaserConfigMock, webglMock } from './replay-viewer-mocks-testkit';

vi.mock('../boot/webgl-check', () => webglMock());
vi.mock('../boot/phaser-config', () => phaserConfigMock());
vi.mock('@core/lazy-index', () => lazyIndexMock());

import { REPLAY_STATUS_ID } from './replay-viewer';
import { mount, useViewerHarness } from './replay-viewer-testkit';

useViewerHarness();
afterEach(() => {
  Reflect.deleteProperty(navigator, 'userActivation');
});

describe('replay viewer: the file chooser by pad', () => {
  it('says why A on the file control opens nothing', () => {
    Object.defineProperty(navigator, 'userActivation', { configurable: true, value: { isActive: false } });
    mount();
    // What the pad's A does (ui/pad-nav): a scripted click, with no user activation.
    $('replayFile').click();
    expect($(REPLAY_STATUS_ID).textContent).toBe(NO_FILE_BY_PAD);
  });
});
