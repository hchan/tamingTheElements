/** The Bonus Stage clock ticks on screen only: a screen reader hears the score, the pause and the last seconds. */
import { afterEach, describe, expect, it } from 'vitest';
import { BONUS_TICKS_PER_SECOND } from './bonus-stage-model';
import { bonusStageView } from './bonus-stage-view';

describe('what a screen reader hears in the Bonus Stage', () => {
  let stop: (() => void) | undefined;
  afterEach(() => {
    stop?.();
    document.body.replaceChildren();
  });

  it('speaks smashes, the pause and two time warnings, never every second', () => {
    let tick: (() => void) | undefined;
    const stage = bonusStageView({ element: 'fire', schedule: (t) => { tick = t; return () => { tick = undefined; }; }, onDone: () => {} });
    stop = stage.stop;
    document.body.append(stage.view);
    const live = [...stage.view.querySelectorAll('[role="status"]')];
    expect(live).toHaveLength(1);
    const heard: string[] = [];
    const listen = (): void => {
      const text = live[0]?.textContent ?? '';
      if (text !== '' && text !== heard.at(-1)) heard.push(text);
    };
    const run = (seconds: number): void => {
      for (let i = 0; i < seconds * BONUS_TICKS_PER_SECOND; i++) { tick?.(); listen(); }
    };
    const press = (key: string): void => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
      listen();
    };
    run(3);
    expect(heard).toEqual([]);
    stage.view.querySelector<HTMLButtonElement>('.bonusTarget')?.click();
    listen();
    press('Escape');
    press('Escape');
    run(17);
    expect(heard).toEqual(['Score 100', 'Paused, 17 seconds left', 'Time 17 s, score 100', '10 seconds left', '5 seconds left']);
  });
});
