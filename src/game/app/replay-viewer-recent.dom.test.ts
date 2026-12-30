// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SIM_VERSION } from '@core/menu-index';
import type { ReplayStore } from '../platform/storage/replay-store';
import { byIdAs as $ } from '@ui/typed-byid-testkit';
import { h, lazyIndexMock, phaserConfigMock, webglMock } from './replay-viewer-mocks-testkit';

vi.mock('../boot/webgl-check', () => webglMock());
vi.mock('../boot/phaser-config', () => phaserConfigMock());
vi.mock('@core/lazy-index', () => lazyIndexMock());

import { REPLAY_STATUS_ID } from './replay-viewer';
import { MAX_LINK_LENGTH, SHARE_PREFIX, encodeShareText } from './replay-share';
import { flush } from './flow-kit';
import { chooseFile, host, mount, nextMacrotask, replayOf, useViewerHarness } from './replay-viewer-testkit';

useViewerHarness();

describe('replay viewer screen', () => {
  it('lists recent playtests and opens one on click', async () => {
    const list = vi.fn(() => Promise.resolve([{ replay: replayOf(SIM_VERSION, 40) }, { replay: replayOf(SIM_VERSION, 80) }]));
    mount({ replays: { list } as unknown as ReplayStore });
    await flush();
    const buttons = [...host.querySelectorAll('button')].filter((b) => b.textContent.startsWith('#'));
    expect(buttons.map((b) => b.textContent)).toEqual(['#1 (0:00)', '#2 (0:01)']);
    buttons[1]?.click();
    await flush();
    expect(h.created).toHaveLength(1);
    expect((h.created[0]?.launch.playback?.replay.header as { tickCount: number }).tickCount).toBe(80);
  });

  it('marks replays from another version before the click', async () => {
    const list = () => Promise.resolve([{ replay: replayOf(SIM_VERSION - 1, 40) }, { replay: replayOf(SIM_VERSION, 80) }, { replay: replayOf(SIM_VERSION + 1, 90) }]);
    mount({ replays: { list } as unknown as ReplayStore });
    await flush();
    const buttons = [...host.querySelectorAll('button')].filter((b) => b.textContent.startsWith('#'));
    expect(buttons.map((b) => b.textContent)).toEqual(['#1 (0:00, older version)', '#2 (0:01)', '#3 (0:01, newer version)']);
  });

  it('names the fighters on both sides, so two fights of one length read apart', async () => {
    const fight = (p1: string[], p2: string[], simVersion: number = SIM_VERSION) => ({
      replay: { header: { simVersion, tickCount: 100, setup: { p1: p1.map((character) => ({ character })), p2: p2.map((character) => ({ character })) } } },
    });
    const list = () => Promise.resolve([
      fight(['fiara'], ['pax']),
      fight(['fiara', 'treenoc', 'eternal-void'], ['rokcore', 'echo', 'lavax'], SIM_VERSION - 1),
      { replay: { header: { simVersion: SIM_VERSION, tickCount: 100, setup: { p1: [null], p2: 'damaged' } } } },
    ]);
    mount({ replays: { list } as unknown as ReplayStore });
    await flush();
    const group = host.querySelector('[role="group"][aria-label="Recent replays"]');
    expect(group?.classList.contains('replayRecent')).toBe(true);
    expect([...(group?.querySelectorAll('button') ?? [])].map((b) => b.textContent)).toEqual([
      '#1 Fiara vs Pax (0:02)',
      '#2 Fiara, Treenoc, Eternal Void vs Rokcore, Echo, Lavax (0:02, older version)',
      '#3 (0:02)',
    ]);
  });

  it('does not offer a fight saved with Cheats on, which it would only refuse', async () => {
    const cheat = { header: { ...replayOf(SIM_VERSION, 40).header, cheats: true } };
    const list = () => Promise.resolve([{ replay: cheat }, { replay: replayOf(SIM_VERSION, 80) }]);
    mount({ replays: { list } as unknown as ReplayStore });
    await flush();
    const buttons = [...host.querySelectorAll('button')].filter((b) => b.textContent.startsWith('#'));
    expect(buttons.map((b) => b.textContent)).toEqual(['#1 (0:01)']);
  });

  it('shows no recent list when empty or after unmount', async () => {
    mount({ replays: { list: () => Promise.resolve([]) } as unknown as ReplayStore });
    await flush();
    expect(host.textContent).not.toContain('Recent');
    host.replaceChildren();
    let resolve: (v: never[]) => void = () => undefined;
    const slow = new Promise<never[]>((r) => { resolve = r; });
    const screen = mount({ replays: { list: () => slow } as unknown as ReplayStore });
    screen.unmount();
    resolve([{ replay: replayOf() }] as never[]);
    await flush();
    expect(host.textContent).not.toContain('Recent');
  });

  async function collectRejections(run: () => Promise<void>): Promise<unknown[]> {
    const seen: unknown[] = [];
    const onRejection = (reason: unknown): void => { seen.push(reason); };
    const proc = (globalThis as unknown as { process: { on: (e: string, f: (r: unknown) => void) => void; off: (e: string, f: (r: unknown) => void) => void } }).process;
    proc.on('unhandledRejection', onRejection);
    try {
      await run();
      await nextMacrotask();
    } finally {
      proc.off('unhandledRejection', onRejection);
    }
    return seen;
  }

  it('reports an initial replay that fails to open without an unhandled rejection', async () => {
    h.validate = () => { throw new Error('boom'); };
    const seen = await collectRejections(async () => {
      mount({ initial: () => replayOf() as never });
      await flush();
    });
    expect(seen).toEqual([]);
    expect(host.querySelector('#replayStatus')?.textContent).toContain('This replay could not be opened.');
  });

  it('reports a recent replay that fails to open without an unhandled rejection', async () => {
    h.validate = () => { throw new Error('boom'); };
    const list = vi.fn(() => Promise.resolve([{ replay: replayOf() }]));
    const seen = await collectRejections(async () => {
      mount({ replays: { list } as unknown as ReplayStore });
      await flush();
      [...host.querySelectorAll('button')].find((b) => b.textContent.startsWith('#'))?.click();
      await flush();
    });
    expect(seen).toEqual([]);
    expect(host.querySelector('#replayStatus')?.textContent).toContain('This replay could not be opened.');
  });

  it('shows no recent list and raises no unhandled rejection when the store list rejects', async () => {
    const seen: unknown[] = [];
    const onRejection = (reason: unknown): void => { seen.push(reason); };
    const proc = (globalThis as unknown as { process: { on: (e: string, f: (r: unknown) => void) => void; off: (e: string, f: (r: unknown) => void) => void } }).process;
    proc.on('unhandledRejection', onRejection);
    try {
      mount({ replays: { list: () => Promise.reject(new Error('idb')) } as unknown as ReplayStore });
      await flush();
      await nextMacrotask();
    } finally {
      proc.off('unhandledRejection', onRejection);
    }
    expect(seen).toEqual([]);
    expect(host.querySelector('#replayViewer')).not.toBeNull();
    expect(host.querySelector('input[type="file"]')).not.toBeNull();
    expect(host.textContent).not.toContain('Recent');
  });

  describe('share link', () => {
    const writes: string[] = [];
    beforeEach(() => {
      writes.length = 0;
      Object.defineProperty(navigator, 'clipboard', { value: { writeText: (t: string) => { writes.push(t); return Promise.resolve(); } }, configurable: true });
    });

    it('Copy replay link copies a #replay?t= link with the encoded text', async () => {
      mount();
      $('replayCopyLink').click();
      expect($(REPLAY_STATUS_ID).textContent).toBe('Open a replay first.');
      const json = JSON.stringify(replayOf(SIM_VERSION, 77));
      await chooseFile(json);
      $('replayCopyLink').click();
      await flush();
      expect($(REPLAY_STATUS_ID).textContent).toBe('Replay link copied.');
      expect(writes[0]).toContain(`#replay?t=${encodeURIComponent(encodeShareText(json))}`);
    });

    it('over MAX_LINK_LENGTH copies plain text and says so', async () => {
      mount();
      const big = { ...replayOf(SIM_VERSION, 77), pad: 'x'.repeat(MAX_LINK_LENGTH) };
      await chooseFile(JSON.stringify(big));
      $('replayCopyLink').click();
      await flush();
      expect($(REPLAY_STATUS_ID).textContent).toBe('Replay too long for a link; replay text copied.');
      expect(writes[0]?.startsWith(SHARE_PREFIX)).toBe(true);
      expect(writes[0]).not.toContain('#replay');
    });

    it('a rejected clipboard write leaves the link selected in the paste box', async () => {
      Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('denied')) }, configurable: true });
      mount();
      await chooseFile(JSON.stringify(replayOf(SIM_VERSION, 77)));
      $('replayCopyLink').click();
      await flush();
      expect($(REPLAY_STATUS_ID).textContent).toBe('Copy the selected replay link.');
      const paste = $<HTMLTextAreaElement>('replayPaste');
      expect(paste.value).toContain(`#replay?t=${encodeURIComponent(encodeShareText(JSON.stringify(replayOf(SIM_VERSION, 77))))}`);
    });

    it('a rejected clipboard write leaves the text in the paste box for Copy text', async () => {
      Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('denied')) }, configurable: true });
      mount();
      const json = JSON.stringify(replayOf(SIM_VERSION, 77));
      await chooseFile(json);
      $('replayCopyText').click();
      await flush();
      expect($(REPLAY_STATUS_ID).textContent).toBe('Copy the selected replay text.');
      expect($<HTMLTextAreaElement>('replayPaste').value).toBe(encodeShareText(json));
    });

    it('a link too long and a refused clipboard says why it is text', async () => {
      Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('denied')) }, configurable: true });
      mount();
      await chooseFile(JSON.stringify({ ...replayOf(SIM_VERSION, 77), pad: 'x'.repeat(MAX_LINK_LENGTH) }));
      $('replayCopyLink').click();
      await flush();
      expect($(REPLAY_STATUS_ID).textContent).toBe('Replay too long for a link. Copy the selected replay text.');
      expect($<HTMLTextAreaElement>('replayPaste').value.startsWith(SHARE_PREFIX)).toBe(true);
    });

    it('a serialize failure reports Could not copy', async () => {
      mount();
      h.parse = () => ({ ok: true, value: { header: { simVersion: SIM_VERSION, tickCount: 1 }, toJSON: () => { throw new Error('boom'); } } });
      await chooseFile('{}');
      $('replayCopyText').click();
      await flush();
      expect($(REPLAY_STATUS_ID).textContent).toBe('Could not copy the replay. Try again.');
    });

    it('a damaged link shows the damaged message and opens nothing', async () => {
      mount({ hash: () => `#replay?t=${encodeURIComponent(`${SHARE_PREFIX}!!!`)}` });
      await flush();
      expect($(REPLAY_STATUS_ID).textContent).toBe('Replay text is damaged.');
      expect(h.created).toHaveLength(0);
    });

    it('a valid link loads through parseReplayChecked on mount', async () => {
      const parsed: string[] = [];
      h.parse = (t) => { parsed.push(t); return { ok: true, value: JSON.parse(t) as unknown }; };
      const json = JSON.stringify(replayOf(SIM_VERSION, 42));
      mount({ hash: () => `#replay?t=${encodeURIComponent(encodeShareText(json))}` });
      await flush();
      expect(parsed).toEqual([json]);
      expect(h.created).toHaveLength(1);
      expect((h.created[0]?.launch.playback?.replay.header as { tickCount: number }).tickCount).toBe(42);
    });
  });
});

describe('a replay chosen while a file is still being read', () => {
  it('stays open when the file arrives', async () => {
    mount({ replays: { list: () => Promise.resolve([{ replay: replayOf(SIM_VERSION, 40) }]) } as unknown as ReplayStore });
    await flush();
    let arrive = (): void => undefined;
    const text = new Promise<string>((done) => { arrive = () => { done(JSON.stringify(replayOf(SIM_VERSION, 20))); }; });
    const input = $<HTMLInputElement>('replayFile');
    Object.defineProperty(input, 'files', { value: [{ size: 100, text: () => text }], configurable: true });
    input.dispatchEvent(new Event('change'));
    [...host.querySelectorAll('button')].find((b) => b.textContent.startsWith('#1'))?.click();
    await flush();
    arrive();
    await flush();
    expect(h.created.map((g) => (g.launch.playback?.replay.header as { tickCount: number }).tickCount)).toEqual([40]);
  });
});
