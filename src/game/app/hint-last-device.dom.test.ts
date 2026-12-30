// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installPadNav } from '@ui/pad-nav';
import { resetPadUsed } from '../platform/input/pad-used';
import { firstRunHint } from './first-run-hint';
import { memory } from './first-run-hint-kit';
import { ARCADE_RACES } from './arcade-pick';
import { stageCard } from './tour-cards';
import { buildTour, startRun } from './tour-model';

/** Pad words belong to whoever played with the pad last, not to anyone who ever touched one. */
let tick: (now: number) => void = () => undefined;
let down = -1;
let remove: () => void = () => undefined;
let now = 0;

beforeEach(() => {
  vi.stubGlobal('requestAnimationFrame', (fn: (t: number) => void) => { tick = fn; return 1; });
  vi.stubGlobal('cancelAnimationFrame', () => undefined);
  Object.defineProperty(navigator, 'getGamepads', {
    configurable: true,
    value: () => [{ index: 0, id: 'pad', connected: true, axes: [0, 0], buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: i === down })) }],
  });
  remove = installPadNav(document);
});
afterEach(() => {
  remove();
  down = -1;
  resetPadUsed();
  localStorage.clear();
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

const frame = (): void => { tick((now += 16)); };
const padPress = (): void => { frame(); down = 3; frame(); down = -1; frame(); };
const keyPress = (): void => { document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', code: 'ArrowDown', bubbles: true })); };

const firstRun = (): string => firstRunHint(memory(), undefined, () => undefined, true, undefined, true, ['Blast', 'Flame'])?.textContent ?? '';
const tourCaps = (): string[] => {
  const run = startRun(ARCADE_RACES.slice(0, 3), 7);
  const stage = buildTour(run.hero, run.seed)[0];
  if (!stage) throw new Error('no stage');
  return [...stageCard(run, stage, 'Stage 1', () => undefined).querySelectorAll('kbd')].map((k) => k.textContent);
};

describe.each([['first-fight card', () => firstRun().includes('left stick')], ['World Tour stage card', () => tourCaps().includes('Stick')]])('%s', (_name, namesPad) => {
  it('names the pad after a pad press', () => {
    padPress();
    expect(namesPad()).toBe(true);
  });

  it('names keys again once the player is back at the keyboard', () => {
    padPress();
    keyPress();
    expect(namesPad()).toBe(false);
  });
});
