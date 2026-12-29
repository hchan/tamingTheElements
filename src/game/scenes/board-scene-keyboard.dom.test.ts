import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: { Scene: class { constructor(public key: string) {} } },
}));

const speak = vi.fn<(text: string, assertive: boolean) => void>();
vi.mock('../a11y/announcer', async (orig) => ({
  ...(await orig<typeof import('../a11y/announcer')>()),
  createLiveRegion: () => ({ speak, destroy: vi.fn() }),
}));

import { make } from './board-scene-testkit';
import { newBoardRun, type BoardRun } from '../app/board-run';
import type { BoardFrameModel } from '../app/board-frame';

let clock = 0;
let off: (() => void) | undefined;

beforeEach(() => {
  localStorage.clear();
  document.body.replaceChildren();
  speak.mockClear();
  clock = 10_000;
  vi.spyOn(performance, 'now').mockImplementation(() => clock);
});
afterEach(() => {
  off?.();
  vi.restoreAllMocks();
});

/**
 * A Board that hears the page's keys as Phaser's keyboard manager does (on the window, unless something cancelled them), with
 * the one button a Board page has beside the canvas.
 */
function started(run: BoardRun = newBoardRun(1)) {
  const m = make();
  const subs = new Map<string, ((...a: unknown[]) => void)[]>();
  const events = {
    on: (ev: string, fn: (...a: unknown[]) => void) => { subs.set(ev, [...(subs.get(ev) ?? []), fn]); },
    once: vi.fn(),
    off: vi.fn(),
    emit: (ev: string, ...a: unknown[]) => { for (const fn of subs.get(ev) ?? []) fn(...a); },
  };
  Object.assign(m.scene, { events });
  m.scene.create(run);
  const fullscreen = document.createElement('button');
  fullscreen.id = 'fullscreenToggle';
  document.body.append(fullscreen);
  const down = (e: KeyboardEvent): void => { if (!e.defaultPrevented) m.press(e.code, e.repeat, e.target); };
  const up = (e: KeyboardEvent): void => { m.release(e.code); };
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  off = () => {
    window.removeEventListener('keydown', down);
    window.removeEventListener('keyup', up);
    m.scene.shutdown();
  };
  const model = (): BoardFrameModel => (m.scene as unknown as { model: BoardFrameModel }).model;
  const frame = (): void => {
    clock += 2000; // past the announcer's gap
    m.scene.update(clock);
  };
  /** One key press and release on whatever has the focus, then a frame. */
  const tap = (code: string): void => {
    const at = document.activeElement ?? document.body;
    at.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true }));
    frame();
    at.dispatchEvent(new KeyboardEvent('keyup', { code, bubbles: true }));
  };
  /** Puts the cursor on a hero of the side to move. */
  const onOwnPiece = (): string => {
    const p = model().run.state.pieces.find((q) => q.side === model().run.state.turn);
    if (p === undefined) throw new Error('no piece');
    model().cursor = { x: p.x, y: p.y, selected: -1, targets: [] };
    return `${p.hero.id.charAt(0).toUpperCase()}${p.hero.id.slice(1)}`;
  };
  const sleep = (): void => { events.emit('sleep'); };
  const heard = (): string[] => speak.mock.calls.map((c) => c[0]);
  return { ...m, model, frame, tap, onOwnPiece, sleep, heard, fullscreen };
}

describe('Board keys with a button focused', () => {
  it.each(['Enter', 'NumpadEnter', 'Space'])('%s on the focused fullscreen button is the button\'s alone', (code) => {
    const b = started();
    b.onOwnPiece();
    b.fullscreen.focus();
    b.tap(code);
    expect(b.model().cursor.selected).toBe(-1);
    expect(document.activeElement).toBe(b.fullscreen);
  });

  it('a Board key takes the focus back to the board, so Enter chooses again', () => {
    const b = started();
    b.onOwnPiece();
    const { x } = b.model().cursor;
    b.fullscreen.focus();
    b.tap('ArrowRight');
    expect(b.model().cursor.x).not.toBe(x);
    expect(document.activeElement).toBe(document.body);
    b.onOwnPiece();
    b.tap('Enter');
    expect(b.model().cursor.selected).not.toBe(-1);
  });

  it('a key that is not the Board\'s leaves the focus on the button', () => {
    const b = started();
    b.fullscreen.focus();
    b.tap('KeyQ');
    expect(document.activeElement).toBe(b.fullscreen);
  });

  it('Enter on the focused button does not start a new game from the end card', () => {
    const b = started();
    b.tap('Backspace');
    b.tap('Backspace');
    b.fullscreen.focus();
    b.tap('Enter');
    expect(b.model().run.state.endedBy).toBe('concede');
  });

  it('a fight takes the focus off the button: Space and Enter attack there', () => {
    const b = started();
    b.fullscreen.focus();
    b.sleep();
    expect(document.activeElement).toBe(document.body);
  });
});

describe('Board changes are spoken', () => {
  it('letting a chosen hero go is said, and so is choosing it again straight away', () => {
    const b = started();
    b.frame();
    const hero = b.onOwnPiece();
    b.tap('Enter');
    b.tap('Escape');
    b.tap('Enter');
    b.tap('Escape');
    const lines = b.heard().slice(1);
    expect(lines).toHaveLength(4);
    expect(lines[0]).toMatch(new RegExp(`^${hero} selected, \\d+ targets?\\.$`));
    expect(lines[1]).toBe(`${hero} no longer selected.`);
    expect(lines.slice(2)).toEqual(lines.slice(0, 2));
  });

  it('Escape that drops both the give-up question and the chosen hero says both', () => {
    const b = started();
    b.frame();
    const hero = b.onOwnPiece();
    b.tap('Enter');
    b.tap('Backspace');
    b.tap('Escape');
    b.frame();
    expect(b.heard().join(' ')).toContain(`Give up cancelled. ${hero} no longer selected.`);
  });

  it('Escape with nothing chosen says nothing of a hero', () => {
    const b = started();
    b.frame();
    b.tap('Escape');
    expect(b.heard()).toHaveLength(1);
  });
});

describe('Board keys and browser shortcuts', () => {
  const heldOf = (scene: unknown): string[] => [...(scene as { keys: { held: Set<string> } }).keys.held];

  it.each([{ ctrlKey: true }, { metaKey: true }, { altKey: true }])('a key pressed with %o is the browser\'s, not the Board\'s', (mods) => {
    const b = started();
    b.onOwnPiece();
    const before = { ...b.model().cursor };
    b.press('ArrowRight', false, null, mods);
    b.press('Enter', false, null, mods);
    b.frame();
    expect(b.model().cursor).toEqual(before);
    expect(heldOf(b.scene)).toEqual([]);
  });

  it('a direction let go while Command is down (no key-up on a Mac) does not stay held', () => {
    const b = started();
    b.press('KeyD');
    b.press('MetaLeft', false, null, { metaKey: true });
    b.release('MetaLeft');
    expect(heldOf(b.scene)).toEqual([]);
  });
});
