import { describe, expect, it } from 'vitest';
import { backHash, escapeOwner, shouldClickLinkOnSpace, shouldGoBack } from './keyboard';

const k = { key: 'Escape', defaultPrevented: false, targetTag: 'DIV', targetIsTextInput: false };
const sp = { key: ' ', defaultPrevented: false, targetTag: 'A', hasHref: true };

describe('keyboard audit 1218j', () => {
  it('shouldGoBack needs every condition', () => {
    expect(shouldGoBack(k)).toBe(true);
    expect(shouldGoBack({ ...k, key: 'Enter' })).toBe(false);
    expect(shouldGoBack({ ...k, defaultPrevented: true })).toBe(false);
    expect(shouldGoBack({ ...k, targetTag: 'TEXTAREA' })).toBe(false);
    expect(shouldGoBack({ ...k, targetTag: 'SELECT' })).toBe(false);
    expect(shouldGoBack({ ...k, targetTag: 'INPUT' })).toBe(true);
    expect(shouldGoBack({ ...k, targetIsTextInput: true })).toBe(false);
  });
  it('shouldClickLinkOnSpace needs every condition', () => {
    expect(shouldClickLinkOnSpace(sp)).toBe(true);
    expect(shouldClickLinkOnSpace({ ...sp, key: 'Spacebar' })).toBe(true);
    expect(shouldClickLinkOnSpace({ ...sp, key: 'Enter' })).toBe(false);
    expect(shouldClickLinkOnSpace({ ...sp, defaultPrevented: true })).toBe(false);
    expect(shouldClickLinkOnSpace({ ...sp, targetTag: 'BUTTON' })).toBe(false);
    expect(shouldClickLinkOnSpace({ ...sp, hasHref: false })).toBe(false);
  });
  it('backHash and escapeOwner unknown routes and empty string', () => {
    expect(backHash('')).toBe('#main');
    expect(backHash('Main')).toBe('#main');
    expect(escapeOwner('')).toBe('router');
    expect(escapeOwner('character')).toBe('router');
    expect(escapeOwner('Main')).toBe('router');
  });
});
