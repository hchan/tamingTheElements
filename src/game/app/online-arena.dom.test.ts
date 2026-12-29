// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MatchSetup, RenderView, Transport } from '@core/index';
import type { ArenaLaunch } from '../scenes/launch';

const h = vi.hoisted(() => ({
  created: [] as Array<{ host: HTMLElement; launch: ArenaLaunch }>,
}));

vi.mock('../boot/phaser-config', () => ({
  createGame: (host: HTMLElement, launch: ArenaLaunch) => {
    const g = { host, launch };
    h.created.push(g);
    return g;
  },
}));

vi.mock('../fx/arena-pan', () => ({ mountArenaPan: () => undefined }));
vi.mock('../fx/aim-view', () => ({ mountAimIndicator: () => undefined }));
vi.mock('./battle-sound', () => ({ mountBattleSound: () => undefined }));

import { launchOnlineArena, ONLINE_LIVE_CLASS, type OnlineArenaOptions } from './online-arena';

const setup = {
  p1: [{ character: 'Fiara' }],
  p2: [{ character: 'Treenoc' }],
} as unknown as MatchSetup;
const input = {} as Transport;

function opts(extra: Partial<OnlineArenaOptions> = {}): OnlineArenaOptions {
  return {
    node: document.createElement('div'),
    setup,
    side: 0,
    match: 7,
    input,
    onEnd: vi.fn(),
    onStatus: vi.fn(),
    ...extra,
  };
}

const net = (): NonNullable<ArenaLaunch['net']> => {
  const n = h.created[0]?.launch.net;
  if (n === undefined) throw new Error('no net launch');
  return n;
};

describe('launchOnlineArena', () => {
  beforeEach(() => {
    h.created.length = 0;
    window.history.replaceState(null, '', '/');
  });
  afterEach(() => {
    window.history.replaceState(null, '', '/');
  });

  it('mounts #game in the node, tags it onlineLive and hands the holder to createGame', async () => {
    const o = opts();
    const r = await launchOnlineArena(o);
    expect(r.holder.id).toBe('game');
    expect(r.holder.parentElement).toBe(o.node);
    expect(o.node.classList.contains(ONLINE_LIVE_CLASS)).toBe(true);
    expect(h.created).toHaveLength(1);
    expect(h.created[0]?.host).toBe(r.holder);
    expect(r.game).toBe(h.created[0]);
    expect(r.holder.querySelectorAll('button').length).toBe(9);
  });

  it('omits the optional net fields when undefined', async () => {
    const o = opts();
    await launchOnlineArena(o);
    const n = net();
    expect(n).toMatchObject({ side: 0, match: 7, input });
    n.onStatus?.('running', {} as never);
    expect(o.onStatus).toHaveBeenCalledWith('running', {});
    for (const k of ['inputDelay', 'batchEvery', 'tickLimit', 'agent']) expect(k in n).toBe(false);
    expect(h.created[0]?.launch.onEnd).toBe(o.onEnd);
  });

  it('passes inputDelay and batchEvery when set, and the p2 side', async () => {
    await launchOnlineArena(opts({ inputDelay: 3, batchEvery: 2, side: 1 }));
    expect(net()).toMatchObject({ side: 1, inputDelay: 3, batchEvery: 2 });
  });

  it('?matchticks=40 sets tickLimit 40', async () => {
    window.history.replaceState(null, '', '/?matchticks=40');
    await launchOnlineArena(opts());
    expect(net().tickLimit).toBe(40);
  });

  it('?matchticks=-1 leaves tickLimit absent', async () => {
    window.history.replaceState(null, '', '/?matchticks=-1');
    await launchOnlineArena(opts());
    expect('tickLimit' in net()).toBe(false);
  });
});

/** Side 0's hero (id 0) has everything up; side 1's (id 1) is at 40% Super with a 3 s Tag and a 2 s Dash, and runs towards. */
const view = {
  arcade: () => ({
    meter: [1000, 400], weatherCharge: [0, 0], active: (team: number) => team, guarding: () => false, guard: () => 0, chargeIn: () => -1,
    dashIn: (id: number) => (id === 1 ? 100 : 0),
  }),
  actionBar: (team: number) => ({ tick: 0, swapReadyTick: team === 1 ? 150 : 0, run: { readyTick: 0, activeUntil: 0, away: team === 0 } }),
} as unknown as RenderView;

describe('online touch buttons', () => {
  it("say the guest's own hero's state, not the host's", async () => {
    vi.useFakeTimers();
    h.created.length = 0;
    const two = { p1: [{ character: 'Fiara' }, { character: 'Treenoc' }], p2: [{ character: 'Fiara' }, { character: 'Treenoc' }] } as unknown as MatchSetup;
    const node = document.body.appendChild(document.createElement('div'));
    try {
      await launchOnlineArena(opts({ node, setup: two, side: 1 }));
      h.created[0]?.launch.arcadeView?.({ audio: undefined } as never, view, () => 0);
      vi.advanceTimersByTime(250);
      const said = (id: string): string | null | undefined => node.querySelector(`#arcade${id}`)?.getAttribute('aria-label')?.replace(/^\S+ /, '');
      expect([said('Super'), said('Tag'), said('Dash'), said('Run')]).toEqual(['Super, 40%', 'Tag, 3s', 'Dash, 2s', 'Run Towards, ready']);
    } finally {
      node.remove();
      vi.runOnlyPendingTimers();
      vi.useRealTimers();
    }
  });
});
