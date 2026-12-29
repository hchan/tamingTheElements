// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ARCADE_TEAM_BASE, ArcadeT, Cmd, superOf, WEATHER_CHARGE_FULL, WEATHER_TICKS } from '../../core';
import { DASH_COOLDOWN_TICKS } from '../../core/lazy-index';
import { closeTraining, INTRO_TICKS, openTraining } from './training-page-testkit';
import { dashFrameData } from './training-frame-data';
import { frameDataText } from './training-panel-model';
import { FixedStepDriver, pauseOnHidden } from '../loop/fixed-step-driver';

/** The Training readouts found wrong in work id training-replay-readout-errors-1224; each is pinned on the real sim. */
vi.mock('../fx/aim-view', () => ({ mountAimIndicator: () => undefined }));
vi.mock('../fx/arena-pan', () => ({ mountArenaPan: () => undefined }));
vi.mock('../audio/arcade-audio', () => ({ mountArcadeAudio: () => undefined }));
vi.mock('../fx/hitbox-overlay', () => ({ mountHitboxOverlay: () => undefined }));

afterEach(closeTraining);

describe('Training frame data: the Dash row', () => {
  it('says when the next dash is ready, which is later than the move total', async () => {
    const t = await openTraining();
    t.run(INTRO_TICKS);
    t.run(1, Cmd.dash | Cmd.right);
    expect(t.text('frameData')).toBe(`Dash: ${frameDataText(dashFrameData())}`);
    expect(t.text('frameData')).toBe(`Dash: Startup 1f / Active 6f / Recovery 11f (total 18f, next one after ${String(DASH_COOLDOWN_TICKS)}f)`);
    const ar = t.fight().view.arcade();
    let id = -1;
    t.fight().view.forEachCharacter((c) => { if (c.team === 0) id = c.id; });
    // The sim agrees: the cooldown left right after the cast is the figure shown (less the cast tick itself).
    expect(DASH_COOLDOWN_TICKS - (ar?.dashIn(id) ?? 0)).toBeLessThanOrEqual(1);
  });
});

describe('Training frame data: a Super', () => {
  it('shows startup 0f: it is live on the first game tick after the freeze', async () => {
    const t = await openTraining();
    t.click('infiniteMeter');
    t.run(INTRO_TICKS);
    t.run(1, Cmd.super);
    const spec = superOf('sindarosa');
    expect(t.text('frameData')).toBe(`${spec.name}: Startup 0f / Active ${String(spec.active)}f / Recovery 0f (total ${String(spec.active)}f)`);
    const ar = (): { frozen: boolean; hits: number } => ({ frozen: t.fight().view.arcade()?.frozen ?? false, hits: t.fight().view.arcade()?.comboHits[0] ?? 0 });
    let gameTicks = 0;
    for (let i = 0; i < 100 && ar().hits === 0; i++) {
      const { frozen } = ar();
      t.run(1);
      if (!frozen) gameTicks++;
    }
    expect(ar().hits).toBe(1);
    expect(gameTicks).toBe(1);
  });
});

describe('Training frame data: a weather', () => {
  it('shows the recovery the caster is held for, inside the time the weather lasts', async () => {
    const t = await openTraining();
    t.run(INTRO_TICKS);
    t.fight().world.state.arcade[ARCADE_TEAM_BASE + ArcadeT.weatherCharge] = WEATHER_CHARGE_FULL;
    t.run(1);
    const x = (): number => {
      let at = 0;
      t.fight().view.forEachCharacter((c) => { if (c.team === 0) at = c.x; });
      return at;
    };
    const before = x();
    t.run(1, Cmd.weather);
    const shown = /Recovery (\d+)f/.exec(t.text('frameData'))?.[1];
    expect(t.text('frameData')).toMatch(new RegExp(`^\\w+ weather: Startup 0f / Active ${String(WEATHER_TICKS)}f / Recovery 16f during Active \\(total ${String(WEATHER_TICKS)}f\\)$`));
    expect(t.fight().view.arcade()?.weatherLeft).toBeGreaterThan(0);
    // Walking left does nothing until the recovery is over: the cast tick plus the held ticks make up the figure shown.
    let held = 1;
    while (held < 100) {
      t.run(1, Cmd.left);
      if (x() !== before) break;
      held++;
    }
    expect(held).toBe(Number(shown));
  });
});

describe('Training: the input history and Motion line while paused', () => {
  const counted = (page: HTMLElement): number =>
    [...page.querySelectorAll('#inputList1 li')].reduce((n, li) => n + Number(/(\d+) frames?$/.exec(li.getAttribute('aria-label') ?? '')?.[1] ?? 0), 0);

  it('stand still while the pause dialog is open or the tab is hidden, and carry on after', async () => {
    const t = await openTraining();
    const tab = vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
    let now = 0;
    let cmd: number = Cmd.right;
    const driver = new FixedStepDriver({ tick: () => { t.run(1, cmd); }, now: () => now });
    const unwatch = pauseOnHidden(document, driver);
    const pass = (ms: number): void => {
      for (let done = 0; done < ms; done += 20) driver.frame((now += 20));
    };
    const hidden = (on: boolean): void => { tab.mockReturnValue(on); document.dispatchEvent(new Event('visibilitychange')); };
    const motion = (): string => t.page.root.querySelector('.trainingMotion')?.textContent ?? '';
    pass(120);
    cmd = 0;
    pass(60);
    const holds = [
      [() => { driver.pause('user'); }, () => { driver.resume('user'); }], // the pause dialog
      [() => { hidden(true); }, () => { hidden(false); }],
    ] as const;
    for (const [pause, resume] of holds) {
      pause();
      const ticks = counted(t.page.root);
      const line = motion();
      expect(ticks).toBeGreaterThan(0);
      // Longer than the 40-sample Motion window, so counted neutrals would push the direction out.
      pass(1000);
      expect(counted(t.page.root)).toBe(ticks);
      expect(motion()).toBe(line);
      resume();
      pass(100);
      expect(counted(t.page.root)).toBeGreaterThan(ticks);
    }
    unwatch();
    tab.mockRestore();
  });
});
