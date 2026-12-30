// @vitest-environment happy-dom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { advancedSave } from '@ui/screens/objectives';
import { createRigs, fakeGame, flush, launchOf, started, uiFor, WIN } from './flow-kit';

/** Browser Back shows the last fight's results again: they must not offer a chapter the player has begun since. */

const m = vi.hoisted(() => ({ webgl: true, createGame: vi.fn(), persistence: vi.fn(), download: vi.fn() }));
vi.mock('../boot/webgl-check', () => ({ detectWebgl: () => true }));
vi.mock('../boot/phaser-config', () => ({ createGame: m.createGame }));
vi.mock('../platform/storage/idb-save-store', () => ({ requestPersistence: m.persistence }));
vi.mock('../platform/record-setting', () => ({ getRecordSetting: () => false }));

const { AppFlow } = await import('./flow');
const { rig } = createRigs(AppFlow);

beforeAll(async () => {
  await Promise.all([import('@core/lazy-index'), import('../replay/playtest-recorder'), import('../boot/phaser-config')]);
});
beforeEach(() => { m.createGame.mockReset(); });
afterEach(() => { document.body.replaceChildren(); });

/** Wins the chapter's last objective; `show` mounts the results afresh, as Back does. */
async function chapterWon() {
  m.createGame.mockReturnValue(fakeGame());
  const r = await rig();
  await r.store.save({ ...r.save, chapter: 4 });
  (r.flow as unknown as { ctx: { state: { pending: unknown } } }).ctx.state.pending = {
    ui: { ...uiFor(r.save), opponents: [{ id: 'boss', experience: 100, characterName: 'Eternal Void' }] },
    seed: 5,
  };
  r.screens.loading(null).mount(r.host);
  await started(m);
  launchOf(m).onEnd?.(WIN);
  await flush();
  const show = async (): Promise<Element | null> => {
    const page = document.createElement('div');
    document.body.append(page);
    r.screens.victory(null).mount(page);
    await flush();
    return page.querySelector('#objectivesMet');
  };
  return { r, show };
}

describe('results shown again with Back', () => {
  it('still say the objectives are met while the chapter is not begun', async () => {
    const { show } = await chapterWon();
    expect(await show()).not.toBeNull();
    expect(await show()).not.toBeNull();
  });

  it('drop the note once the next chapter has begun', async () => {
    const { r, show } = await chapterWon();
    expect(await show()).not.toBeNull();
    const loaded = await r.store.load();
    if (!loaded.ok) throw new Error('the save loads');
    await r.store.save(advancedSave(loaded.value));
    expect(await show()).toBeNull();
  });
});
