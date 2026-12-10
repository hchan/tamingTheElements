// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { HELP_LINKS, helpLinkList } from './help';

describe('helpLinkList (DOM)', () => {
  it('puts the Done chip inside the Practice link when the lessons are finished', () => {
    const li = helpLinkList(true).querySelector('li[data-route=tutorial]');
    expect(li?.querySelector('a [data-testid=practiceDone]')).not.toBeNull();
    expect(li?.querySelector('[data-testid=practiceStart]')).toBeNull();
  });

  it('puts the Start here nudge beside the Practice link as a child of the li', () => {
    const li = helpLinkList(false).querySelector('li[data-route=tutorial]');
    const chip = li?.querySelector('[data-testid=practiceStart]');
    expect(chip?.parentElement).toBe(li);
    expect(li?.querySelector('a [data-testid]')).toBeNull();
  });

  it('renders one li per help link', () => {
    expect(helpLinkList(false).querySelectorAll('li')).toHaveLength(HELP_LINKS.length);
  });
});
