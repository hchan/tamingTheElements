import { Cmd, RoundPhase, SwapBlock, type RenderView } from '@core/index';
import { describe, expect, it, vi } from 'vitest';

const show = vi.fn();
vi.mock('phaser', () => ({ default: {} }));
vi.mock('../hud/screen-box', () => ({ screenBox: () => ({}) }));
vi.mock('../platform/a11y/prefs', () => ({ getPrefs: () => ({ reduceMotion: false }) }));
vi.mock('../hud/swap-notice', async (orig) => ({
  ...(await orig<typeof import('../hud/swap-notice')>()),
  SwapNotice: class {
    current = '';
    show = show;
    clear(): void { /* none */ }
    update(): void { /* none */ }
    destroy(): void { /* none */ }
  },
}));

import { SWAP_BUSY_LINE, SWAP_BUSY_TICKS } from '../hud/swap-notice';
import { SwapFeedback } from './swap-feedback';

function make(side: 0 | 1 | undefined, bothPlayers = false) {
  const swapBlock = vi.fn<(team: number, slot: number) => undefined>(() => undefined);
  const actionBar = vi.fn<(team: number) => unknown>(() => ({ swapReadyTick: 0, tick: 0, swaps: [1] }));
  const arcade = { active: () => 0, stunned: () => false, frozen: false, gameTick: 0, phase: RoundPhase.fight, swapBlock, meter: [3000, 0], weatherCharge: [0, 0] };
  const view = { arcade: () => arcade, actionBar, forEachCharacter: () => undefined } as unknown as RenderView;
  const fb = new SwapFeedback({ scene: { time: { now: 0 } } as never, view: () => view, audio: () => undefined, announcer: () => undefined, inputDelay: () => 0, side: side === undefined ? undefined : () => side, bothPlayers: () => bothPlayers });
  return { fb, arcade, swapBlock, actionBar, view };
}

describe('SwapFeedback side', () => {
  it('asks the sim about the local team on a swap press', () => {
    const g = make(1);
    g.fb.noteSwap(1);
    expect(g.swapBlock.mock.calls[0]?.[0]).toBe(1);
    expect(g.actionBar).toHaveBeenCalledWith(1);
    const h = make(undefined);
    h.fb.noteSwap(1);
    expect(h.swapBlock.mock.calls[0]?.[0]).toBe(0);
  });
  it('checks the local team meter for a Super press', () => {
    show.mockClear();
    make(1).fb.noteAction(Cmd.super);
    expect(show).toHaveBeenCalledWith('Super not ready', 0);
    show.mockClear();
    const full = make(0);
    Object.assign(full.arcade, { active: () => 0, guarding: () => false });
    full.fb.noteAction(Cmd.super);
    expect(show).not.toHaveBeenCalled();
  });
});

describe('SwapFeedback orbs lines', () => {
  function press(magic: [number, number], o: { side?: 0 | 1; heal?: boolean } = {}) {
    show.mockClear();
    const g = make(o.side);
    Object.assign(g.arcade, { magic, benchHealState: () => ({ down: o.heal === true, hasPartner: true, full: false }), supportReadyIn: () => 0 });
    g.actionBar.mockReturnValue({ tick: 0, swapReadyTick: 0, elemental: { name: 'Cleanse', kind: 2, readyTick: 0 } });
    g.fb.noteAction(Cmd.elemental);
    return g;
  }

  it('says what an Element press short of orbs needs, from the local team pool', () => {
    press([3000, 1000], { side: 1 });
    expect(show).toHaveBeenCalledWith('Freeze needs 2 orbs', 0);
    press([3000, 1000]);
    expect(show).not.toHaveBeenCalled();
  });

  it('says what a Heal chord short of orbs needs', () => {
    press([0, 1000], { heal: true });
    expect(show).toHaveBeenCalledWith('Heal needs 1 orb', 0);
    press([1000, 0], { heal: true });
    expect(show).not.toHaveBeenCalled();
  });

  it('says nothing about orbs with magic off (both pools stay 0)', () => {
    press([0, 0]);
    expect(show).not.toHaveBeenCalled();
    press([0, 0], { heal: true });
    expect(show).not.toHaveBeenCalled();
  });

  it('remembers magic is on when both pools later read 0', () => {
    const g = press([3000, 3000]);
    Object.assign(g.arcade, { magic: [0, 0] });
    g.fb.noteAction(Cmd.elemental);
    expect(show).toHaveBeenCalledWith('Freeze needs 2 orbs', 0);
  });
});

describe('SwapFeedback Cleanse refusal', () => {
  function press(magic: [number, number], o: { side?: 0 | 1; down?: boolean; lockedTo?: number } = {}) {
    show.mockClear();
    const g = make(o.side);
    Object.assign(g.arcade, { magic, active: () => 4, benchHealState: () => ({ down: o.down === true, hasPartner: true, full: false }), supportReadyIn: () => 150 });
    Object.assign(g.view, { gameClock: { cleanseReadyAt: () => o.lockedTo ?? 0 } });
    g.fb.noteAction(Cmd.cleanse);
  }

  it('says what a Cleanse press short of orbs needs, from the local team pool', () => {
    press([3000, 0], { side: 1 });
    expect(show).toHaveBeenCalledWith('Cleanse needs 1 orb', 0);
    press([1000, 0]);
    expect(show).not.toHaveBeenCalled();
  });
  it('counts the lock down first, and the support wait for the partner Cleanse', () => {
    press([0, 1000], { lockedTo: 100 });
    expect(show).toHaveBeenCalledWith('Cleanse ready in 2.0s', 0);
    press([0, 1000], { down: true });
    expect(show).toHaveBeenCalledWith('Cleanse ready in 3.0s', 0);
  });
  it('counts the lock down when the pool could pay', () => {
    press([3000, 1000], { lockedTo: 100 });
    expect(show).toHaveBeenCalledWith('Cleanse ready in 2.0s', 0);
  });
  it('says nothing with magic off', () => {
    press([0, 0], { lockedTo: 100 });
    expect(show).not.toHaveBeenCalled();
  });
});

describe('SwapFeedback local two-player, Player 2', () => {
  function two() {
    show.mockClear();
    let hero = 9;
    const g = make(undefined, true);
    Object.assign(g.arcade, { magic: [1000, 1000], active: (team: number) => (team === 1 ? hero : 1) });
    return { ...g, tagIn: () => { hero += 1; } };
  }

  it('names Player 2 on a swap the sim refuses, asking about team 1', () => {
    const g = two();
    g.swapBlock.mockReturnValue(SwapBlock.stun as never);
    g.fb.noteSwap(Cmd.swap1, 1);
    expect(g.swapBlock).toHaveBeenCalledWith(1, 0);
    expect(show).toHaveBeenCalledWith("Player 2: Can't swap: stunned", 0);
  });
  it('shows the busy line to Player 2, unless their tag-in lands', () => {
    const g = two();
    g.fb.noteSwap(Cmd.swap1, 1);
    g.fb.checkBusySwap(SWAP_BUSY_TICKS + 1);
    expect(show).toHaveBeenCalledWith(`Player 2: ${SWAP_BUSY_LINE}`, 0);
    const h = two();
    h.fb.noteSwap(Cmd.swap1, 1);
    h.tagIn();
    h.fb.checkBusySwap(SWAP_BUSY_TICKS + 1);
    expect(show).not.toHaveBeenCalled();
  });
  it('drops the pending swap of Player 2 on their tag-in with magic off too', () => {
    const g = two();
    Object.assign(g.arcade, { magic: [0, 0] });
    g.fb.noteSwap(Cmd.swap1, 1);
    g.tagIn();
    g.fb.checkBusySwap(SWAP_BUSY_TICKS + 1);
    expect(show).not.toHaveBeenCalled();
  });
  it('keeps both pending swaps, and a Player 1 tag-in does not drop the one of Player 2', () => {
    const g = two();
    g.fb.noteSwap(Cmd.swap1);
    g.fb.noteSwap(Cmd.swap1, 1);
    g.fb.clearOnTagIn();
    g.fb.checkBusySwap(SWAP_BUSY_TICKS + 1);
    expect(show.mock.calls.map((c) => c[0] as string)).toEqual([`Player 2: ${SWAP_BUSY_LINE}`]);
  });
});

describe('SwapFeedback full Trap refusal', () => {
  /** A Trap press with `count` team traps out under a cap of 2 (the view's sim values), for `hero` of an element. */
  function press(count: number, o: { side?: 0 | 1; both?: boolean; hero?: string; element?: number; readyTick?: number } = {}) {
    show.mockClear();
    const say = vi.fn<(line: { text: string }) => void>();
    const g = make(o.side, o.both);
    Object.assign(g.arcade, { magic: [0, 0], active: () => 4, heroId: () => o.hero ?? 'dummy', benchHealState: () => ({ down: false, hasPartner: false, full: false }) });
    g.actionBar.mockReturnValue({ tick: 0, swapReadyTick: 0, elemental: { name: 'Burn', kind: o.element ?? 1, readyTick: 0 }, trap: { count, max: 2, readyTick: o.readyTick ?? 0, cooldownTicks: 100 } });
    const fb = new SwapFeedback({ scene: { time: { now: 0 } } as never, view: () => g.view, audio: () => undefined, announcer: () => ({ say }) as never, inputDelay: () => 0, side: () => o.side ?? 0, bothPlayers: () => o.both === true });
    fb.noteAction(Cmd.trap, false, o.side ?? 0);
    return { say };
  }

  it('says why a Trap press on a full team cap does nothing, and speaks it', () => {
    const g = press(2);
    expect(show).toHaveBeenCalledWith('Fire Bomb full: your team has 2 traps out', 0);
    expect(g.say).toHaveBeenCalledWith(expect.objectContaining({ text: 'Fire Bomb full: your team has 2 traps out' }));
    press(2, { element: 2 });
    expect(show).toHaveBeenCalledWith('Puddle full: your team has 2 traps out', 0);
  });
  it('uses the lower cap and the own name of a hero with a signature trap', () => {
    press(1, { hero: 'pax' });
    expect(show).not.toHaveBeenCalledWith('Fire Bomb full: your team has 1 trap out', 0);
    expect(show.mock.calls[0]?.[0]).toMatch(/ full: your team has 1 trap out$/);
  });
  it('says nothing while a slot is free', () => {
    const g = press(1);
    expect(show).not.toHaveBeenCalled();
    expect(g.say).not.toHaveBeenCalled();
  });
  it('asks about the pressing team and names Player 2 in local two-player', () => {
    press(2, { side: 1 });
    expect(show).toHaveBeenCalledWith('Fire Bomb full: your team has 2 traps out', 0);
    press(2, { side: 1, both: true });
    expect(show).toHaveBeenCalledWith('Player 2: Fire Bomb full: your team has 2 traps out', 0);
  });
});
