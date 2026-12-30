// @vitest-environment happy-dom
// A fight keeps the keys it started with; a gamepad layout applies at once. Hints on screen must say what the fight reads
// after another tab saves either.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { controlSections } from '@ui/screens/help-controls';
import { createPauseDialog } from '../a11y/pause-dialog';
import { SEAT_DEVICE_EVENT } from '../platform/battle-window-events';
import { DEFAULT_BINDINGS, setBindings } from '../platform/input/bindings';
import { PAD_BINDINGS_KEY, setPadOverrides } from '../platform/input/pad-bindings';
import { notePadUsed, resetPadUsed } from '../platform/input/pad-used';
import { SAVE_KEY } from '../platform/storage/save-store';
import { dropKeysHint, keysHint } from './arcade-keys-hint';
import { firstRunHint } from './first-run-hint';
import { JOIN_IN_ID, mountJoinIn } from './join-in-screen';
import { createTrainingPage } from './training';
import { mountTutorial, SIM_EVENT, unmountTutorial } from './tutorial';

const fights = vi.hoisted(() => ({ restart: [] as (() => void)[] }));

vi.mock('../boot/webgl-check', () => ({ detectWebgl: () => true }));
vi.mock('./tutorial-setup', () => ({
  ABILITY_CMD: { primary: 16, secondary: 32 },
  tutorialLaunch: (_seed: number, _scene: unknown, o: { onRestart: () => void }) => {
    fights.restart.push(o.onRestart);
    return { arcadeView: () => undefined };
  },
}));
vi.mock('./training-setup', () => ({
  trainingSession: (run: (l: unknown) => void) => ({
    start: () => { run({}); }, reset: () => { run({}); }, dispose: () => undefined,
    setMode: () => undefined, setClip: () => undefined, setInfiniteMeter: () => undefined, setGhost: () => undefined, setForceHitStun: () => undefined,
  }),
}));
vi.mock('../boot/phaser-config', () => ({
  createGame: (host: HTMLElement) => {
    host.append(document.createElement('canvas'));
    return { destroy: () => undefined, events: { once: (_e: string, fn: () => void) => { queueMicrotask(fn); } } };
  },
}));

/** Dash, Trap and the first attack moved to keys no default names. */
const MOVED = { ...DEFAULT_BINDINGS, dash: ['KeyM'], trap: ['KeyK'], slot1: ['KeyZ'] };

function otherTabRebinds(): void {
  window.dispatchEvent(new StorageEvent('storage', {
    key: SAVE_KEY,
    oldValue: JSON.stringify({ keyBindings: DEFAULT_BINDINGS }),
    newValue: JSON.stringify({ keyBindings: MOVED }),
  }));
}

/** Attack to B, Second attack to A, Pause to button 18. */
function otherTabMovesPad(): void {
  localStorage.setItem(PAD_BINDINGS_KEY, JSON.stringify({ primary: 1, secondary: 0, pause: 18 }));
  window.dispatchEvent(new StorageEvent('storage', { key: PAD_BINDINGS_KEY }));
}

const pad = { index: 0, connected: true, axes: [0, 0, 0, 0], buttons: [] };
const text = (selector: string): string => document.querySelector(selector)?.textContent ?? '';

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  setBindings(DEFAULT_BINDINGS);
  setPadOverrides({});
  resetPadUsed();
  Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [] });
});
afterEach(() => {
  dropKeysHint();
  unmountTutorial();
  document.body.replaceChildren();
  setBindings(DEFAULT_BINDINGS);
  setPadOverrides({});
  fights.restart.length = 0;
  window.location.hash = '';
});

const usePad = (): void => {
  Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [pad] });
  notePadUsed();
};

describe('the two-player keys hint', () => {
  it('still names the keys the fight reads after a player swaps device', () => {
    const p = document.body.appendChild(keysHint(undefined, 2));
    const started = p.textContent;
    otherTabRebinds();
    for (const byPad of [true, false]) window.dispatchEvent(new CustomEvent(SEAT_DEVICE_EVENT, { detail: { side: 0, pad: byPad } }));
    expect(p.textContent).toBe(started);
  });

  it('follows a gamepad layout, which the fight reads at once', () => {
    usePad();
    const p = document.body.appendChild(keysHint(undefined, 2));
    otherTabMovesPad();
    expect(p.textContent).toContain('B attack, A attack 2');
  });
});

describe('the pause screen', () => {
  it('redraws an open controls list and its pad line', () => {
    usePad();
    const dialog = createPauseDialog({
      onResume: () => undefined,
      keys: () => ({ heads: ['Action', 'Gamepad'], rows: (controlSections(DEFAULT_BINDINGS)[2]?.rows ?? []).map((r) => [r.action, r.keys]) }),
    });
    dialog.open();
    const before = [text('#pauseKeys'), text('#pauseHint')];
    const held = document.activeElement;
    otherTabMovesPad();
    expect(text('#pauseKeys')).not.toBe(before[0]);
    expect(text('#pauseHint')).toContain('press Button 18 or B');
    expect(document.activeElement).toBe(held);
    dialog.destroy();
  });
});

describe('the first-fight card', () => {
  it.each([['tall', 900], ['short', 600]])('follows a gamepad layout in a %s window', (_name, height) => {
    usePad();
    vi.stubGlobal('innerHeight', height);
    const card = firstRunHint();
    document.body.append(card as HTMLElement);
    const before = card?.textContent ?? '';
    otherTabMovesPad();
    expect(card?.textContent).not.toBe(before);
    vi.unstubAllGlobals();
  });
});

describe('Practice', () => {
  const start = async (): Promise<void> => {
    mountTutorial(document.body.appendChild(document.createElement('div')));
    await vi.waitFor(() => { expect(text('#tutorialTitle')).toContain('Lesson 1'); });
  };

  it('names the new keys in a fight restarted after a rebind, which reads them', async () => {
    await start();
    otherTabRebinds();
    fights.restart[0]?.();
    await vi.waitFor(() => { expect(fights.restart).toHaveLength(2); expect(text('#tutorialTitle')).toContain('Lesson 1'); });
    window.dispatchEvent(new CustomEvent(SIM_EVENT, { detail: { kind: 'hit', ability: 3 } }));
    expect(document.body.textContent).toMatch(/on K\./);
  });

  it('keeps naming the old keys in the fight that still reads them', async () => {
    await start();
    otherTabRebinds();
    window.dispatchEvent(new CustomEvent(SIM_EVENT, { detail: { kind: 'hit', ability: 3 } }));
    expect(document.body.textContent).not.toMatch(/on K\./);
  });

  it('follows a gamepad layout on the lesson card', async () => {
    usePad();
    await start();
    expect(document.body.textContent).toContain('this slot is B');
    otherTabMovesPad();
    expect(document.body.textContent).toContain('this slot is A');
  });
});

describe('Training', () => {
  it('reads held keys as the running fight does, and by the new keys once the fight is reset', async () => {
    const page = createTrainingPage(document, () => ({ run: () => undefined, stop: () => undefined }), { list: () => Promise.resolve([]) });
    document.body.append(page.root);
    await vi.dynamicImportSettled();
    const hold = (code: string): string => {
      document.dispatchEvent(new KeyboardEvent('keydown', { code }));
      const shown = text('#trainingInputKeys');
      document.dispatchEvent(new KeyboardEvent('keyup', { code }));
      return shown;
    };
    expect(hold('KeyM')).toBe('·');
    otherTabRebinds();
    expect(hold('KeyM')).toBe('·');
    page.root.querySelector<HTMLButtonElement>('[data-row="reset"]')?.click();
    expect(hold('KeyM')).toContain('Dash');
    page.dispose();
  });
});

describe('the join-in prompt', () => {
  it('keeps naming the key that opens it after a rebind', () => {
    const host = document.body.appendChild(document.createElement('div'));
    const off = mountJoinIn(host, ['fiara'] as never, (h) => h, () => undefined);
    otherTabRebinds();
    expect(text(`#${JOIN_IN_ID}`)).toContain('(J');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'j', code: 'KeyJ' }));
    expect(document.querySelector('.joinInPick')).not.toBeNull();
    off();
  });
});
