import { afterEach, describe, expect, it, vi } from 'vitest';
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

describe('bonus stage pause', () => {
  const stops: (() => void)[] = [];
  afterEach(() => {
    for (const stop of stops.splice(0)) stop();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    document.body.replaceChildren();
  });

  function play() {
    const t = manual();
    let final: BonusStageState | undefined;
    const stage = bonusStageView({ element: 'fire', schedule: t.schedule, onDone: (s) => { final = s; } });
    stops.push(stage.stop);
    document.body.append(stage.view);
    const target = (): HTMLButtonElement => stage.view.querySelector<HTMLButtonElement>('.bonusTarget:not([disabled])') as HTMLButtonElement;
    target().focus();
    return { ...stage, tick: t.tick, target, final: () => final, status: () => stage.view.querySelector('.bonusStatus')?.textContent };
  }
  const press = (init: KeyboardEventInit): void => {
    (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init }));
  };
  const escape = (): void => { press({ key: 'Escape' }); };
  const shiftP = (repeat = false): void => { press({ key: 'P', code: 'KeyP', shiftKey: true, repeat }); };
  const menus = (): number => document.querySelectorAll('#pauseOverlay').length;
  const click = (id: string): void => { document.getElementById(id)?.click(); };

  it('Escape opens the pause menu with the clock and targets held, and Escape resumes', () => {
    const f = play();
    f.tick(50);
    const running = f.status();
    const on = document.activeElement;
    escape();
    expect(menus()).toBe(1);
    expect(document.activeElement?.id).toBe('pauseResume');
    expect(document.getElementById('pauseExit')?.getAttribute('href')).toBe('#main');
    f.tick(BONUS_STAGE_TICKS * 2);
    f.target().click();
    expect(f.status()).toBe(`${String(running)}, paused`);
    escape();
    expect(menus()).toBe(0);
    expect(f.status()).toBe(running);
    expect(document.activeElement).toBe(on);
    f.tick(BONUS_STAGE_TICKS);
    expect(f.final()?.ticksLeft).toBe(0);
    expect(f.final()?.smashed).toBe(0);
  });

  it('Shift P pauses and resumes, once per press', () => {
    const f = play();
    shiftP();
    shiftP(true);
    expect(menus()).toBe(1);
    shiftP();
    expect(menus()).toBe(0);
    expect(f.status()).toBe('Time 20 s, score 0');
  });

  it("the pad's pause button pauses and resumes on each press, and one held from the fight does nothing", () => {
    let start = true;
    const buttons = (): { pressed: boolean; value: number }[] => Array.from({ length: 16 }, (_, i) => ({ pressed: i === 9 && start, value: 0 }));
    vi.stubGlobal('navigator', { getGamepads: () => [{ connected: true, index: 0, id: 'pad', axes: [0, 0, 0, 0], buttons: buttons() }] });
    const f = play();
    const tap = (): void => {
      start = false;
      f.tick(1);
      start = true;
      f.tick(5);
    };
    f.tick(5);
    expect(menus()).toBe(0);
    tap();
    expect(menus()).toBe(1);
    tap();
    expect(menus()).toBe(0);
  });

  it('losing focus pauses it, and coming back waits for the player', () => {
    const f = play();
    window.dispatchEvent(new Event('blur'));
    window.dispatchEvent(new Event('blur'));
    f.tick(BONUS_STAGE_TICKS * 2);
    window.dispatchEvent(new Event('focus'));
    f.tick(BONUS_STAGE_TICKS * 2);
    expect(f.final()).toBeUndefined();
    expect(menus()).toBe(1);
    click('pauseResume');
    f.tick(BONUS_STAGE_TICKS);
    expect(f.final()?.ticksLeft).toBe(0);
  });

  it('opens paused in a window without focus, and Resume works though focus never comes', () => {
    vi.spyOn(document, 'hasFocus').mockReturnValue(false);
    const f = play();
    f.tick(BONUS_STAGE_TICKS * 2);
    expect(f.final()).toBeUndefined();
    expect(menus()).toBe(1);
    expect(f.status()).toBe('Time 20 s, score 0, paused');
    click('pauseResume');
    f.tick(BONUS_STAGE_TICKS);
    expect(f.final()?.ticksLeft).toBe(0);
  });

  it('takes its menu and listeners away when it stops or ends', () => {
    const paused = play();
    escape();
    expect(menus()).toBe(1);
    paused.stop();
    expect(menus()).toBe(0);
    window.dispatchEvent(new Event('blur'));
    escape();
    shiftP();
    expect(menus()).toBe(0);
    paused.view.remove();
    const ended = play();
    ended.tick(BONUS_STAGE_TICKS);
    window.dispatchEvent(new Event('blur'));
    escape();
    expect(menus()).toBe(0);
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
