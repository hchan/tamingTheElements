// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { MatchSetup, Transport } from '@core/index';
import type { ArenaLaunch } from '../scenes/launch';
import { fakeCtx } from '../audio/arcade-audio-testkit';
import { AudioManager } from '../audio/audio-manager';

const h = vi.hoisted(() => ({ launches: [] as ArenaLaunch[] }));

vi.mock('../boot/phaser-config', () => ({ createGame: (_host: HTMLElement, launch: ArenaLaunch) => { h.launches.push(launch); return {}; } }));
vi.mock('../fx/aim-view', () => ({ mountAimIndicator: () => undefined }));
vi.mock('../fx/arena-pan', () => ({ mountArenaPan: () => undefined }));
vi.mock('./battle-sound', () => ({ mountBattleSound: () => undefined }));
vi.mock('./touch-controls', async (load) => ({ ...(await load<typeof import('./touch-controls')>()), watchTouch: () => undefined }));

import { launchOnlineArena } from './online-arena';

type Net = NonNullable<ArenaLaunch['net']>;
type Status = Parameters<NonNullable<Net['onStatus']>>[0];
type Session = Parameters<NonNullable<Net['onStatus']>>[1];

/** An online fight on screen with its stage music bus at full level, and a way to report a session status. */
async function fight() {
  const onStatus = vi.fn();
  await launchOnlineArena({
    node: document.createElement('div'),
    setup: { p1: [{ character: 'Fiara' }], p2: [{ character: 'Treenoc' }] } as unknown as MatchSetup,
    side: 0,
    match: 7,
    input: {} as Transport,
    onEnd: vi.fn(),
    onStatus,
  });
  const { ctx } = fakeCtx();
  const audio = new AudioManager({ ctx, buffers: new Map() });
  const launch = h.launches[0] as ArenaLaunch;
  launch.arcadeView?.({ audio: { audio } } as never, {} as never, () => 0);
  const report = (status: Status): void => { launch.net?.onStatus?.(status, {} as Session); };
  /** The music level after the Arena's per-frame update, a minute later. */
  const music = (): number => {
    ctx.currentTime += 60;
    audio.updateDuck();
    return audio.buses.music.gain.value;
  };
  return { onStatus, report, music };
}

describe('the stage music of an online fight', () => {
  beforeEach(() => { h.launches.length = 0; });

  it.each(['forfeit', 'desync'] as const)('stops when the fight is over by %s, with the arena still on screen', async (status) => {
    const f = await fight();
    expect(f.music()).toBe(1);
    f.report(status);
    expect(f.music()).toBe(0);
    expect(f.onStatus).toHaveBeenCalledWith(status, expect.anything());
  });

  it.each(['running', 'waiting', 'remote-paused'] as const)('plays on while the fight is %s', async (status) => {
    const f = await fight();
    f.report(status);
    expect(f.music()).toBe(1);
  });
});
