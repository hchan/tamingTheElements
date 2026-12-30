// @vitest-environment happy-dom
// The hero choices on the Online screen survive leaving it, as the Versus and World Tour pickers do.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { forgetPicks } from '@ui/screens/kept-pick';
import { q, rig } from './online-quick-kit';

const rigs: ReturnType<typeof rig>[] = [];
afterEach(() => {
  for (const r of rigs.splice(0)) for (const u of r.unmounts.splice(0)) u();
  forgetPicks();
  document.body.replaceChildren();
});

const sel = (n: HTMLElement, i: number): HTMLSelectElement => q(n, `quickRace${String(i)}`) as HTMLSelectElement;
const choose = (n: HTMLElement, i: number, value: string): void => {
  sel(n, i).value = value;
  sel(n, i).dispatchEvent(new Event('change', { bubbles: true }));
};
const team = (n: HTMLElement): string[] => [1, 2, 3].map((i) => sel(n, i).value);

describe('Online keeps the chosen heroes', () => {
  it('leaving the screen and coming back shows the same three', () => {
    const r = rig();
    rigs.push(r);
    const first = r.mount();
    const options = [...sel(first, 1).options].map((o) => o.value);
    choose(first, 1, options[4] as string);
    choose(first, 2, options[5] as string);
    choose(first, 3, options[6] as string);
    const chosen = team(first);
    r.unmounts.splice(0).forEach((u) => { u(); });
    first.remove();
    expect(team(r.mount())).toEqual(chosen);
  });

  // The Reload button an "Update needed" screen shows: the next page must come back with the same three.
  it('the Online Reload button carries them over the reload', async () => {
    const reload = vi.spyOn(window.location, 'reload').mockImplementation(() => undefined);
    const r = rig();
    rigs.push(r);
    const n = r.mount();
    choose(n, 1, 'echo');
    q(n, 'quickReload').click();
    expect(reload).toHaveBeenCalledTimes(1);
    vi.resetModules();
    const next = await import('@ui/screens/kept-pick');
    expect(next.keptPick('online')?.values['quickRace1']).toBe('echo');
    reload.mockRestore();
    sessionStorage.clear();
  });

  it('shows the usual three to a player who chose none', () => {
    const r = rig();
    rigs.push(r);
    expect(team(r.mount()).slice(1)).toEqual(['pax', 'curomo']);
  });
});
