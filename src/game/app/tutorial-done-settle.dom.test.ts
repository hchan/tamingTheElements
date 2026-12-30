// @vitest-environment happy-dom
// The done card takes the focus in the middle of a fight, and Space and Enter are the attack keys: a press already on its way must not leave.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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
// One event finishes the lessons: the done card is under test.
vi.mock('./tutorial-steps', async (original) => ({
  ...(await original<typeof import('./tutorial-steps')>()),
  advance: (progress: object) => ({ ...progress, index: 99 }),
}));

let now = 0;
beforeEach(() => {
  now = 10_000;
  vi.spyOn(performance, 'now').mockImplementation(() => now);
  localStorage.clear();
  window.location.hash = 'tutorial';
});
afterEach(() => {
  unmountTutorial();
  vi.restoreAllMocks();
  document.body.replaceChildren();
  window.location.hash = '';
});

async function finish(): Promise<void> {
  const container = document.createElement('div');
  document.body.append(container);
  mountTutorial(container);
  await vi.waitFor(() => { expect(document.querySelector('#tutorialSkip')).not.toBeNull(); });
  window.dispatchEvent(new CustomEvent(SIM_EVENT, { detail: { kind: 'super' } }));
  expect(document.activeElement?.id).toBe('tutorialSkip');
}

/** A key press on the focused button, clicking it as a browser does unless the press was refused. */
function press(key: string, afterMs: number, repeat = false): void {
  now += afterMs;
  const on = document.activeElement as HTMLElement;
  if (on.dispatchEvent(new KeyboardEvent('keydown', { key, repeat, bubbles: true, cancelable: true }))) on.click();
}

describe('the done card of the lessons', () => {
  it.each(['Enter', ' '])('ignores a mashed %j, and takes it after a rest', async (key) => {
    await finish();
    press(key, 100);
    press(key, 200);
    expect(window.location.hash).toBe('#tutorial');
    press(key, 600);
    expect(window.location.hash).toBe('#help');
  });
});
