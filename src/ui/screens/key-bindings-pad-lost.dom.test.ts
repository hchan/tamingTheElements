// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { keyBindingsScreen } from './key-bindings';

vi.mock('./pad-bindings-section', () => {
  throw new Error('chunk gone');
});

afterEach(() => {
  document.body.replaceChildren();
});

describe('Key Bindings: the gamepad section whose file did not load', () => {
  it('says so and offers a page reload', async () => {
    const root = document.createElement('div');
    document.body.append(root);
    const screen = keyBindingsScreen();
    screen.mount(root);
    await vi.waitFor(() => { expect(root.textContent).toContain('This part could not load. Reload the page.'); }, { timeout: 5000 });
    expect([...root.querySelectorAll('button')].map((b) => b.textContent)).toContain('Reload page');
    screen.unmount();
  });
});
