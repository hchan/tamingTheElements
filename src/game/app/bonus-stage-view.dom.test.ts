import { describe, expect, it, vi } from 'vitest';
import { BONUS_STAGE_TICKS, bonusTotalTargets, type BonusStageState } from './bonus-stage-model';
import { BONUS_KEY, grantReward, loadRewards } from './bonus-stage-store';
import { bonusResultLines, bonusStageView, withBonusRewards } from './bonus-stage-view';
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

  it('holds the clock while the window is out of focus', () => {
    const t = manual();
    let final: BonusStageState | undefined;
    const { view, stop } = bonusStageView({ element: 'fire', schedule: t.schedule, onDone: (s) => { final = s; } });
    const status = (): string => view.querySelector('.bonusStatus')?.textContent ?? '';
    const start = status();
    window.dispatchEvent(new Event('blur'));
    t.tick(BONUS_STAGE_TICKS * 2);
    expect(final).toBeUndefined();
    expect(status()).toBe(`${start}, paused`);
    window.dispatchEvent(new Event('focus'));
    expect(status()).toBe(start);
    t.tick(BONUS_STAGE_TICKS);
    expect(final?.ticksLeft).toBe(0);
    stop();
  });

  it('holds the clock from the start when the window is not in focus', () => {
    const focus = vi.spyOn(document, 'hasFocus').mockReturnValue(false);
    const t = manual();
    let final: BonusStageState | undefined;
    const { view, stop } = bonusStageView({ element: 'fire', schedule: t.schedule, onDone: (s) => { final = s; } });
    t.tick(BONUS_STAGE_TICKS * 2);
    expect(final).toBeUndefined();
    expect(view.querySelector('.bonusStatus')?.textContent).toBe('Time 20 s, score 0, paused');
    window.dispatchEvent(new Event('focus'));
    t.tick(BONUS_STAGE_TICKS);
    expect(final?.ticksLeft).toBe(0);
    stop();
    focus.mockRestore();
  });

  it('holds the clock while the tab is hidden, and gives no burst afterwards', () => {
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    const t = manual();
    let final: BonusStageState | undefined;
    const { view, stop } = bonusStageView({ element: 'fire', schedule: t.schedule, onDone: (s) => { final = s; } });
    t.tick(BONUS_STAGE_TICKS * 2);
    expect(final).toBeUndefined();
    hidden.mockReturnValue(false);
    t.tick(1);
    expect(view.querySelector('.bonusStatus')?.textContent).toBe('Time 20 s, score 0');
    expect(final).toBeUndefined();
    stop();
    hidden.mockRestore();
  });

  it('takes its focus listeners off the window when it ends or stops', () => {
    const removed = vi.spyOn(window, 'removeEventListener');
    const names = (): unknown[] => removed.mock.calls.map((c) => c[0]).sort();
    bonusStageView({ element: 'fire', schedule: manual().schedule, onDone: () => undefined }).stop();
    expect(names()).toEqual(['blur', 'focus']);
    removed.mockClear();
    const t = manual();
    bonusStageView({ element: 'fire', schedule: t.schedule, onDone: () => undefined });
    t.tick(BONUS_STAGE_TICKS);
    expect(names()).toEqual(['blur', 'focus']);
    removed.mockRestore();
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

/** A result card shaped as the Tour's: heading, score line, then the buttons. */
function resultCard(): HTMLElement {
  const card = document.createElement('div');
  card.innerHTML = '<h1>Bonus Stage: Silver</h1><p>Silver: 1100 points, 8 smashed.</p><div><button id="bonusContinue">Continue</button></div>';
  return card;
}

describe('bonus result card medals', () => {
  it('shows the medal just earned and the totals in words, above the buttons', () => {
    const card = withBonusRewards(resultCard(), 'silver', { totals: { gold: 2, silver: 1, bronze: 0 }, saved: true });
    const lines = [...card.querySelectorAll('p')].map((p) => p.textContent);
    expect(lines).toEqual(['Silver: 1100 points, 8 smashed.', 'Silver medal earned. Medals so far: 2 gold, 1 silver, 0 bronze.']);
    expect(card.querySelector('div')?.previousElementSibling?.textContent).toBe(lines[1]);
  });

  it('says so when no medal was earned', () => {
    const card = withBonusRewards(resultCard(), 'none', { totals: { gold: 0, silver: 0, bronze: 3 }, saved: true });
    expect(card.querySelectorAll('p')[1]?.textContent).toBe('No medal this time. Medals so far: 0 gold, 0 silver, 3 bronze.');
  });

  it('says plainly that the medal could not be saved, beside the totals that are saved', () => {
    const refusing: TourStorage = {
      getItem: () => '{"gold":1,"silver":0,"bronze":2}',
      setItem: () => { throw new Error('quota'); },
      removeItem: () => undefined,
    };
    const card = withBonusRewards(resultCard(), 'silver', grantReward(refusing, 'silver'));
    expect(card.querySelectorAll('p')[1]?.textContent)
      .toBe('Silver medal earned, but it could not be saved in this browser. Saved medals: 1 gold, 0 silver, 2 bronze.');
  });

  it('is read out with Continue, which takes the focus', () => {
    const card = withBonusRewards(resultCard(), 'silver', { totals: { gold: 2, silver: 1, bronze: 0 }, saved: true });
    const ids = card.querySelector('#bonusContinue')?.getAttribute('aria-describedby')?.split(' ') ?? [];
    expect(ids.map((id) => card.querySelector(`#${id}`)?.textContent).join(' '))
      .toBe('Silver: 1100 points, 8 smashed. Silver medal earned. Medals so far: 2 gold, 1 silver, 0 bronze.');
  });
});

describe('bonus rewards store', () => {
  it('counts tiers under its own key and ignores none and corrupt data', () => {
    const s = memory();
    expect(loadRewards(s)).toEqual({ gold: 0, silver: 0, bronze: 0 });
    grantReward(s, 'gold');
    grantReward(s, 'gold');
    grantReward(s, 'none');
    expect(grantReward(s, 'bronze').totals).toEqual({ gold: 2, silver: 0, bronze: 1 });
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
