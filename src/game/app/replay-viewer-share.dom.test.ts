import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReplayFile } from '@core/menu-index';
import { decodeShareText, readShareLink } from '@game/app/replay-share';
import { NO_REPLAY, buildShare, wireCopyText } from '@game/app/replay-viewer-share';

const serialized = vi.hoisted(() => ({ json: '' }));
vi.mock('@core/lazy-index', () => ({
  serializeReplay: () => {
    if (serialized.json === '') throw new Error('bad replay');
    return serialized.json;
  },
}));

const writeText = vi.fn<(text: string) => Promise<void>>(() => Promise.resolve());

function setup(replay: boolean) {
  const parts = buildShare();
  document.body.append(parts.share);
  const status = { textContent: '' as string | null };
  wireCopyText(parts, status, { replay: replay ? ({} as ReplayFile) : undefined });
  return { ...parts, status };
}
const settled = (status: { textContent: string | null }, text: string) => vi.waitFor(() => { expect(status.textContent).toBe(text); });
const tooLong = JSON.stringify({ pad: 'x'.repeat(9000) });

describe('replay copy buttons', () => {
  beforeEach(() => {
    serialized.json = '{"a":1}';
    writeText.mockClear();
    writeText.mockImplementation(() => Promise.resolve());
    vi.stubGlobal('navigator', { clipboard: { writeText } });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
  });

  it('asks for a replay first and copies nothing', () => {
    const s = setup(false);
    s.copyBtn.click();
    expect(s.status.textContent).toBe(NO_REPLAY);
    expect(writeText).not.toHaveBeenCalled();
  });

  it('copies text and links that read back as the same replay', async () => {
    const s = setup(true);
    s.copyBtn.click();
    await settled(s.status, 'Replay text copied.');
    expect(decodeShareText(writeText.mock.calls[0]?.[0] ?? '')).toEqual({ ok: true, json: serialized.json });
    s.linkBtn.click();
    await settled(s.status, 'Replay link copied.');
    expect(readShareLink(new URL(writeText.mock.calls[1]?.[0] ?? '').hash)).toEqual({ ok: true, json: serialized.json });
  });

  it('copies the text when the replay is too long for a link', async () => {
    serialized.json = tooLong;
    const s = setup(true);
    s.linkBtn.click();
    await settled(s.status, 'Replay too long for a link; replay text copied.');
    expect(decodeShareText(writeText.mock.calls[0]?.[0] ?? '')).toEqual({ ok: true, json: tooLong });
  });

  it('leaves the text selected when the clipboard refuses', async () => {
    writeText.mockImplementation(() => Promise.reject(new Error('NotAllowedError')));
    const s = setup(true);
    s.copyBtn.click();
    await settled(s.status, 'Copy the selected replay text.');
    expect(decodeShareText(s.paste.value)).toEqual({ ok: true, json: serialized.json });
    expect(s.paste.value.slice(s.paste.selectionStart, s.paste.selectionEnd)).toBe(s.paste.value);
    serialized.json = tooLong;
    s.linkBtn.click();
    await settled(s.status, 'Replay too long for a link. Copy the selected replay text.');
  });

  it('says so in plain words when the replay cannot be written out', async () => {
    serialized.json = '';
    const s = setup(true);
    s.copyBtn.click();
    await settled(s.status, 'Could not copy the replay. Try again.');
    expect(writeText).not.toHaveBeenCalled();
  });
});
