import { afterEach, describe, expect, it, vi } from 'vitest';
import { firstRunHint, firstRunSeen } from './first-run-hint';

describe('the first-fight card with browser storage blocked', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    document.body.replaceChildren();
  });

  it('stays away in the next fight after Got it, until the page goes', () => {
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError');
    });
    const card = firstRunHint();
    expect(card).not.toBeNull();
    document.body.append(card as HTMLElement);
    card?.querySelector('button')?.click();
    expect(firstRunSeen()).toBe(true);
    expect(firstRunHint()).toBeNull();
  });
});
