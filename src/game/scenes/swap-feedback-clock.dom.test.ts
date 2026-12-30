import { Cmd, RoundPhase, type RenderView } from '@core/index';
import { expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({ default: {} }));
vi.mock('../hud/screen-box', () => ({ screenBox: () => ({ x: 0, y: 0, scale: 1 }) }));
vi.mock('../platform/a11y/prefs', () => ({ getPrefs: () => ({ reduceMotion: false }) }));

import { NOTICE_MS } from '../hud/swap-notice';
import { SwapFeedback } from './swap-feedback';

/** A text object whose setters chain; only what the line reads back is kept. */
function fakeText(): unknown {
  const state: Record<string, unknown> = { visible: false, text: '' };
  const proxy: unknown = new Proxy(state, {
    get: (s, key: string) => {
      if (!key.startsWith('set')) return s[key];
      return (value: unknown) => {
        if (key === 'setVisible') s['visible'] = value;
        if (key === 'setText') s['text'] = value;
        return proxy;
      };
    },
  });
  return proxy;
}

it('a refusal line holds while effects are held, however long that takes, and ages only on live frames', () => {
  const arcade = { active: () => 1, stunned: () => false, frozen: false, gameTick: 0, phase: RoundPhase.fight, meter: [0, 0], weatherCharge: [0, 0], magic: [0, 0], benchHealState: () => ({ down: false, hasPartner: false, full: false }) };
  const view = { arcade: () => arcade, actionBar: () => undefined } as unknown as RenderView;
  const time = { now: 0 };
  const fb = new SwapFeedback({ scene: { time, add: { text: fakeText }, scale: {}, game: {} } as never, view: () => view, audio: () => undefined, announcer: () => undefined, inputDelay: () => 0 });
  fb.noteAction(Cmd.super);
  const line = fb.current;
  expect(line).toBe('Super not ready');

  // Paused or stepped by hand on a slow machine: the wall clock runs far past the line's life.
  time.now = NOTICE_MS * 10;
  for (let i = 0; i < 5; i++) fb.update(0);
  expect(fb.current).toBe(line);

  fb.update(NOTICE_MS / 2);
  expect(fb.current).toBe(line);
  fb.update(NOTICE_MS / 2);
  expect(fb.current).toBe('');
});
