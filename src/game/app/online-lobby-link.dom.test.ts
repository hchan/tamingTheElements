// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { showListButton } from './online-lobby-link';

describe('showListButton', () => {
  it('returns a wrapper with the lobbyShow button', () => {
    const wrap = showListButton(() => {});
    const btn = wrap.querySelector('button#lobbyShow') as HTMLButtonElement;
    expect(btn).not.toBeNull();
    expect(btn.type).toBe('button');
    expect(btn.textContent).toBe('Show open games');
  });
  it('click calls onClick once', () => {
    const onClick = vi.fn();
    const btn = showListButton(onClick).querySelector('button') as HTMLButtonElement;
    btn.click();
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});
