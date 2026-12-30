// @vitest-environment happy-dom
// One dropped request for the Board section's code file is asked for again, as for every other screen.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { helpScreen } from './help';

const net = vi.hoisted(() => ({ requests: 0 }));

vi.mock('./help-board', () => {
  net.requests++;
  if (net.requests === 1) throw new TypeError('Failed to fetch dynamically imported module: assets/help-board-abc.js');
  return { helpBoardBody: () => [document.createTextNode('Board rules here')] };
});

// Vitest wraps what a mock factory throws; hand the real helper the error a browser would give it.
vi.mock('../../game/platform/retry-load', async (orig) => {
  const real = await orig<typeof import('../../game/platform/retry-load')>();
  const bare = <T>(load: () => Promise<T>) => (): Promise<T> => load().catch((e: unknown) => { throw e instanceof Error && e.cause !== undefined ? e.cause : e; });
  return { ...real, retryLoad: <T>(load: () => Promise<T>): Promise<T> => real.retryLoad(bare(load)) };
});

afterEach(() => {
  document.body.replaceChildren();
});

describe('Help: the Board section whose file is dropped once', () => {
  it('shows the rules without an error', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const root = document.createElement('div');
    document.body.append(root);
    helpScreen().mount(root);
    const section = document.getElementById('helpBoardHeading')?.closest('section');
    await vi.waitFor(() => { expect(section?.textContent).toContain('Board rules here'); }, { timeout: 5000 });
    expect(section?.textContent).not.toContain('could not load');
  });
});
