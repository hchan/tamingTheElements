// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createPauseDialog, type PauseDialog } from '../a11y/pause-dialog';
import { PRELOAD_READY } from '../scenes/launch';
import { ARCADE_KEYS_HINT_ID, dropKeysHint, keysHint } from './arcade-keys-hint';
import { CARD_WAIT_CAP_POLLS, FIGHT_OVER_EVENT, IDLE_POLL_MS, INTRO_FALLBACK_MS, afterArenaCreate, firstRunHint, firstRunSeen } from './first-run-hint';
import type { CharacterId } from '@core/index';
import { memory } from './first-run-hint-kit';
import { mountJoinIn } from './join-in-screen';

/** The words and buttons over a local fight while its pause menu is up (the menu covers them, so nothing there may move on). */

let dialog: PauseDialog | undefined;
const pauseMenu = (onResume: () => void = () => undefined): PauseDialog => {
  dialog = createPauseDialog({ onResume, onPause: () => undefined });
  return dialog;
};
const key = (target: EventTarget, init: KeyboardEventInit): void => {
  target.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init }));
};

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  dialog?.destroy();
  dialog = undefined;
  dropKeysHint();
  vi.useRealTimers();
  document.body.replaceChildren();
});

describe('the first-fight card under the pause menu', () => {
  const show = (): { card: HTMLElement; store: ReturnType<typeof memory> } => {
    const store = memory();
    const card = firstRunHint(store, 1000) as HTMLElement;
    document.body.append(card);
    return { card, store };
  };

  it('does not fade or count as seen while paused, and gets its full time again after', () => {
    const { card, store } = show();
    vi.advanceTimersByTime(400);
    pauseMenu().open();
    vi.advanceTimersByTime(60_000);
    expect(card.classList.contains('firstRunFade')).toBe(false);
    expect(firstRunSeen(store)).toBe(false);
    dialog?.close();
    vi.advanceTimersByTime(999);
    expect(firstRunSeen(store)).toBe(false);
    vi.advanceTimersByTime(1);
    expect(firstRunSeen(store)).toBe(true);
  });

  it('is not dismissed by the keys and clicks that pause, work the menu and resume', () => {
    const { card } = show();
    key(document, { key: 'P', code: 'KeyP', shiftKey: true });
    expect(card.classList.contains('firstRunFade')).toBe(false);
    const menu = pauseMenu();
    menu.open();
    const resume = document.getElementById('pauseResume') as HTMLElement;
    resume.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    key(resume, { key: 'Enter', code: 'Enter' });
    key(resume, { key: 'ArrowDown', code: 'ArrowDown' });
    expect(card.classList.contains('firstRunFade')).toBe(false);
    menu.close();
    key(document, { key: 'w', code: 'KeyW' });
    expect(card.classList.contains('firstRunFade')).toBe(true);
  });

  it('is not dismissed by a mouse click on the Pause button', () => {
    const { card, store } = show();
    const menu = pauseMenu();
    const pause = menu.button as HTMLButtonElement;
    document.body.append(pause);
    pause.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    menu.open();
    expect(card.classList.contains('firstRunFade')).toBe(false);
    expect(firstRunSeen(store)).toBe(false);
  });

  it('does not appear under a pause taken during the fight intro', () => {
    const subs = new Map<string, () => void>();
    const events = { once: (n: string, f: () => void) => void subs.set(n, f), off: (n: string) => void subs.delete(n) };
    const scene = { sys: { settings: { status: 5 } }, events };
    const go = vi.fn();
    afterArenaCreate({ scene: { getScene: () => scene }, events, registry: new Map() })(go);
    subs.get(PRELOAD_READY)?.();
    pauseMenu().open();
    vi.advanceTimersByTime(INTRO_FALLBACK_MS + IDLE_POLL_MS * CARD_WAIT_CAP_POLLS * 2);
    expect(go).not.toHaveBeenCalled();
    dialog?.close();
    vi.advanceTimersByTime(IDLE_POLL_MS);
    expect(go).toHaveBeenCalledTimes(1);
  });
});

describe('the two-player keys under the pause menu', () => {
  it('do not fade while paused, and get their full time again after', () => {
    const hint = keysHint(8000);
    document.body.append(hint);
    window.dispatchEvent(new Event(FIGHT_OVER_EVENT));
    vi.advanceTimersByTime(4000);
    pauseMenu().open();
    vi.advanceTimersByTime(60_000);
    expect(document.getElementById(ARCADE_KEYS_HINT_ID)?.style.opacity).not.toBe('0');
    dialog?.close();
    vi.advanceTimersByTime(7999);
    expect(hint.style.opacity).not.toBe('0');
    vi.advanceTimersByTime(1);
    expect(hint.style.opacity).toBe('0');
  });
});

describe('joining under the pause menu', () => {
  const mount = (): { onJoin: ReturnType<typeof vi.fn>; off: () => void } => {
    const onJoin = vi.fn();
    const host = document.createElement('div');
    document.body.append(host);
    return { onJoin, off: mountJoinIn(host, ['fiara', 'treenoc'] as CharacterId[], (h) => h, onJoin) };
  };
  const tiles = (): number => document.querySelectorAll('.joinInTile').length;

  it('the join key does nothing while paused', () => {
    const { off } = mount();
    pauseMenu().open();
    key(document.activeElement as HTMLElement, { key: 'j', code: 'KeyJ' });
    expect(tiles()).toBe(0);
    expect(document.activeElement?.id).toBe('pauseResume');
    dialog?.close();
    key(document, { key: 'j', code: 'KeyJ' });
    expect(tiles()).toBe(2);
    off();
  });

  it('Escape on a pause over the hero picker only resumes; the picker stays', () => {
    const { off } = mount();
    key(document, { key: 'j', code: 'KeyJ' });
    const onResume = vi.fn(() => { dialog?.close(); });
    pauseMenu(onResume).open();
    key(document.activeElement as HTMLElement, { key: 'Escape', code: 'Escape' });
    expect(onResume).toHaveBeenCalledTimes(1);
    expect(tiles()).toBe(2);
    off();
  });
});
