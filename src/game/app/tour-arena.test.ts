import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ArcadePick } from './arcade-pick';
import type { arcadeLaunch as ArcadeLaunchFn } from './arcade-setup';
import type { touchButtons } from './touch-controls';

const mountWindupCue = vi.hoisted(() => vi.fn());
const openingRush = vi.hoisted(() => vi.fn());
const retirePracticePointer = vi.hoisted(() => vi.fn());
vi.mock('../platform/practice-pointer', () => ({ retirePracticePointer }));

vi.mock('./tour-windup', () => ({ mountWindupCue }));
vi.mock('./tour-match', () => ({ openingRush }));
vi.mock('./touch-controls', () => ({ watchTouch: vi.fn() }));
vi.mock('@ui/tester/install', () => ({ requestOpenTesterPanel: vi.fn() }));
vi.mock('../audio/sfx', () => ({ playSfx: vi.fn() }));
vi.mock('../platform/a11y/prefs', () => ({ getPrefs: () => ({ reduceMotion: false }) }));
vi.mock('../platform/tester/session', () => ({ tester: { enabled: false } }));

import { launchArena } from './tour-arena';

type LaunchOpts = Parameters<typeof ArcadeLaunchFn>[2];

const rushAgent = { id: 'rush', windupLeft: () => 5 };

function run(rush: boolean, enemy: unknown = { id: 'foe' }, onResult = vi.fn()) {
  const arcadeView = vi.fn();
  let opts: LaunchOpts | undefined;
  const arcadeLaunch = vi.fn((_pick: ArcadePick, _seed: number, o: LaunchOpts) => {
    opts = o;
    return { enemy, arcadeView };
  }) as unknown as typeof ArcadeLaunchFn;
  const launch = launchArena({
    arcadeLaunch, pick: {} as ArcadePick, seed: 7, rush, cc: false,
    buttons: {} as ReturnType<typeof touchButtons>, onResult,
  });
  return { launch, opts: opts as NonNullable<LaunchOpts> & { replays: NonNullable<NonNullable<LaunchOpts>['replays']> }, arcadeLaunch, arcadeView };
}

describe('launchArena', () => {
  beforeEach(() => {
    mountWindupCue.mockClear();
    openingRush.mockReset().mockReturnValue(rushAgent);
  });

  it('never records and rejects replay saves', async () => {
    const { opts, arcadeLaunch } = run(false);
    expect(arcadeLaunch).toHaveBeenCalledOnce();
    expect(opts.record).toBe(false);
    await expect(opts.replays.add({} as never)).rejects.toThrow('The Tour does not record replays');
  });

  it('passes each result on, and only a win ends the menu pointer for new players', () => {
    const onResult = vi.fn();
    const { opts } = run(false, { id: 'foe' }, onResult);
    opts.onResult({ outcome: 'lose' } as never);
    expect(retirePracticePointer).not.toHaveBeenCalled();
    opts.onResult({ outcome: 'win' } as never);
    expect(retirePracticePointer).toHaveBeenCalledOnce();
    expect(onResult.mock.calls).toEqual([[{ outcome: 'lose' }], [{ outcome: 'win' }]]);
  });

  it('fades the stage and keeps the plain enemy without a rush', () => {
    const { launch } = run(false);
    expect(launch.stageFade).toBe(true);
    expect(launch.enemy).toEqual({ id: 'foe' });
    expect(openingRush).not.toHaveBeenCalled();
    launch.arcadeView?.({} as never, {} as never, () => 0);
    expect(mountWindupCue).not.toHaveBeenCalled();
  });

  it('swaps in the rush agent and mounts the windup cue only when rush is set', () => {
    const { launch, arcadeView } = run(true);
    expect(launch.stageFade).toBe(true);
    expect(launch.enemy).toBe(rushAgent);
    launch.arcadeView?.({} as never, {} as never, () => 0);
    expect(arcadeView).toHaveBeenCalledOnce();
    expect(mountWindupCue).toHaveBeenCalledOnce();
  });

  it('skips the rush when there is no enemy agent', () => {
    const { launch } = run(true, null);
    expect(openingRush).not.toHaveBeenCalled();
    expect(launch.enemy).toBeNull();
  });
});
