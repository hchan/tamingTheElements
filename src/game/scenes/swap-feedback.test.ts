import { describe, expect, it, vi } from 'vitest';
import { Cmd, RoundPhase, SwapBlock } from '../../core';
import { SwapFeedback } from './swap-feedback';
import { SWAP_BUSY_LINE, SWAP_BUSY_TICKS } from '../hud/swap-notice';

vi.mock('../hud/combat-text', () => ({ styleCombatText: <T>(t: T): T => t }));
vi.mock('../boot/viewport', async (original) => ({ ...(await original<object>()), resolutionOf: () => 1 }));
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

interface Opts { frozen?: boolean; side?: 0 | 1; delay?: number; meter?: number[]; heal?: { down: boolean; hasPartner: boolean } }

function makeFull(o: Opts = {}) {
  const arcade = {
    active: () => 1,
    stunned: () => false,
    frozen: o.frozen ?? false,
    gameTick: 100,
    phase: RoundPhase.fight,
    swapBlock: () => 0,
    meter: o.meter ?? [0, 0],
    weatherCharge: [0, 0],
    benchHealState: () => o.heal,
    supportReadyIn: () => 0,
    active: () => 0,
    guarding: () => false,
  };
  const actionBar = vi.fn(() => ({ swapReadyTick: 0, tick: 0 }));
  const view = { arcade: () => arcade, actionBar };
  const scene = { add: { text: () => fakeText() }, time: { now: 0 } };
  const refuse = vi.fn();
  const say = vi.fn();
  const fb = new SwapFeedback({
    scene: scene as never,
    view: () => view as never,
    audio: () => ({ audio: { refuse } }),
    announcer: () => ({ say }) as never,
    inputDelay: () => o.delay ?? 0,
    ...(o.side === undefined ? {} : { side: () => o.side as 0 | 1 }),
  });
  return { fb, arcade, actionBar, refuse, say };
}

describe('SwapFeedback pending swap and actions', () => {
  it('a second hit-stop press does not re-arm the busy line later', () => {
    const { fb, arcade } = makeFull({ frozen: true });
    fb.noteSwap(1);
    arcade.gameTick = 150;
    fb.noteSwap(1);
    fb.checkBusySwap(100 + SWAP_BUSY_TICKS + 1);
    expect(fb.current).toBe(SWAP_BUSY_LINE);
  });

  it('waits the online input delay on top of the busy grace', () => {
    const { fb } = makeFull({ delay: 5 });
    fb.noteSwap(1);
    fb.checkBusySwap(100 + SWAP_BUSY_TICKS + 1);
    expect(fb.current).toBe('');
    fb.checkBusySwap(100 + SWAP_BUSY_TICKS + 6);
    expect(fb.current).toBe(SWAP_BUSY_LINE);
  });

  it('the busy line fires once: a later check after it faded does not show it again', () => {
    const { fb } = makeFull();
    fb.noteSwap(1);
    fb.checkBusySwap(100 + SWAP_BUSY_TICKS + 1);
    expect(fb.current).toBe(SWAP_BUSY_LINE);
    fb.update(1e9);
    expect(fb.current).toBe('');
    fb.checkBusySwap(100 + SWAP_BUSY_TICKS + 2);
    expect(fb.current).toBe('');
  });

  it('reads the action bar of the local side, 0 by default', () => {
    const a = makeFull();
    a.fb.noteSwap(1);
    expect(a.actionBar).toHaveBeenCalledWith(0);
    const b = makeFull({ side: 1 });
    b.fb.noteSwap(1);
    expect(b.actionBar).toHaveBeenCalledWith(1);
  });

  it('a Super press with an empty meter shows, announces and sounds the refusal', () => {
    const { fb, say, refuse } = makeFull();
    fb.noteAction(Cmd.super);
    expect(fb.current).toBe('Super not ready');
    expect(say).toHaveBeenCalledWith({ key: 'refusal Super not ready', text: 'Super not ready', important: false, transient: true });
    expect(refuse).toHaveBeenCalledTimes(1);
  });

  it.each([0, 1] as const)('speaks the busy tag line to side %s as other refusals are', (side) => {
    const { fb, say, refuse } = makeFull({ side });
    fb.noteSwap(1, side);
    fb.checkBusySwap(100 + SWAP_BUSY_TICKS + 1);
    expect(say).toHaveBeenCalledWith({ key: `refusal ${SWAP_BUSY_LINE}`, text: SWAP_BUSY_LINE, important: false, transient: true });
    expect(refuse).toHaveBeenCalledTimes(1);
  });

  it.each([0, 1] as const)('speaks why side %s cannot tag', (side) => {
    const { fb, arcade, say, refuse } = makeFull({ side });
    Object.assign(arcade, { swapBlock: () => SwapBlock.stun });
    fb.noteSwap(1, side);
    expect(fb.current).not.toBe('');
    expect(say).toHaveBeenCalledWith({ key: `refusal ${fb.current}`, text: fb.current, important: false, transient: true });
    expect(refuse).toHaveBeenCalledTimes(1);
  });

  it('says nothing in a hit-stop, and reads the local side meter', () => {
    const frozen = makeFull({ frozen: true });
    frozen.fb.noteAction(Cmd.super);
    expect(frozen.fb.current).toBe('');
    const guest = makeFull({ side: 1, meter: [1e9, 0] });
    guest.fb.noteAction(Cmd.super);
    expect(guest.fb.current).toBe('Super not ready');
    const host = makeFull({ meter: [1e9, 0] });
    host.fb.noteAction(Cmd.super);
    expect(host.fb.current).toBe('');
  });

  it('the bench-heal chord only applies to an Elemental press, not a Super one', () => {
    const { fb } = makeFull({ heal: { down: true, hasPartner: true } });
    fb.noteAction(Cmd.super);
    expect(fb.current).toBe('Super not ready');
  });
});

describe('SwapFeedback water element refusal', () => {
  const press = (magic: [number, number]): string => {
    const { fb, arcade, actionBar } = makeFull();
    Object.assign(arcade, { magic });
    const bar = { swapReadyTick: 0, tick: 0, elemental: { name: 'Cleanse', kind: 2, readyTick: 100 } };
    actionBar.mockReturnValue(bar);
    fb.noteAction(Cmd.elemental);
    return fb.current;
  };

  it('names Freeze once the match has magic, and Tidecall without it', () => {
    expect(press([1000, 1000])).toMatch(/^Freeze ready in /);
    expect(press([0, 0])).toMatch(/^Tidecall ready in /);
  });
});
