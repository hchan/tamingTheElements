import { describe, expect, it } from 'vitest';
import { DirRepeat, actionFromKey, actionFromPad } from './board-keys';

describe('board key and pad actions', () => {
  it.each([
    ['Enter', 'confirm'], ['Space', 'confirm'], ['Escape', 'cancel'], ['KeyR', 'reach'], ['Backspace', 'concede'],
  ])('key %s is %s', (k, a) => { expect(actionFromKey(k)).toBe(a); });
  it.each([[0, 'confirm'], [1, 'cancel'], [3, 'reach'], [8, 'concede']])('pad button %i is %s', (b, a) => { expect(actionFromPad(b)).toBe(a); });
  it('unknown key or button is undefined', () => {
    expect(actionFromKey('KeyZ')).toBeUndefined();
    expect(actionFromKey('constructor')).toBeUndefined();
    expect(actionFromPad(2)).toBeUndefined();
  });
});

describe('DirRepeat', () => {
  it('steps once on press, then repeats at 250 ms', () => {
    const r = new DirRepeat();
    expect(r.update('e', 0)).toBe('e');
    expect(r.update('e', 249)).toBeUndefined();
    expect(r.update('e', 250)).toBe('e');
    expect(r.update('e', 499)).toBeUndefined();
    expect(r.update('e', 500)).toBe('e');
  });
  it('release resets so the next press steps at once', () => {
    const r = new DirRepeat();
    r.update('n', 0);
    expect(r.update(undefined, 100)).toBeUndefined();
    expect(r.update('n', 120)).toBe('n');
    expect(r.update('n', 369)).toBeUndefined();
  });
  it('a changed direction steps at once', () => {
    const r = new DirRepeat();
    r.update('n', 0);
    expect(r.update('ne', 10)).toBe('ne');
  });
  it('reads held keys and pad axes through board-cursor', () => {
    expect(new DirRepeat().updateKeys(['ArrowUp', 'KeyD'], 0)).toBe('ne');
    expect(new DirRepeat().updatePad(0.9, 0, 0)).toBe('e');
    expect(new DirRepeat().updatePad(0.1, 0, 0)).toBeUndefined();
  });
});
