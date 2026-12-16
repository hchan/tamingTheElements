// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { mount } from './arcade-versus-kit';

// Moved from the since-deleted e2e spec menu-team-radio (QA r28): the 2v2 choice is a role=radio inside a radiogroup, never a button.
// happy-dom leaves HTMLOptionElement.label empty, so it is defined here as the browser does (the text content).
Object.defineProperty(HTMLOptionElement.prototype, 'label', {
  configurable: true,
  get(this: HTMLOptionElement): string {
    return this.textContent;
  },
});

afterEach(() => {
  document.body.replaceChildren();
});

describe('Team radiogroup (DOM)', () => {
  it('2v2 tag team is exactly one radio named "2v2 tag team" in the radiogroup, and no button has that name', () => {
    mount();
    const radios = [...document.querySelectorAll('[role="radiogroup"] [role="radio"]')].filter((r) => r.textContent === '2v2 tag team');
    expect(radios).toHaveLength(1);
    expect(radios[0]?.closest('[role="radiogroup"]')).not.toBeNull();
    const buttons = [...document.querySelectorAll('button:not([role])')].filter((b) => b.textContent === '2v2 tag team');
    expect(buttons).toHaveLength(0);
  });
});
