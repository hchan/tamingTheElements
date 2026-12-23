import { afterEach, describe, expect, it, vi } from 'vitest';
import { ARCADE_RACES } from './arcade-pick';
import type { OnlinePick } from './online-pick';

const r = (i: number): (typeof ARCADE_RACES)[number] => ARCADE_RACES[i] as (typeof ARCADE_RACES)[number];
const host: OnlinePick = { race: r(0), seed: 7, bench: [r(1)] };
const join: OnlinePick = { race: r(1), seed: 9, bench: [r(0)] };

describe('online setup keeps assists off (FUN-DESIGN 2.31b)', () => {
  afterEach(() => {
    vi.doUnmock('@core/index');
  });
  it('has no yAssist and no roster assist key even when ASSIST_ENABLED is on', async () => {
    vi.resetModules();
    vi.doMock('@core/index', async () => ({ ...(await vi.importActual<object>('@core/index')), ASSIST_ENABLED: true }));
    const { onlineSetup } = await import('./online-pick');
    const s = onlineSetup(host, join);
    expect(s.flags.yAssist).toBeFalsy();
    for (const m of [...s.p1, ...s.p2]) expect('assist' in m).toBe(false);
  });
  it('is unchanged with the real flag', async () => {
    vi.resetModules();
    const { onlineSetup } = await import('./online-pick');
    const s = onlineSetup(host, join);
    expect(s.flags.yAssist).toBeFalsy();
    for (const m of [...s.p1, ...s.p2]) expect('assist' in m).toBe(false);
  });
});
