// @vitest-environment happy-dom
// An Online fight that cannot start (or is left before it is up): the player is told and can go on, no empty box stays on
// the page, and the opponent hears it at once instead of sitting out the 30 s start timeout. Two real screens, real relay rules.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LinkNet } from '../../testing/net/online-link-net';
import type { ArenaLaunch } from '../scenes/launch';
import { OnlineWorld, type Player } from './online-links-kit';
import { ARENA_START_FAIL_TEXT, netStatusText, resetRestMemory } from './online-quick-model';

const h$ = vi.hoisted((): { make: (host: HTMLElement, launch: unknown) => unknown } => ({ make: () => undefined }));
vi.mock('../boot/phaser-config', () => ({ createGame: (host: HTMLElement, launch: ArenaLaunch) => h$.make(host, launch) }));

/** Far less than the 30 s an opponent waits for a fight that never starts. */
const TOLD_WITHIN_MS = 2000;
const LEFT_TEXT = netStatusText('forfeit', 'remote-conceded') ?? '';
const logged = vi.fn();

beforeEach(() => {
  resetRestMemory();
  logged.mockClear();
  vi.spyOn(console, 'error').mockImplementation(logged);
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

/** Two players paired, both ready; `refused` is the one whose Phaser will not start. */
async function fight(refused?: 0 | 1): Promise<{ w: OnlineWorld; a: Player; b: Player }> {
  const w = new OnlineWorld(new LinkNet(7, { latencyMs: 30, jitterMs: 0, loss: 0 }));
  const [a, b] = w.players;
  h$.make = (host, launch) => {
    if (refused !== undefined && w.players[refused].node.contains(host)) throw new Error('Framebuffer status: Incomplete Attachment');
    return w.createGame(host, launch as ArenaLaunch);
  };
  a.click('quickFind');
  await w.run(200);
  b.click('quickFind');
  await w.until('the pick screen', () => a.can('quickReady') && b.can('quickReady'), 3000);
  a.click('quickReady');
  b.click('quickReady');
  return { w, a, b };
}

describe('Online: the fight cannot start', () => {
  it.each([0, 1] as const)('side %i is told, gets a way on, keeps no empty box, and the opponent is not left waiting', async (side) => {
    const { w } = await fight(side);
    const me = w.players[side];
    const other = w.players[side === 0 ? 1 : 0];
    await w.until('the failure', () => me.can('quickRetry'), 5000);
    expect(me.text).toBe(ARENA_START_FAIL_TEXT);
    expect(me.can('quickBack')).toBe(true);
    expect(me.node.querySelector('#game')).toBeNull();
    expect(me.node.querySelector('.onlineLive')).toBeNull();
    expect(logged).toHaveBeenCalledTimes(1);
    await w.until('the opponent hears', () => other.can('quickAgain'), TOLD_WITHIN_MS);
    expect(other.text).toBe(LEFT_TEXT);
    await w.run(1000);
    expect(me.text).toBe(ARENA_START_FAIL_TEXT); // nothing late replaces it
    w.dispose();
  });

  it('an opponent whose own arena is still loading hears it as soon as it is up', async () => {
    const { w, a, b } = await fight(1);
    a.hidden = true; // no frame yet: the arena is up on the page but its session has said nothing
    await w.until('the failure', () => b.can('quickRetry'), 5000);
    await w.run(3000);
    a.hidden = false;
    await w.until('the opponent hears', () => a.can('quickAgain'), TOLD_WITHIN_MS);
    expect(a.text).toBe(LEFT_TEXT);
    w.dispose();
  });

  it('Leave pressed while the arena is still loading tells the opponent too', async () => {
    const { w, a, b } = await fight();
    b.hidden = true; // loading: no frame, so no session status yet
    await w.until('both arenas', () => a.arenas.length === 1 && b.arenas.length === 1, 5000);
    b.click('quickLeave');
    await w.until('the opponent hears', () => a.can('quickAgain'), TOLD_WITHIN_MS);
    expect(a.text).toBe(LEFT_TEXT);
    expect(logged).not.toHaveBeenCalled();
    w.dispose();
  });
});
