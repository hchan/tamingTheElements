import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: { Scene: class { constructor(public key: string) {} } },
}));

const speak = vi.fn<(text: string, assertive: boolean) => void>();
vi.mock('../a11y/announcer', async (orig) => ({
  ...(await orig<typeof import('../a11y/announcer')>()),
  createLiveRegion: () => ({ speak, destroy: vi.fn() }),
}));

import { newBoardRun } from '../app/board-run';
import { MISSING_PART_TEXT } from '../boot/error-screen';
import { OFFLINE_ADVICE } from '../platform/reload-advice';
import { make } from './board-scene-testkit';

afterEach(() => {
  vi.restoreAllMocks();
  speak.mockClear();
});

/** A Board whose lines reach its own handler and its caption, after a contest whose fight code did not load. */
function failed(startsUp: boolean) {
  localStorage.clear();
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  const onLine = vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(startsUp);
  let clock = 0;
  vi.spyOn(performance, 'now').mockImplementation(() => clock);
  const m = make();
  // The caption is the first Text the Board makes; the others share the testkit's stub.
  const caption = { ...m.cardText, text: '', setText: (line: string) => { caption.text = line; return caption; }, setFontSize: () => caption, setPosition: () => caption, setWordWrapWidth: () => caption, setOrigin: () => caption };
  m.addText.mockReturnValueOnce(caption as never);
  m.scene.create(newBoardRun(1));
  const calls = m.events.on.mock.calls as unknown as [string, (line: string) => void][];
  const handle = calls.find((c) => c[0] === 'board-line')?.[1] as (line: string) => void;
  m.emit.mockImplementation((ev: string, line: string) => { if (ev === 'board-line') handle(line); });
  m.scene.update(clock); // the greeting is said first, so later frames leave the caption alone
  clock += 10_000;
  (m.scene as unknown as { failFight(e: unknown): void }).failFight(new TypeError('Failed to fetch dynamically imported module: x'));
  const change = (up: boolean): void => {
    onLine.mockReturnValue(up);
    window.dispatchEvent(new Event(up ? 'online' : 'offline'));
    clock += 10_000;
    m.scene.update(clock);
  };
  return { ...m, caption, handle, change };
}

describe('Board line for fight code that did not load', () => {
  for (const startsUp of [false, true]) {
    it(`raised ${startsUp ? 'online, then the connection drops' : 'offline, then the connection returns'}: the caption and the screen reader follow`, () => {
      const { scene, caption, change } = failed(startsUp);
      expect(caption.text.includes(OFFLINE_ADVICE)).toBe(!startsUp);
      change(!startsUp);
      expect(caption.text.includes(OFFLINE_ADVICE)).toBe(startsUp);
      expect(speak.mock.calls.at(-1)?.[0]).toBe(caption.text);
      scene.shutdown();
    });
  }

  it('does not come back over a newer line, nor after the Board is left', () => {
    const a = failed(true);
    a.handle('A newer line.');
    a.change(false);
    expect(a.caption.text).toBe('A newer line.');
    a.scene.shutdown();

    const b = failed(true);
    b.scene.shutdown();
    speak.mockClear();
    b.change(false);
    expect(b.caption.text).toBe(MISSING_PART_TEXT);
    expect(speak).not.toHaveBeenCalled();
  });
});
