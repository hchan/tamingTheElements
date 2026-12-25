import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { abilitySlugAt, ARCADE_SNAG_SLOT, getCharacter, SNAG_ABILITY } from '@core/index';
import { createPadNav } from '@ui/pad-nav';
import { createPauseDialog, type PauseDialog } from '../a11y/pause-dialog';
import { notePadUsed, resetPadUsed } from '../platform/input/pad-used';
import { ARCADE_RACES } from './arcade-pick';
import { heroDrillSteps } from './hero-drill-steps';
import { mountTutorial, SIM_EVENT, unmountTutorial } from './tutorial';
import { padHint } from './tutorial-pad';

/** A player with only a gamepad, on the lesson card over a live fight. Phaser is stood in for by a canvas. */
vi.mock('../platform/hero-lesson-done');
vi.mock('../platform/tutorial-setting');
vi.mock('../boot/webgl-check', () => ({ detectWebgl: () => true }));
vi.mock('./tutorial-setup', () => ({
  ABILITY_CMD: { primary: 16, secondary: 32 },
  tutorialLaunch: () => ({ arcadeView: () => undefined }),
}));
vi.mock('../boot/phaser-config', () => ({
  createGame: (host: HTMLElement) => {
    host.append(document.createElement('canvas'));
    return { destroy: () => undefined, events: { once: () => undefined } };
  },
}));

const A = 0;
const DOWN = 13;
const START = 9;
let down: number[] = [];
let nav: ReturnType<typeof createPadNav>;
let now = 0;
let dialog: PauseDialog | undefined;

const poll = (): void => { nav((now += 16)); };
const press = (button: number): void => {
  down = [button];
  poll();
  down = [];
  poll();
  poll();
};
const hint = (): HTMLElement | null => document.querySelector<HTMLElement>('#tutorialPad');
const title = (): string => document.querySelector('#tutorialTitle')?.textContent ?? '';
const send = (detail: { kind: string; ability?: number }): void => { window.dispatchEvent(new CustomEvent(SIM_EVENT, { detail })); };

async function mount(hash: string): Promise<void> {
  window.location.hash = hash;
  const container = document.createElement('div');
  document.body.append(container);
  mountTutorial(container);
  await vi.waitFor(() => { expect(hint()).not.toBeNull(); });
}
/** As the arena does: its own pause dialog, over the lesson. */
function pause(): PauseDialog {
  dialog = createPauseDialog({ onResume: vi.fn() });
  dialog.open();
  return dialog;
}

beforeEach(() => {
  resetPadUsed();
  down = [];
  Object.defineProperty(navigator, 'getGamepads', {
    configurable: true,
    value: () => [{ index: 0, connected: true, axes: [0, 0], buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: down.includes(i), value: 0 })) }],
  });
  nav = createPadNav(document);
});
afterEach(() => {
  dialog?.destroy();
  dialog = undefined;
  unmountTutorial();
  document.body.replaceChildren();
  window.location.hash = '';
});

describe('the gamepad line of a lesson', () => {
  const step = { id: 'attack', scene: 'fire', title: 't', prompt: 'p', target: { kind: 'ability', which: 'secondary' } } as const;

  it('names the bound buttons of the slot and of the way out', () => {
    expect(padHint(step, 'Skip practice', {})).toBe('Gamepad: this slot is B. To leave, press Start, then choose Skip practice.');
    expect(padHint(step, 'Skip practice', { secondary: 5, pause: 8 })).toBe('Gamepad: this slot is RB. To leave, press Back, then choose Skip practice.');
    expect(padHint({ ...step, target: null }, 'Skip drill', {})).toBe('Gamepad: press Start, then choose Skip drill.');
    expect(padHint(undefined, 'Back to Help', {})).toBe('Gamepad: press Start, then choose Back to Help.');
  });

  it('appears on the card once a pad is pressed, not for a keyboard player', async () => {
    await mount('tutorial');
    expect(hint()?.hidden).toBe(true);
    poll();
    press(DOWN); // in the fight: the menu keys stay out, the press is still seen
    expect(hint()?.hidden).toBe(false);
    expect(hint()?.textContent).toBe('Gamepad: this slot is B. To leave, press Start, then choose Skip practice.');
  });
});

describe('leaving the lesson by pad', () => {
  it('Skip practice is in the pause dialog and A presses it', async () => {
    await mount('tutorial');
    poll();
    pause();
    for (let i = 0; i < 8 && document.activeElement?.id !== 'pauseSkip'; i++) press(DOWN);
    expect(document.activeElement?.textContent).toBe('Skip practice');
    press(A);
    expect(window.location.hash).toBe('#help');
  });

  it('is gone from the dialog after the lesson page is left', async () => {
    await mount('tutorial');
    unmountTutorial();
    pause();
    expect(document.querySelector('#pauseSkip')).toBeNull();
  });

  it('keeps the done card while the fight goes on, and the dialog offers the way back', async () => {
    const hero = ARCADE_RACES.find((h) => heroDrillSteps(h).every((s) => !s.use));
    if (!hero) throw new Error('no released hero with two hitting boxes');
    await mount(`tutorial?hero=${hero}`);
    notePadUsed();
    const defIdx = (slug: string): number => {
      for (let i = 0; i < 400; i++) if (abilitySlugAt(i) === slug) return i;
      throw new Error(`no def for ${slug}`);
    };
    for (const s of heroDrillSteps(hero)) {
      if (s.id === 'super') { send({ kind: 'super' }); continue; }
      const box = s.id === 'attack' ? 0 : 1;
      const slug = ARCADE_SNAG_SLOT[hero] === box ? SNAG_ABILITY : getCharacter(hero).abilities[box];
      send({ kind: 'hit', ability: defIdx(slug ?? '') });
    }
    expect(title()).toBe('Practice complete');
    send({ kind: 'hit' });
    expect(document.querySelector<HTMLElement>('#tutorialCard')?.hidden).toBe(false);
    expect(title()).toBe('Practice complete');
    const back = document.querySelector('#tutorialSkip')?.textContent ?? '';
    expect(hint()?.textContent).toBe(`Gamepad: press Start, then choose ${back}.`);
    pause();
    expect(document.querySelector('#pauseSkip')?.textContent).toBe(back);
    press(START); // Start is the arena's, never a menu key
    expect(dialog?.isOpen).toBe(true);
  });
});
