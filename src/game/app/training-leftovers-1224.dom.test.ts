// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ARCADE_TEAM_BASE, ArcadeT, Cmd, superOf, WEATHER_CHARGE_FULL, WEATHER_TICKS } from '../../core';
import { closeTraining, INTRO_TICKS, openTraining } from './training-page-testkit';
import { superFrameData } from './training-frame-data';
import { frameDataText } from './training-panel-model';
import { FixedStepDriver, pauseOnHidden } from '../loop/fixed-step-driver';

/** What the training-mode-truth-check-1224 play-test left open. */
vi.mock('../fx/aim-view', () => ({ mountAimIndicator: () => undefined }));
vi.mock('../fx/arena-pan', () => ({ mountArenaPan: () => undefined }));
vi.mock('../audio/arcade-audio', () => ({ mountArcadeAudio: () => undefined }));
vi.mock('../fx/hitbox-overlay', () => ({ mountHitboxOverlay: () => undefined }));

afterEach(closeTraining);

describe('Training: a combo that is over reads differently from a live one', () => {
  it('says "Combo over" once the hits stop', async () => {
    const t = await openTraining();
    t.run(INTRO_TICKS);
    const hits = (): number => t.fight().view.arcade()?.comboHits[0] ?? 0;
    t.fightFor(900, () => hits() > 0);
    expect(t.text('combo')).toMatch(/^Combo: \d+ hits?, /);
    const live = t.text('combo');
    t.run(200);
    expect(hits()).toBe(0);
    expect(t.text('combo')).toBe(live.replace('Combo:', 'Combo over:'));
  });
});

describe("Training: Player 2's input column", () => {
  const column = (page: HTMLElement): HTMLElement => page.querySelector('#inputList2')?.parentElement as HTMLElement;
  const rows = (page: HTMLElement): string[] => [...page.querySelectorAll<HTMLElement>('#inputList2 li')].map((li) => li.getAttribute('aria-label') ?? '');

  it('is hidden while the dummy presses nothing and shows its presses once it does', async () => {
    const t = await openTraining();
    t.run(INTRO_TICKS);
    await vi.waitFor(() => { expect(t.page.root.querySelector('#inputList1 li')).not.toBeNull(); });
    expect(column(t.page.root).hidden).toBe(true);
    t.choose('dummyMode', 'dummyMode', 'Dummy: Guard');
    t.run(2);
    await vi.waitFor(() => { expect(rows(t.page.root)[0]).toMatch(/^guard, /); });
    expect(column(t.page.root).hidden).toBe(false);
  });
});

describe('Training: a clip recorded across a pause', () => {
  const ticks = (text: string): number => Number(/(\d+)f/.exec(text)?.[1] ?? 0);

  it('counts the ticks the fight plays, and none while the pause dialog or a hidden tab holds it', async () => {
    const t = await openTraining();
    const tab = vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
    let now = 0;
    const driver = new FixedStepDriver({ tick: () => { t.run(1); }, now: () => now });
    const unwatch = pauseOnHidden(document, driver);
    const hidden = (on: boolean): void => { tab.mockReturnValue(on); document.dispatchEvent(new Event('visibilitychange')); };
    const pass = (ms: number): void => {
      for (let done = 0; done < ms; done += 20) driver.frame((now += 20));
    };
    t.click('clipRecord');
    pass(100);
    driver.pause('user'); // the pause dialog
    pass(400);
    driver.resume('user');
    hidden(true);
    pass(400);
    hidden(false);
    pass(40);
    t.click('clipStop');
    expect(ticks(t.text('clipStatus'))).toBe(7);
    unwatch();
    tab.mockRestore();
  });
});

describe('Training: Playback with no clip', () => {
  it('says there is no clip until one is recorded, and again after Clear', async () => {
    const t = await openTraining();
    t.choose('dummyMode', 'dummyMode', 'Dummy: Playback');
    expect(t.text('dummyMode')).toBe('Dummy: Playback (no clip yet: record one)');
    t.click('clipRecord');
    t.run(5);
    t.click('clipStop');
    expect(t.text('dummyMode')).toBe('Dummy: Playback');
    t.click('clipClear');
    expect(t.text('dummyMode')).toBe('Dummy: Playback (no clip yet: record one)');
  });
});

describe('Training: "Last move" names the Super and weather casts', () => {
  it('reports a Super with its own name and active time', async () => {
    const t = await openTraining();
    t.click('infiniteMeter');
    t.run(INTRO_TICKS);
    t.run(1, Cmd.super);
    const spec = superOf('sindarosa');
    expect(t.text('frameData')).toBe(`${spec.name}: Startup 0f / Active ${String(spec.active)}f / Recovery 0f (total ${String(spec.active)}f)`);
  });

  it('a tide Super has no fixed length, so active and total say n/a', () => {
    expect(frameDataText(superFrameData('curomo'))).toBe('Startup 0f / Active n/a / Recovery 0f (total n/a)');
  });

  it('reports a weather cast with how long the weather lasts', async () => {
    const t = await openTraining();
    t.run(INTRO_TICKS);
    t.fight().world.state.arcade[ARCADE_TEAM_BASE + ArcadeT.weatherCharge] = WEATHER_CHARGE_FULL;
    t.run(1);
    expect(t.text('frameData')).toBe('Last move: none');
    t.run(1, Cmd.weather);
    expect(t.text('frameData')).toMatch(new RegExp(`^\\w+ weather: Startup 0f / Active ${String(WEATHER_TICKS)}f / Recovery 16f during Active \\(total ${String(WEATHER_TICKS)}f\\)$`));
  });

  it('has no melee Charge to report: both Training fighters are ranged', async () => {
    const t = await openTraining();
    t.run(1);
    const ar = t.fight().view.arcade();
    const charge: (number | undefined)[] = [];
    t.fight().view.forEachCharacter((c) => { charge.push(ar?.chargeIn(c.id)); });
    expect(charge).toEqual([-1, -1]);
  });
});
