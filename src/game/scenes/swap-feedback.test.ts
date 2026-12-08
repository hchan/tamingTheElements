import { describe, expect, it, vi } from 'vitest';
import { RoundPhase } from '../../core';
import { SwapFeedback } from './swap-feedback';
import { SWAP_BUSY_LINE, SWAP_BUSY_TICKS } from '../hud/swap-notice';

vi.mock('../hud/combat-text', () => ({ styleCombatText: <T>(t: T): T => t }));
vi.mock('../boot/viewport', () => ({ resolutionOf: () => 1 }));
vi.mock('../hud/screen-box', () => ({ screenBox: () => undefined }));
vi.mock('../platform/a11y/prefs', () => ({ getPrefs: () => ({ reduceMotion: false }) }));

function fakeText() {
  const t = {
    text: '',
    visible: false,
    setOrigin: () => t,
    setDepth: () => t,
    setVisible: (v: boolean) => { t.visible = v; return t; },
    setText: (s: string) => { t.text = s; return t; },
    setAlpha: () => t,
    setPosition: () => t,
    setScale: () => t,
    destroy: () => undefined,
  };
  return t;
}

function make(frozen: boolean) {
  const arcade = { frozen, gameTick: 100, phase: RoundPhase.fight, swapBlock: () => 0 };
  const view = { arcade: () => arcade, actionBar: () => ({ swapReadyTick: 0, tick: 0 }) };
  const scene = { add: { text: () => fakeText() }, time: { now: 0 } };
  return new SwapFeedback({
    scene: scene as never,
    view: () => view as never,
    audio: () => undefined,
    announcer: () => undefined,
    inputDelay: () => 0,
  });
}

describe('SwapFeedback busy line', () => {
  it('shows the busy line when a swap with no sim block gets no tag-in', () => {
    const fb = make(false);
    fb.noteSwap(1);
    fb.checkBusySwap(100 + SWAP_BUSY_TICKS + 1);
    expect(fb.current).toBe(SWAP_BUSY_LINE);
  });

  // The press landed on a hit-stop tick: the sim skips it and the keyboard agent resends it without calling noteSwap again,
  // so the first (frozen) press must arm the busy line, or a refusal after the hit-stop stays silent.
  it('arms the busy line when the press lands during a hit-stop', () => {
    const fb = make(true);
    fb.noteSwap(1);
    expect(fb.current).toBe('');
    fb.checkBusySwap(100 + SWAP_BUSY_TICKS + 1);
    expect(fb.current).toBe(SWAP_BUSY_LINE);
  });

  it('a tag-in during the hit-stop clears the armed line', () => {
    const fb = make(true);
    fb.noteSwap(1);
    fb.clearOnTagIn();
    fb.checkBusySwap(100 + SWAP_BUSY_TICKS + 1);
    expect(fb.current).toBe('');
  });
});
