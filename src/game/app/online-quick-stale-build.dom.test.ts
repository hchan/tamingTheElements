// @vitest-environment happy-dom
// A tab left open across a deploy is paired only with tabs as old as itself (ideas/done/after-update-truth-check-1224.md).
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { SIM_VERSION } from '@core/index';
import { LOBBY_SHOW_ID } from './online-lobby-link';
import { BUILD_RECHECK_MS } from './online-quick';
import { click, rig, run, say, shown, type Rig } from './online-quick-kit';
import { resetRestMemory, UPDATE_TEXT } from './online-quick-model';

let r: Rig | undefined;
beforeEach(() => { resetRestMemory(); });
afterEach(() => {
  r?.unmounts.forEach((u) => { u(); });
  r = undefined;
  document.body.replaceChildren();
});

/** A screen whose site answers with `deployed.sim`, which a test may change to stand for a deploy. */
function screen(deployed: { sim: number | undefined }): { rg: Rig; node: HTMLElement } {
  const rg = rig(undefined, { name: () => 'Ash' }, undefined, () => Promise.resolve(deployed.sim));
  r = rg;
  return { rg, node: rg.mount() };
}

describe('Online on a tab from before an update', () => {
  it('says to reload as soon as the screen opens, and offers neither Find nor the open games', async () => {
    const { rg, node } = screen({ sim: SIM_VERSION + 1 });
    await rg.h.flush();
    expect(say(node)).toBe(UPDATE_TEXT);
    expect(shown(node, 'quickReload')).toBe(true);
    expect(shown(node, 'quickFind')).toBe(false);
    expect(node.querySelector(`#${LOBBY_SHOW_ID}`)).toBeNull();
  });

  it('Find an opponent says to reload instead of waiting when the update landed after the screen opened', async () => {
    const deployed = { sim: SIM_VERSION };
    const { rg, node } = screen(deployed);
    await rg.h.flush();
    expect(shown(node, 'quickFind')).toBe(true);
    deployed.sim = SIM_VERSION + 1;
    click(node, 'quickFind');
    await rg.h.flush();
    expect(say(node)).toBe(UPDATE_TEXT);
    expect(shown(node, 'quickCancel')).toBe(false);
  });

  it('asking for the open games checks again', async () => {
    const deployed = { sim: SIM_VERSION };
    const { rg, node } = screen(deployed);
    await rg.h.flush();
    deployed.sim = SIM_VERSION + 1;
    click(node, LOBBY_SHOW_ID);
    await rg.h.flush();
    expect(say(node)).toBe(UPDATE_TEXT);
  });

  it.each([
    ['waits in the queue', 'quickFind'],
    ['stays on the open games, as a host does', LOBBY_SHOW_ID],
  ])('says to reload while the tab %s across a deploy', async (_name, button) => {
    const deployed = { sim: SIM_VERSION };
    const { rg, node } = screen(deployed);
    await rg.h.flush();
    click(node, button);
    await rg.h.flush();
    deployed.sim = SIM_VERSION + 1;
    await run(rg, BUILD_RECHECK_MS - 1000);
    expect(say(node)).not.toBe(UPDATE_TEXT);
    await run(rg, 2000);
    expect(say(node)).toBe(UPDATE_TEXT);
    expect(shown(node, 'quickReload')).toBe(true);
    expect(shown(node, 'quickCancel')).toBe(false);
  });

  it('asks only every few minutes, and not after the screen is left', async () => {
    let asked = 0;
    const rg = rig(undefined, { name: () => 'Ash' }, undefined, () => { asked++; return Promise.resolve(SIM_VERSION); });
    r = rg;
    rg.mount();
    await rg.h.flush();
    await run(rg, 3 * BUILD_RECHECK_MS + 1000);
    expect(asked).toBe(4);
    rg.unmounts.splice(0).forEach((u) => { u(); });
    await run(rg, 3 * BUILD_RECHECK_MS);
    expect(asked).toBe(4);
  });

  it.each([
    ['the same version', SIM_VERSION],
    ['an older copy of the site from a cache', SIM_VERSION - 1],
    ['no answer', undefined],
  ])('carries on with %s', async (_name, sim) => {
    const { rg, node } = screen({ sim });
    await rg.h.flush();
    click(node, 'quickFind');
    await rg.h.flush();
    expect(say(node)).not.toBe(UPDATE_TEXT);
    expect(shown(node, 'quickCancel')).toBe(true);
  });
});
