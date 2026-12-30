/** Key records as the game wrote them before the 2026-12-12 number-row remap (every action listed, no `_v` marker). */
import { describe, expect, it } from 'vitest';
import { DEFAULT_BINDINGS, actionForCode, parseBindings } from './bindings';
import { KEYS_MOVED_KEY, decideKeysMovedNote } from './keys-moved-note';
import { createMemoryStorage } from '../storage/save-store';

/** The defaults of 7fcd01811a^. */
const OLD: Record<string, string[]> = {
  up: ['ArrowUp', 'KeyW'],
  down: ['ArrowDown', 'KeyS'],
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  slot1: ['Digit1', 'Space'],
  slot2: ['Digit2', 'Enter'],
  slot3: ['Digit3'],
  slot4: ['Digit4'],
  slot5: ['Digit5'],
  capture: ['KeyC'],
  super: ['KeyX', 'Digit9'],
  dash: ['KeyE', 'Digit7'],
  guard: ['KeyQ', 'Digit8'],
  weather: ['KeyR', 'Digit6'],
  charge: ['KeyH', 'Digit5'],
  trap: ['KeyZ', 'Digit0'],
  elemental: ['KeyV', 'Minus'],
  cleanse: ['Equal'],
  run: ['Backquote'],
  benchHeal: ['BracketLeft'],
};

/** The fighting-game preset of the same commit. */
const OLD_SF: Record<string, string[]> = {
  ...OLD,
  slot1: ['KeyJ', 'Space'],
  slot2: ['KeyK', 'Enter'],
  slot3: ['KeyN', 'Digit3'],
  slot4: ['KeyM', 'Digit4'],
  slot5: ['Comma', 'Digit5'],
  dash: ['KeyL', 'Digit7'],
  guard: ['KeyI', 'Digit8'],
  super: ['KeyO', 'Digit9'],
  weather: ['KeyU', 'Digit6'],
  charge: ['KeyH', 'KeyB'],
  trap: ['KeyP', 'Digit0'],
  elemental: ['KeyY', 'Minus'],
  cleanse: ['Semicolon', 'Equal'],
};

describe('an old key record with one rebound letter', () => {
  it('keeps Tag 1 on a key when the rebound Super still holds its new number', () => {
    const b = parseBindings({ ...OLD, super: ['KeyG', 'Digit9'] });
    expect(b.super).toEqual(['KeyG', 'Digit9']);
    expect(b.slot3).toEqual(['Digit3']);
    expect(actionForCode(b, 'Digit3')).toBe('slot3');
    expect(b.trap).toEqual(['KeyZ']);
  });

  it('keeps Tag 2 on a key when the rebound Trap still holds its new number', () => {
    const b = parseBindings({ ...OLD, trap: ['KeyG', 'Digit0'] });
    expect(b.trap).toEqual(['KeyG', 'Digit0']);
    expect(b.slot4).toEqual(['Digit4']);
    expect(b.weather).toEqual(['KeyR']);
  });

  it('still moves the untouched tags when nothing holds their new numbers', () => {
    const b = parseBindings(OLD);
    expect([b.slot3, b.slot4]).toEqual([DEFAULT_BINDINGS.slot3, DEFAULT_BINDINGS.slot4]);
  });
});

describe('the number-keys-moved note', () => {
  const state = (raw: unknown): string | null => {
    const s = createMemoryStorage({ 'tte.firstRunHint': '1' });
    decideKeysMovedNote(raw, s);
    return s.getItem(KEYS_MOVED_KEY);
  };

  it('is not shown to a fighting-game preset player, whose keys did not move', () => {
    expect(parseBindings(OLD_SF)).toEqual(OLD_SF);
    expect(state(OLD_SF)).toBe('no');
  });

  it('is shown when some of the stored keys did move', () => {
    expect(state(OLD)).toBe('pending');
  });
});
