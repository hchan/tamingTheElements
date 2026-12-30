// @vitest-environment happy-dom
// An open Garrison or Objectives page follows what another tab saves: a Snagged hero, a level, a new chapter.
import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { newGame, seedSfc32, type SaveV2 } from '@core/menu-index';
import type { Screen } from '@ui/screens/screen';
import { createSaveStore } from '../platform/storage/create-save-store';
import { createIdbSaveStore } from '../platform/storage/idb-save-store';
import { SAVE_KEY } from '../platform/storage/save-store';
import { createRigs, flush } from './flow-kit';

const { AppFlow } = await import('./flow');
const { rig } = createRigs(AppFlow);

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
  localStorage.clear();
});
afterEach(() => {
  for (const s of open.splice(0)) s.unmount();
  document.body.replaceChildren();
});

const open: Screen[] = [];
const fresh = (): SaveV2 => newGame(seedSfc32(1, 'meta'), { now: () => 5 });

/** The other tab saves: its own store, then the event the browser sends this tab for the mirrored copy. */
async function otherTabSaves(save: SaveV2): Promise<void> {
  await createIdbSaveStore(localStorage, () => 9, { notify: () => undefined, channel: null }).save(save);
  window.dispatchEvent(new StorageEvent('storage', { key: SAVE_KEY }));
  await flush();
}

async function mount(route: 'garrison' | 'currentObjectives', save: SaveV2): Promise<HTMLElement> {
  const store = createSaveStore(() => 1);
  await store.save(save);
  const r = await rig({}, { store });
  const s = (r.screens as unknown as Record<string, (x: null) => Screen>)[route]?.(null) as Screen;
  s.mount(r.host);
  open.push(s);
  await flush();
  return r.host;
}

const hero = (save: SaveV2, id: string, characterName: string): SaveV2['garrison'][number] => ({ ...(save.garrison[0] as SaveV2['garrison'][number]), id, characterName });
const rows = (h: HTMLElement): HTMLElement[] => [...h.querySelectorAll<HTMLElement>('.garrisonRow')];
const slots = (h: HTMLElement): (string | null)[] => [...h.querySelectorAll('.teamSlot')].map((s) => s.textContent);

describe('a second tab changes the save', () => {
  it('adds the Snagged hero and the new slots, keeping the pick and the keyboard', async () => {
    const x = fresh();
    const host = await mount('garrison', x);
    const first = rows(host)[0] as HTMLElement;
    first.focus();
    first.click();
    await otherTabSaves({ ...x, chapter: 3, garrison: [...x.garrison, hero(x, 'snagged', 'Rokcore')] });
    expect(rows(host)).toHaveLength(2);
    expect(slots(host)).toHaveLength(3);
    expect(slots(host)[0]).toContain(x.garrison[0]?.characterName);
    expect(document.activeElement?.id).toBe(x.garrison[0]?.id);
    host.querySelector<HTMLElement>('#snagged')?.click();
    expect(slots(host)[1]).toContain('Rokcore');
  });

  it('drops a pick whose hero is gone', async () => {
    const x = fresh();
    const host = await mount('garrison', x);
    rows(host)[0]?.click();
    await otherTabSaves(newGame(seedSfc32(77, 'meta'), { now: () => 6 }));
    expect(rows(host).map((r) => r.id)).not.toContain(x.garrison[0]?.id);
    expect(slots(host)).toEqual(['Slot 1Empty - pick a hero below']);
  });

  it('shows the finished objective and its button on the open Objectives page', async () => {
    const x = fresh();
    const host = await mount('currentObjectives', x);
    await otherTabSaves({ ...x, garrison: x.garrison.map((g) => ({ ...g, experience: 5 })) });
    expect(host.textContent).toContain('objective complete');
    expect([...host.querySelectorAll('button')].map((b) => b.textContent)).toContain('Begin next chapter');
  });
});
