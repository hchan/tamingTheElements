// @vitest-environment happy-dom
// A hero drill and the lessons go back to the screen they were opened from, by Escape, by Skip and by the button on the done card.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { noteRouteChange } from '@ui/keyboard';
import { defaultScreens, startRouter } from '@ui/router';
import { mountTutorial, SIM_EVENT, unmountTutorial } from './tutorial';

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
// Any sim event finishes a hero drill: the done card is what is under test, not the drill's steps.
vi.mock('./hero-drill-steps', async (original) => ({
  ...(await original<typeof import('./hero-drill-steps')>()),
  advanceDrill: (progress: object, _hero: unknown, steps: readonly unknown[]) => ({ ...progress, index: steps.length }),
}));

// The same for the plain lessons (99: past the last one).
vi.mock('./tutorial-steps', async (original) => ({
  ...(await original<typeof import('./tutorial-steps')>()),
  advance: (progress: object) => ({ ...progress, index: 99 }),
}));

let container: HTMLElement;
let stopRouter: (() => void) | undefined;

beforeEach(() => {
  localStorage.clear();
  window.history.replaceState(null, '', '#main');
  container = document.createElement('div');
  document.body.append(container);
  stopRouter = startRouter(document.createElement('div'), defaultScreens());
});

afterEach(() => {
  unmountTutorial();
  stopRouter?.();
  document.body.replaceChildren();
});

const changed = (): Promise<void> =>
  new Promise((resolve) => { window.addEventListener('hashchange', () => { resolve(); }, { once: true }); });

async function goto(hash: string): Promise<void> {
  const done = changed();
  window.location.hash = hash;
  await done;
}

/** Opens `hash` from `from` (null: the address of a fresh page, so no screen came before) and waits for the lesson card. */
async function open(from: string | null, hash: string): Promise<void> {
  if (from === null) {
    stopRouter?.();
    noteRouteChange('loading', 'tutorial'); // an earlier test's way in is forgotten, as on a fresh page
    window.history.replaceState(null, '', hash);
    stopRouter = startRouter(document.createElement('div'), defaultScreens());
  } else {
    if (window.location.hash !== from) await goto(from);
    await goto(hash);
  }
  mountTutorial(container);
  await vi.waitFor(() => { expect(document.querySelector('#tutorialSkip')).not.toBeNull(); });
}

const skip = (): HTMLButtonElement => document.querySelector<HTMLButtonElement>('#tutorialSkip') as HTMLButtonElement;

async function leaveBy(way: 'Escape' | 'button'): Promise<string> {
  const done = changed();
  if (way === 'button') skip().click();
  else document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
  await done;
  return window.location.hash;
}

const DRILL = '#tutorial?hero=fiara';

describe.each([
  ['#play', '#play', 'Back to World Tour', 'World Tour'],
  ['#versus', '#versus', 'Back to Versus', 'Versus'],
  ['#help', '#help', 'Back to Help', 'Versus'],
  [null, '#versus', 'Back to Versus', 'Versus'],
])('a hero drill opened from %s', (from, back, label, pickIn) => {
  it.each(['Escape', 'button'] as const)('leaves by %s to where it came from', async (way) => {
    await open(from, DRILL);
    expect(await leaveBy(way)).toBe(back);
  });

  it('names that place on the done card and its button goes there', async () => {
    await open(from, DRILL);
    window.dispatchEvent(new CustomEvent(SIM_EVENT, { detail: { kind: 'super' } }));
    expect(skip().textContent).toBe(label);
    expect(document.querySelector('#tutorialCard')?.textContent).toContain(`Pick this hero in ${pickIn} and try it for real.`);
    expect(await leaveBy('button')).toBe(back);
  });
});

// A bare "Skip" beside "1 of 11" read as skipping one step, but it leaves all of them.
describe('the leave button says what it leaves', () => {
  it.each([
    ['#tutorial', 'Skip practice'],
    [DRILL, 'Skip drill'],
  ])('on %s it reads "%s"', async (hash, label) => {
    await open('#help', hash);
    expect(skip().textContent).toBe(label);
  });
});

describe('the plain lessons', () => {
  it.each([['#help'], [null]])('opened from %s still leave for Help', async (from) => {
    await open(from, '#tutorial');
    expect(await leaveBy('Escape')).toBe('#help');
  });

  // The main menu's "New here? Practice teaches the moves." line: the player has not seen Help.
  it.each(['Escape', 'button'] as const)('opened from the main menu leave by %s back to it', async (way) => {
    await open('#main', '#tutorial');
    expect(await leaveBy(way)).toBe('#main');
  });

  it('opened from the main menu name it on the done card', async () => {
    await open('#main', '#tutorial');
    window.dispatchEvent(new CustomEvent(SIM_EVENT, { detail: { kind: 'super' } }));
    expect(skip().textContent).toBe('Back to Main Menu');
  });
});
