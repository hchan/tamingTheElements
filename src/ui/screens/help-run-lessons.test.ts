import { DEFAULT_SIM_FLAGS } from '@core/menu-index';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LESSONS, lessons } from './help-guide';

const RUN_TODAY = 'Ranged heroes Run Away, melee heroes Run Towards. Press a direction to stop.';
const RUN_BOOSTED = 'Ranged heroes Run Away, melee heroes Run Towards, faster than walking. Press a direction to stop.';
const BREAK_FREE = { title: 'Break free', text: 'Stunned? Press Run, if it is ready, to break free. Not after a Super or while rooted.' };

const flags = (boost: boolean, stunBreak: boolean): { experimentalRunBoost: boolean; experimentalRunStunBreak: boolean } =>
  ({ experimentalRunBoost: boost, experimentalRunStunBreak: stunBreak });
const off = lessons(true, true, flags(false, false));
const run = (list: ReturnType<typeof lessons>): string | undefined => list.find((l) => l.title === 'Run')?.text;

/** The off list with the Run text set to `text` and, when `withBreak`, Break free right after it. */
function expected(text: string, withBreak: boolean): ReturnType<typeof lessons> {
  return off.flatMap((l) => (l.title !== 'Run' ? [l] : [{ ...l, text }, ...(withBreak ? [BREAK_FREE] : [])]));
}

describe('help words for the Run change', () => {
  afterEach(() => {
    vi.doUnmock('@core/menu-index');
    vi.resetModules();
  });

  it('both flags off: Help reads as today, with no Break free entry', () => {
    expect(run(off)).toBe(RUN_TODAY);
    expect(off.map((l) => l.title)).toEqual(LESSONS.map((l) => l.title));
    expect(off.map((l) => l.title)).not.toContain('Break free');
    expect(off.map((l) => l.text).join(' ')).not.toMatch(/faster than walking|break free/i);
    expect(lessons(false, true, flags(false, false))).toEqual(LESSONS);
  });

  it('the boost flag alone changes only the Run lesson', () => {
    expect(lessons(true, true, flags(true, false))).toEqual(expected(RUN_BOOSTED, false));
  });

  it('the break flag alone adds only Break free, after Run', () => {
    expect(lessons(true, true, flags(false, true))).toEqual(expected(RUN_TODAY, true));
  });

  it('both flags on show both', () => {
    expect(lessons(true, true, flags(true, true))).toEqual(expected(RUN_BOOSTED, true));
  });

  it('with no argument the words follow DEFAULT_SIM_FLAGS', () => {
    expect(lessons()).toEqual(lessons(undefined, true, DEFAULT_SIM_FLAGS));
  });

  it('switching the defaults on shows the words by themselves', async () => {
    vi.resetModules();
    vi.doMock('@core/menu-index', async (original) => {
      const real = await original<typeof import('@core/menu-index')>();
      return { ...real, DEFAULT_SIM_FLAGS: { ...real.DEFAULT_SIM_FLAGS, ...flags(true, true) } };
    });
    const switched = (await import('./help-guide')).lessons();
    expect(run(switched)).toBe(RUN_BOOSTED);
    expect(switched).toContainEqual(BREAK_FREE);
  });
});
