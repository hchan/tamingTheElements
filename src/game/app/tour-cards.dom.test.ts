import { describe, expect, it, vi } from 'vitest';
import { TOUR_AGAIN_ID, TOUR_ENDING_ID } from '@ui/screens/tour';
import { ARCADE_RACES } from './arcade-pick';
import { bonusResultCard, lostCard, overCard, pickCard, resumeCard, splashView, stageCard, victoryCard } from './tour-cards';
import { currentStage } from './tour-match';
import { advance, buildTour, startRun, TOUR_CONTINUES, TOUR_STAGES, type TourRun, type TourStage } from './tour-model';

const heroes = ARCADE_RACES.slice(0, 3);
const run = (over: Partial<TourRun> = {}): TourRun => ({ ...startRun(heroes, 7), ...over });
const firstStage = (r: TourRun): TourStage => {
  const s = buildTour(r.hero, r.seed)[0];
  if (!s) throw new Error('no stage');
  return s;
};
const btn =(root: HTMLElement, id: string): HTMLButtonElement => {
  const b = root.querySelector<HTMLButtonElement>(`#${id}`);
  if (!b) throw new Error(`no button #${id}`);
  return b;
};

describe('tour cards', () => {
  it('stageCard shows the stage facts and Fight fires onFight', () => {
    const r = run();
    const stage = firstStage(r);
    const onFight = vi.fn();
    const card = stageCard(r, stage, 'Stage 1', onFight);
    expect(card.id).toBe('tourStage');
    expect(card.textContent).toContain('Stage 1');
    for (const label of ['Location:', 'Opponent:', 'Hour:', 'Difficulty:', 'Continues:']) expect(card.textContent).toContain(label);
    expect(card.textContent).toContain(`${String(TOUR_CONTINUES)} of ${String(TOUR_CONTINUES)}`);
    btn(card, 'tourFight').click();
    expect(onFight).toHaveBeenCalledTimes(1);
  });

  it('splashView shows the title card: fights left, and the boss card on the last stage', () => {
    const r = run();
    const stages = buildTour(r.hero, r.seed);
    const first = splashView(r, stages[0] as TourStage);
    expect(first.querySelector('h1')?.textContent).toBe(`Stage 1 of ${String(TOUR_STAGES)}`);
    expect(first.querySelector('.vsStageSub')?.textContent).toBe('8 fights until the Void.');
    expect(first.dataset['boss']).toBeUndefined();
    const last = splashView(r, stages[TOUR_STAGES - 1] as TourStage);
    expect(last.querySelector('h1')?.textContent).toBe('Final stage');
    expect(last.dataset['boss']).toBe('true');
    expect(last.querySelector('.vsStageSub')?.textContent).toBe('The last boss waits alone.');
    const spent = splashView({ ...r, continues: 0 }, stages[TOUR_STAGES - 1] as TourStage);
    expect(spent.querySelector('.vsStageSub')?.textContent).toBe('The last boss waits alone. There is no second chance.');
  });

  it('splashView names the stage number and both sides', () => {
    const r = run();
    const stage = firstStage(r);
    const v = splashView(r, stage);
    expect(v.id).toBe('tourSplash');
    expect(v.textContent).toContain(`Stage 1 of ${String(TOUR_STAGES)}`);
    expect(v.textContent).toContain('You');
    expect(v.textContent).toContain('Opponent');
  });

  it('victoryCard shows the ending and Play again fires onAgain', () => {
    const onAgain = vi.fn();
    const card = victoryCard(run({ status: 'won', stage: TOUR_STAGES - 1 }), onAgain);
    expect(card.id).toBe(TOUR_ENDING_ID);
    btn(card, TOUR_AGAIN_ID).click();
    expect(onAgain).toHaveBeenCalledTimes(1);
  });

  it('overCard shows Game over and the stage, and Play again fires', () => {
    const onAgain = vi.fn();
    const card = overCard(run({ status: 'over', continues: 0 }), 'Stage 4', onAgain);
    expect(card.querySelector('h1')?.textContent).toBe('Game over');
    expect(card.textContent).toContain('The tour ended at Stage 4');
    btn(card, TOUR_AGAIN_ID).click();
    expect(onAgain).toHaveBeenCalledTimes(1);
  });

  it('lostCard fires Continue, and Give up asks twice as the pause menu does', () => {
    const onContinue = vi.fn();
    const onGiveUp = vi.fn();
    const card = lostCard(run({ status: 'lost', continues: 2 }), 'Stage 2', onContinue, onGiveUp);
    expect(card.querySelector('h1')?.textContent).toBe('Defeat at Stage 2');
    expect(card.textContent).toContain('2 of 3 continues left.');
    btn(card, 'tourContinue').click();
    expect(onContinue).toHaveBeenCalledTimes(1);
    const giveUp = btn(card, 'tourGiveUp');
    const status = card.querySelector('[role="status"]');
    expect(giveUp.textContent).toBe('Give up');
    expect(status?.textContent).toBe('');
    giveUp.click();
    expect(onGiveUp).not.toHaveBeenCalled();
    expect(giveUp.textContent).toBe('Really give up?');
    expect(status?.textContent).toBe('Press Give up again to confirm.');
    giveUp.click();
    expect(onGiveUp).toHaveBeenCalledTimes(1);
  });

  it('a double-click on Give up does not answer its own question', () => {
    const onGiveUp = vi.fn();
    const giveUp = btn(lostCard(run({ status: 'lost', continues: 2 }), 'Stage 2', vi.fn(), onGiveUp), 'tourGiveUp');
    for (const detail of [1, 2]) giveUp.dispatchEvent(new MouseEvent('click', { bubbles: true, detail }));
    expect(onGiveUp).not.toHaveBeenCalled();
    expect(giveUp.textContent).toBe('Really give up?');
    giveUp.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
    expect(onGiveUp).toHaveBeenCalledTimes(1);
  });

  it('with no continues left the defeat card says See results, on one press, and disables Continue', () => {
    const onContinue = vi.fn();
    const onGiveUp = vi.fn();
    const none = lostCard(run({ status: 'lost', continues: 0 }), 'Stage 2', onContinue, onGiveUp);
    expect(none.textContent).toContain('No continues left: the tour is over.');
    expect(none.textContent).not.toContain('Give up');
    expect(btn(none, 'tourContinue').disabled).toBe(true);
    btn(none, 'tourContinue').click();
    expect(onContinue).not.toHaveBeenCalled();
    expect(btn(none, 'tourGiveUp').textContent).toBe('See results');
    btn(none, 'tourGiveUp').click();
    expect(onGiveUp).toHaveBeenCalledTimes(1);
  });

  it('lostCard says that the retry is easier and how', () => {
    const text = (over: Partial<TourRun>): string =>
      lostCard(run({ status: 'lost', ...over }), 'Stage 4', vi.fn(), vi.fn()).textContent;
    // Stage 4 already has You up, so its first retry drops the opponent a level.
    expect(text({ stage: 3, continues: 3 })).toContain('Continue makes this fight easier: the opponent plays on Easy instead of Normal.');
    expect(text({ stage: 0, continues: 3 })).toContain('Continue makes this fight easier: your team gets "You up" (more life, damage and healing).');
    expect(text({ stage: 4, continues: 3 })).toContain(
      'Continue makes this fight easier: your team gets "You up" (more life, damage and healing) and the opponent plays on Easy instead of Normal.',
    );
    // Nothing left to lower: the card does not promise anything easier.
    expect(text({ stage: 0, continues: 2, retries: 1 })).not.toContain('easier:');
    expect(text({ stage: 0, continues: 2, retries: 1 })).toContain('Continue replays this fight at its easiest.');
    expect(text({ stage: 3, continues: 0, retries: 3 })).not.toContain('easi');
  });

  it('stageCard marks an eased retry in the difficulty line', () => {
    const fact = (over: Partial<TourRun>): string => {
      const r = run(over);
      return stageCard(r, currentStage(r), 'Stage 4', vi.fn()).querySelector('[data-fact="difficulty"]')?.textContent ?? '';
    };
    expect(fact({ stage: 3 })).toBe('Difficulty: Normal, You up');
    expect(fact({ stage: 3, continues: 2, retries: 1 })).toBe('Difficulty: Easy, You up (easier for this retry)');
  });

  it('resumeCard describes the saved run and fires Resume and New tour', () => {
    const onResume = vi.fn();
    const onNew = vi.fn();
    const card = resumeCard(advance(run(), true), onResume, onNew);
    expect(card.querySelector('h1')?.textContent).toBe('World Tour');
    expect(card.textContent).toContain(`stage 2 of ${String(TOUR_STAGES)}`);
    btn(card, 'tourResumeRun').click();
    btn(card, 'tourNew').click();
    expect(onResume).toHaveBeenCalledTimes(1);
    expect(onNew).toHaveBeenCalledTimes(1);
  });

  it('bonusResultCard shows the tier and score and Continue fires', () => {
    const onContinue = vi.fn();
    const final = { element: 'fire', ticksLeft: 0, smashed: 3, score: 600 } as Parameters<typeof bonusResultCard>[0];
    const card = bonusResultCard(final, 'bronze', onContinue);
    expect(card.querySelector('h1')?.textContent).toBe('Bonus Stage: Bronze');
    expect(card.textContent).toContain('600 points, 3 smashed.');
    btn(card, 'bonusContinue').click();
    expect(onContinue).toHaveBeenCalledTimes(1);
  });

  it('pickCard renders the pick screen and submitting Start tour passes the three heroes', () => {
    const onStart = vi.fn();
    const card = pickCard(onStart);
    document.body.append(card);
    expect(card.id).toBe('tourPick');
    const start = btn(card, 'tourStart');
    expect(card.querySelector('#tourRandom')).not.toBeNull();
    start.form?.requestSubmit();
    expect(onStart).toHaveBeenCalledTimes(1);
    const arg = onStart.mock.calls[0]?.[0] as Record<string, string>;
    expect(Object.keys(arg).sort()).toEqual(['hero1', 'hero2', 'hero3']);
    card.remove();
  });
});
