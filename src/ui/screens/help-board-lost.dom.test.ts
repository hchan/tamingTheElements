// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { helpScreen } from './help';

vi.mock('./help-board', () => {
  throw new Error('chunk gone');
});

afterEach(() => {
  document.body.replaceChildren();
});

describe('Help: the Board section whose file did not load', () => {
  it('says so and offers a page reload', async () => {
    const root = document.createElement('div');
    document.body.append(root);
    helpScreen().mount(root);
    const section = document.getElementById('helpBoardHeading')?.closest('section');
    await vi.waitFor(() => { expect(section?.textContent).toContain('This part could not load. Reload the page.'); }, { timeout: 5000 });
    expect([...section?.querySelectorAll('button') ?? []].map((b) => b.textContent)).toContain('Reload page');
  });
});
