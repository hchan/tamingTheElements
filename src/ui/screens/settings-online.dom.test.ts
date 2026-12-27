// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { GUEST_TOKEN_KEY } from '../../game/platform/guest-token-store';
import { onlineGuestControls } from './settings-online';

describe('onlineGuestControls', () => {
  it('renders one "Forget online guest" button and an empty status note', () => {
    const box = onlineGuestControls({ removeItem: vi.fn() });
    expect(box.className).toBe('settingsGroup');
    const btn = box.querySelector<HTMLButtonElement>('button#forgetOnlineGuest');
    expect(btn?.textContent).toBe('Forget online guest');
    expect(btn?.type).toBe('button');
    expect(box.querySelector('[role="status"]')?.textContent).toBe('');
  });

  it('click removes the guest token key and announces it', () => {
    vi.useFakeTimers();
    const removeItem = vi.fn();
    const box = onlineGuestControls({ removeItem });
    box.querySelector('button')?.click();
    vi.runAllTimers();
    vi.useRealTimers();
    expect(removeItem).toHaveBeenCalledExactlyOnceWith(GUEST_TOKEN_KEY);
    expect(box.querySelector('[role="status"]')?.textContent).toBe(' Online guest forgotten.');
  });

  it('is a native button: Enter/Space activate via click, so no custom key handler is needed', () => {
    const box = onlineGuestControls({ removeItem: vi.fn() });
    expect(box.querySelector('button')?.tabIndex).toBe(0);
  });

  it('says it could not forget when removeItem throws', () => {
    vi.useFakeTimers();
    const throwing = onlineGuestControls({ removeItem: () => { throw new Error('denied'); } });
    throwing.querySelector('button')?.click();
    vi.runAllTimers();
    vi.useRealTimers();
    expect(throwing.querySelector('[role="status"]')?.textContent).toContain('Could not');
    expect(throwing.querySelector('[role="status"]')?.textContent).not.toContain('forgotten');
  });

  it('says it again on a second press: the note is emptied, then filled a moment later', () => {
    vi.useFakeTimers();
    const box = onlineGuestControls({ removeItem: vi.fn() });
    const note = box.querySelector('[role="status"]');
    box.querySelector('button')?.click();
    vi.runAllTimers();
    box.querySelector('button')?.click();
    expect(note?.textContent).toBe('');
    vi.runAllTimers();
    expect(note?.textContent).toBe(' Online guest forgotten.');
    vi.useRealTimers();
  });
});
