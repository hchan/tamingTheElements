// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { appendEarnedTitle } from './tour-summary';

describe('appendEarnedTitle', () => {
  it('adds the Settings-worded title line for a titled chapter', async () => {
    const card = document.createElement('div');
    await appendEarnedTitle(card, () => Promise.resolve(3));
    expect(card.querySelector('#tourPlayerTitle')?.textContent).toBe('Title: Tide Caller');
  });

  it('adds nothing when there is no title or no save', async () => {
    const a = document.createElement('div');
    const b = document.createElement('div');
    await appendEarnedTitle(a, () => Promise.resolve(0));
    await appendEarnedTitle(b, () => Promise.resolve(null));
    expect(a.children).toHaveLength(0);
    expect(b.children).toHaveLength(0);
  });

  it('resolves and leaves the card unchanged when the load rejects', async () => {
    const card = document.createElement('div');
    await expect(appendEarnedTitle(card, () => Promise.reject(new Error('boom')))).resolves.toBeUndefined();
    expect(card.children).toHaveLength(0);
  });
});
