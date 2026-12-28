// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { reloadButton } from '../../game/platform/reload-advice';

const VERSUS = { values: { player: 'echo', enemy: 'fiara', size: '1' }, mine: ['player', 'enemy'], board: false };
const TOUR = { values: { player: 'pax' }, mine: ['player'] };

/** What a page reload does to the picks: the module's memory is gone, the tab's session storage stays. */
async function nextPage(): Promise<typeof import('./kept-pick')> {
  vi.resetModules();
  return import('./kept-pick');
}

describe('picks across the Reload page button (idea loading-failures-1227)', () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  it('keeps the chosen heroes when the player reloads with the game\'s own button', async () => {
    const before = await nextPage();
    before.keepPick('versus', VERSUS);
    before.keepPick('tour', TOUR);
    reloadButton(() => undefined).click();
    const after = await nextPage();
    expect(after.keptPick('versus')).toEqual(VERSUS);
    expect(after.keptPick('tour')).toEqual(TOUR);
  });

  it('carries them over that one reload only', async () => {
    (await nextPage()).keepPick('versus', VERSUS);
    reloadButton(() => undefined).click();
    await nextPage();
    expect((await nextPage()).keptPick('versus')).toBeUndefined();
  });

  it('still reloads, and starts fresh, when the browser blocks session storage', async () => {
    (await nextPage()).keepPick('versus', VERSUS);
    const set = vi.spyOn(sessionStorage, 'setItem').mockImplementation(() => { throw new Error('denied'); });
    const reload = vi.fn();
    reloadButton(reload).click();
    expect(reload).toHaveBeenCalledTimes(1);
    expect(set).toHaveBeenCalled();
    expect((await nextPage()).keptPick('versus')).toBeUndefined();
    set.mockRestore();
  });

  it('ignores a damaged stored value', async () => {
    sessionStorage.setItem('tte.keptPick', '{not json');
    expect((await nextPage()).keptPick('versus')).toBeUndefined();
  });
});
