// @vitest-environment happy-dom
// The Show hitboxes option draws from its own code file. Without that file the option did nothing and nothing was said.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MISSING_PART_TEXT } from '../boot/error-screen';
import { onNotice } from '../platform/storage/notices';
import type { ArenaLaunch } from '../scenes/launch';
import { createTrainingPage, type TrainingPage } from './training';

vi.mock('../boot/webgl-check', () => ({ detectWebgl: () => true }));
vi.mock('../fx/aim-view', () => ({ mountAimIndicator: () => undefined }));
vi.mock('../fx/arena-pan', async (orig) => ({ ...(await orig<object>()), mountArenaPan: () => undefined }));
vi.mock('./battle-sound', () => ({ mountBattleSound: () => undefined }));
vi.mock('../fx/hitbox-overlay', () => { throw new Error('chunk gone'); });

type Hook = Parameters<NonNullable<ArenaLaunch['arcadeView']>>;

describe('training when the hitbox overlay file does not load', () => {
  let page: TrainingPage | undefined;
  let stop: (() => void) | undefined;
  afterEach(() => {
    page?.dispose();
    stop?.();
    document.body.replaceChildren();
  });

  it('tells the player to reload the page', async () => {
    const said: string[] = [];
    stop = onNotice((m) => { said.push(m); });
    let launch: ArenaLaunch | undefined;
    page = createTrainingPage(document, () => ({ run: (l) => { launch = l; }, stop: () => undefined }), { list: () => Promise.resolve([]) });
    document.body.append(page.root);
    await vi.waitFor(() => { expect(launch).toBeDefined(); }, { timeout: 5000 });
    const events = { on: () => events, once: () => events, off: () => events };
    const view = { arcade: () => undefined } as unknown as Hook[1];
    launch?.arcadeView?.({ events } as unknown as Hook[0], view, () => 0);
    await vi.waitFor(() => { expect(said).toContain(MISSING_PART_TEXT); }, { timeout: 5000 });
  });
});
