import { describe, expect, it, vi } from 'vitest';
import { JOIN_KEY, mountJoinIn } from './join-in-screen';
import { DEFAULT_PICK } from './arcade-pick';

describe('join-in picker focus', () => {
  it('focuses the first hero button on open and restores focus on Escape', () => {
    const host = document.createElement('div');
    document.body.append(host);
    const before = document.createElement('button');
    host.append(before);
    before.focus();
    expect(document.activeElement).toBe(before);
    const off = mountJoinIn(host, [DEFAULT_PICK.player, DEFAULT_PICK.enemy], (h) => h, vi.fn());
    document.dispatchEvent(new KeyboardEvent('keydown', { key: JOIN_KEY }));
    expect(document.activeElement).toBe(host.querySelector('#joinIn button'));
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(document.activeElement).toBe(before);
    off();
    host.remove();
  });
});
