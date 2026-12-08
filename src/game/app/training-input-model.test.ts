import { describe, expect, it } from 'vitest';
import { DEFAULT_BINDINGS, rebind } from '../platform/input/bindings';
import { heldInput } from './training-input-model';

describe('heldInput', () => {
  it('shows a neutral display for no codes', () => {
    expect(heldInput([], DEFAULT_BINDINGS)).toEqual({ arrow: '', buttons: [], text: '·', spoken: 'no input' });
  });

  it('maps the eight directions from default codes', () => {
    const arrow = (...c: string[]): string => heldInput(c, DEFAULT_BINDINGS).arrow;
    expect(arrow('KeyW')).toBe('↑');
    expect(arrow('KeyS')).toBe('↓');
    expect(arrow('KeyA')).toBe('←');
    expect(arrow('KeyD')).toBe('→');
    expect(arrow('KeyW', 'KeyA')).toBe('↖');
    expect(arrow('KeyW', 'KeyD')).toBe('↗');
    expect(arrow('KeyS', 'KeyA')).toBe('↙');
    expect(arrow('KeyS', 'KeyD')).toBe('↘');
  });

  it('cancels opposing directions per axis', () => {
    expect(heldInput(['KeyW', 'KeyS'], DEFAULT_BINDINGS).text).toBe('·');
    expect(heldInput(['KeyA', 'KeyD'], DEFAULT_BINDINGS).arrow).toBe('');
    expect(heldInput(['KeyW', 'KeyS', 'KeyD'], DEFAULT_BINDINGS).arrow).toBe('→');
  });

  it('treats several codes for one action as one press', () => {
    expect(heldInput(['ArrowUp', 'KeyW'], DEFAULT_BINDINGS).arrow).toBe('↑');
    const r = heldInput(['Digit1', 'Space'], DEFAULT_BINDINGS);
    expect(r.buttons).toEqual(['slot1']);
    expect(r.text).toBe('Primary Ability');
  });

  it('ignores unknown codes', () => {
    expect(heldInput(['KeyP', 'F13', ''], DEFAULT_BINDINGS)).toEqual({ arrow: '', buttons: [], text: '·', spoken: 'no input' });
  });

  it('lists buttons in GAME_ACTIONS order, not press order, joined after the arrow', () => {
    const r = heldInput(['KeyC', 'Digit2', 'KeyD'], DEFAULT_BINDINGS);
    expect(r.buttons).toEqual(['slot2', 'capture']);
    expect(r.text).toBe('→ + Secondary Ability + Snag');
    expect(r.spoken).toBe(r.text);
  });

  it('accepts any iterable of codes', () => {
    expect(heldInput(new Set(['KeyC']), DEFAULT_BINDINGS).buttons).toEqual(['capture']);
  });

  it('follows rebound bindings and drops the old codes', () => {
    const b = rebind(DEFAULT_BINDINGS, 'capture', ['KeyJ']);
    expect(heldInput(['KeyJ'], b).buttons).toEqual(['capture']);
    expect(heldInput(['KeyC'], b).buttons).toEqual([]);
    const moved = rebind(DEFAULT_BINDINGS, 'up', ['KeyI']);
    expect(heldInput(['KeyI'], moved).arrow).toBe('↑');
    expect(heldInput(['KeyW'], moved).arrow).toBe('');
  });

  it('resolves the shared Digit5 code to the first action only', () => {
    expect(heldInput(['Digit5'], DEFAULT_BINDINGS).buttons).toEqual(['slot5']);
  });
});
