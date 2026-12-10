import { describe, expect, it } from 'vitest';
import { BONUS_STAGE_TICKS, bonusTotalTargets, type BonusStageState } from './bonus-stage-model';
import { BONUS_KEY, grantReward, loadRewards } from './bonus-stage-store';
import { bonusResultLines, bonusStageView } from './bonus-stage-view';
import type { TourStorage } from './tour-store';

function manual(): { schedule: (t: () => void) => () => void; tick: (n: number) => void } {
  let fn: (() => void) | undefined;
  return {
    schedule: (t) => { fn = t; return () => { fn = undefined; }; },
    tick: (n) => { for (let i = 0; i < n; i++) fn?.(); },
  };
}

const memory = (): TourStorage => {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => { m.set(k, v); }, removeItem: (k) => { m.delete(k); } };
};

describe('bonus stage view', () => {
  it('spawns the themed targets and finishes when all are smashed', () => {
    const t = manual();
    let final: BonusStageState | undefined;
    const { view } = bonusStageView({ element: 'fire', schedule: t.schedule, onDone: (s) => { final = s; } });
    const targets = [...view.querySelectorAll<HTMLButtonElement>('.bonusTarget')];
    expect(targets).toHaveLength(bonusTotalTargets('fire'));
    expect(view.querySelector('h1')?.textContent).toBe('Bonus Stage: Fire');
    targets.forEach((b) => { b.click(); });
    expect(final?.smashed).toBe(targets.length);
    expect(final?.score).toBe(6 * 100 + 4 * 250);
    expect(bonusResultLines(final as BonusStageState)[0]).toMatch(/^Gold: 1600 points/);
  });

  it('ends on the timer with a partial score', () => {
    const t = manual();
    let final: BonusStageState | undefined;
    const { view } = bonusStageView({ element: 'ice', schedule: t.schedule, onDone: (s) => { final = s; } });
    view.querySelector<HTMLButtonElement>('.bonusTarget')?.click();
    t.tick(BONUS_STAGE_TICKS - 1);
    expect(final).toBeUndefined();
    t.tick(1);
    expect(final?.ticksLeft).toBe(0);
    expect(final?.smashed).toBe(1);
  });
});

describe('bonus rewards store', () => {
  it('counts tiers under its own key and ignores none and corrupt data', () => {
    const s = memory();
    expect(loadRewards(s)).toEqual({ gold: 0, silver: 0, bronze: 0 });
    grantReward(s, 'gold');
    grantReward(s, 'gold');
    grantReward(s, 'none');
    expect(grantReward(s, 'bronze')).toEqual({ gold: 2, silver: 0, bronze: 1 });
    s.setItem(BONUS_KEY, 'nope');
    expect(loadRewards(s).gold).toBe(0);
  });
  it('moves focus to the next enabled target after a smash, else the field', () => {
    const t = manual();
    const { view } = bonusStageView({ element: 'fire', schedule: t.schedule, onDone: () => undefined });
    document.body.append(view);
    const targets = [...view.querySelectorAll<HTMLButtonElement>('.bonusTarget')];
    targets[0]?.focus();
    targets[0]?.click();
    expect(document.activeElement).toBe(targets[1]);
    targets.slice(1).forEach((b) => { b.click(); });
    expect(document.activeElement).toBe(view.querySelector('.bonusField'));
    view.remove();
  });
});
