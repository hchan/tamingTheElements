// @vitest-environment happy-dom
// A drill chosen while the Training fight is still downloading must apply to the fight that then starts.
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ArenaLaunch } from '../scenes/launch';
import { createTrainingPage } from './training';

const h = vi.hoisted(() => {
  let open: () => void = () => undefined;
  const gate = new Promise<void>((r) => { open = r; });
  return { gate, arrive: (): void => { open(); } };
});

vi.mock('./training-setup', async (actual) => {
  await h.gate;
  return actual();
});

describe('a training drill chosen while the fight is loading', () => {
  afterEach(() => { document.body.replaceChildren(); });

  it('starts the fight with the forced hit stun of Standing 5-hit', async () => {
    const launches: ArenaLaunch[] = [];
    const page = createTrainingPage(document, () => ({ run: (l) => { launches.push(l); }, stop: () => undefined }), { list: () => Promise.resolve([]) });
    document.body.append(page.root);
    const next = (): void => { page.root.querySelector<HTMLButtonElement>('[data-row=drillCycle]')?.click(); };
    next();
    next();
    expect(page.root.querySelector('[data-row=drillStatus]')?.textContent).toContain('Standing 5-hit');
    expect(launches).toHaveLength(0);
    h.arrive();
    await vi.waitFor(() => { expect(launches.length).toBeGreaterThan(0); });
    expect(launches.at(-1)?.setup.flags.xTrainingHitStun).toBe(true);
    page.dispose();
  });
});
