// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { byIdAs as $ } from '@ui/typed-byid-testkit';
import { lazyIndexMock, phaserConfigMock, webglMock, h } from './replay-viewer-mocks-testkit';

vi.mock('../boot/webgl-check', () => webglMock());
vi.mock('../boot/phaser-config', () => phaserConfigMock());
vi.mock('@core/lazy-index', () => lazyIndexMock());

import { flush } from './flow-kit';
import { REPLAY_STATUS_ID } from './replay-viewer';
import { MAX_REPLAY_BYTES, REPLAY_TOO_BIG, SHARE_PREFIX, decodeShareText, readShareLink } from './replay-share';
import { mount, useViewerHarness } from './replay-viewer-testkit';

useViewerHarness();

const HUGE_TEXT = 'A'.repeat(Math.ceil(MAX_REPLAY_BYTES / 3) * 4 + 2000);

describe('a replay far bigger than any fight', () => {
  it('as a file is refused without being read', async () => {
    mount();
    const file = new File(['{}'], 'x.replay.json');
    const text = vi.fn(() => Promise.resolve('{}'));
    Object.defineProperties(file, { size: { value: MAX_REPLAY_BYTES + 1 }, text: { value: text } });
    const input = $<HTMLInputElement>('replayFile');
    Object.defineProperty(input, 'files', { value: [file], configurable: true });
    input.dispatchEvent(new Event('change'));
    await flush();
    expect(text).not.toHaveBeenCalled();
    expect($(REPLAY_STATUS_ID).textContent).toBe(REPLAY_TOO_BIG);
    expect(h.created).toHaveLength(0);
  });

  it('as pasted text or a share link is refused before it is decoded', () => {
    const refused = { ok: false, message: REPLAY_TOO_BIG };
    expect(decodeShareText(SHARE_PREFIX + HUGE_TEXT)).toEqual(refused);
    expect(decodeShareText(`{"a":"${HUGE_TEXT}"}`)).toEqual(refused);
    expect(readShareLink(`#replay?t=${SHARE_PREFIX}${HUGE_TEXT}`)).toEqual(refused);
  });

  it('leaves room for the longest replay the format allows', () => {
    // Two hours at 50 ticks a second, both sides changing their 18-bit command on every tick, plus the hashes.
    const ticks = 50 * 60 * 120;
    const longest = 2 * ticks * '262143,1,'.length + (ticks / 50) * '4294967295,'.length;
    expect(MAX_REPLAY_BYTES).toBeGreaterThan(4 * longest);
  });
});
