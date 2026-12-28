// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { resetPadUsed, notePadUsed } from '../platform/input/pad-used';
import { setPadOverrides } from '../platform/input/pad-bindings';
import { DEFAULT_BINDINGS } from '../platform/input/bindings';
import { firstRunHint } from './first-run-hint';
import { memory } from './first-run-hint-kit';
import { ARCADE_RACES } from './arcade-pick';
import { stageCard } from './tour-cards';
import { buildTour, startRun } from './tour-model';

/** A player who has pressed a gamepad button is told the gamepad's buttons, not keyboard keys. */
afterEach(() => {
  resetPadUsed();
  setPadOverrides({});
  localStorage.clear();
  document.body.replaceChildren();
});

const height = (h: number): void => { Object.defineProperty(window, 'innerHeight', { configurable: true, value: h }); };
const card = (bindings?: typeof DEFAULT_BINDINGS): string =>
  firstRunHint(memory(), undefined, () => undefined, true, undefined, true, ['Blast', 'Flame'], bindings)?.textContent ?? '';
const KEY_WORDS = /\bW\b|Space|Shift|\bwith 1\b|\bpress 4\b/;

describe('the first-fight card for a gamepad player', () => {
  it.each([720, 1080])('names pad buttons and no keys on a %i px high window', (h) => {
    height(h);
    notePadUsed();
    const text = card();
    expect(text).toContain('left stick or d-pad');
    for (const part of ['Blast', 'Flame', 'Dash', 'Guard', 'Super', 'Tag', 'RB', 'LT', 'RT', 'LB']) expect(text).toContain(part);
    expect(text).not.toMatch(KEY_WORDS);
    expect(text).not.toContain('Every key');
  });

  it('follows a rebound button', () => {
    height(1080);
    notePadUsed();
    setPadOverrides({ swap2: 2, weather: 5 });
    expect(card()).toContain('Dash with X');
  });

  it('keeps the keys for a keyboard player, and for two players whose keys are passed in', () => {
    height(1080);
    expect(card()).toContain('Space');
    notePadUsed();
    expect(card(DEFAULT_BINDINGS)).toContain('Space');
  });
});

describe('the World Tour stage card for a gamepad player', () => {
  const caps = (): string[] => {
    const run = startRun(ARCADE_RACES.slice(0, 3), 7);
    const stage = buildTour(run.hero, run.seed)[0];
    if (!stage) throw new Error('no stage');
    return [...stageCard(run, stage, 'Stage 1', () => undefined).querySelectorAll('kbd')].map((k) => k.textContent);
  };

  it('shows pad buttons in the Controls row', () => {
    notePadUsed();
    const shown = caps();
    expect(shown).toEqual(expect.arrayContaining(['Stick', 'A', 'B', 'RB', 'LT', 'RT', 'LB']));
    expect(shown).not.toContain('W');
    expect(shown).not.toContain('Space');
  });

  it('shows keys to a keyboard player', () => {
    expect(caps()).toContain('W');
  });
});
