import type { SaveV2 } from '@core/menu-index';
import type { Result, SaveStore } from './save-store';

/** Screens pick heroes by id, so a second hero with a taken id gets its own. The same stored list always gets the same ids. */
function uniqueIds(save: SaveV2): SaveV2 {
  const taken = new Set(save.garrison.map((g) => g.id));
  if (taken.size === save.garrison.length) return save;
  const seen = new Set<string>();
  const garrison = save.garrison.map((hero) => {
    let id = hero.id;
    if (seen.has(id)) {
      for (let n = 2; taken.has(id); n++) id = `${hero.id}-${String(n)}`;
      taken.add(id);
    }
    seen.add(id);
    return id === hero.id ? hero : { ...hero, id };
  });
  return { ...save, garrison };
}

const fixed = (r: Result<SaveV2>): Result<SaveV2> => (r.ok ? { ok: true, value: uniqueIds(r.value) } : r);

/** `store`, with every save it hands out (read, rebase and import alike) holding unique hero ids. */
export function withUniqueHeroIds(store: SaveStore): SaveStore {
  return {
    ...store,
    load: () => store.load().then(fixed),
    save: (state, rebase) => store.save(state, rebase && ((stored) => rebase(uniqueIds(stored)))),
    importJson: (text) => store.importJson(text).then(fixed),
  };
}
