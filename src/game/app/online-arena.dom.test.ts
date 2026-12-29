// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MatchSetup, Transport } from '@core/index';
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
