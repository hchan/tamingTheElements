// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_UI_FLAGS } from '../platform/flags';
import type { ArenaLaunch } from '../scenes/launch';
import { JOIN_IN_ID } from './join-in-screen';
import type { ArcadeLaunchOptions, ArcadeResult } from './arcade-setup';

const h = vi.hoisted(() => ({
  webgl: true,
  created: [] as Array<{ host: HTMLElement; launch: unknown; destroyed: boolean }>,
  launches: [] as Array<{ pick: unknown; seed: number; opts: unknown }>,
  downloads: [] as unknown[],
  fxFail: false,
  dlFail: false,
}));

vi.mock('../boot/webgl-check', () => ({ detectWebgl: () => h.webgl }));
vi.mock('../boot/phaser-config', () => ({
  createGame: (host: HTMLElement, launch: unknown) => {
    let once: (() => void) | undefined;
    const g = {
      host,
      launch,
      destroyed: false,
      destroy() {
        g.destroyed = true;
        queueMicrotask(() => once?.());
      },
      events: { once: (_e: string, fn: () => void) => void (once = fn) },
    };
    h.created.push(g);
    return g;
  },
}));
vi.mock('./arcade-setup', () => ({
  arcadeLaunch: (pick: unknown, seed: number, opts: unknown): ArenaLaunch => {
    h.launches.push({ pick, seed, opts });
    return { setup: {} as never };
  },
}));
vi.mock('./download', () => ({
  downloadReplay: (r: unknown) => {
    h.downloads.push(r);
    return h.dlFail ? Promise.reject(new Error('chunk failed')) : Promise.resolve();
  },
}));
vi.mock('../fx/victory-still', async (orig) => {
  if (h.fxFail) throw new Error('chunk failed');
  return orig();
});
vi.mock('../fx/ko-fallback', async (orig) => {
  if (h.fxFail) throw new Error('chunk failed');
  return orig();
});
vi.mock('../fx/ko-still', async (orig) => {
  if (h.fxFail) throw new Error('chunk failed');
  return orig();
});
vi.mock('../fx/ko-collapse', async (orig) => {
  if (h.fxFail) throw new Error('chunk failed');
  return orig();
});

import { expectTabWraps } from '@ui/tab-wrap-kit';
import { ARCADE_CHANGE_ID, ARCADE_REMATCH_ID, DOWNLOAD_REPLAY_ID } from '@ui/screens/arcade-versus-results';
import { ARCADE_KEYS_HINT_ID, keysHint } from './arcade-keys-hint';
import { FIGHT_OVER_EVENT } from '../platform/battle-window-events';
import { arcadeVersusScreen, mountArcade, unmountArcade, type ArcadeVersusDeps } from './arcade-versus';
import { flush, flushMacrotask } from './flow-kit';
import { resetSplashIndexCache } from '../platform/splash-art';
import { flushMicrotasks, stubIndexFetch } from '@ui/screens/splash-backdrop-testkit';

let host: HTMLElement;
let navigate: ReturnType<typeof vi.fn<(route: string) => void>>;
const deps = (over: Partial<ArcadeVersusDeps> = {}): ArcadeVersusDeps => ({
  flags: DEFAULT_UI_FLAGS,
  now: () => 1234,
  navigate,
  replays: { add: vi.fn() },
  ...over,
});

beforeEach(() => {
  h.webgl = true;
  h.created.length = 0;
  h.launches.length = 0;
  h.downloads.length = 0;
  h.fxFail = false;
  h.dlFail = false;
  host = document.createElement('div');
  document.body.append(host);
  navigate = vi.fn();
});
afterEach(() => {
  unmountArcade();
  document.body.replaceChildren();
});

const submit = (): void => {
  host.querySelector('form')?.dispatchEvent(new Event('submit', { cancelable: true }));
};
const setSel = (id: string, value: string): void => {
  const s = host.querySelector<HTMLSelectElement>(`#${id}`);
  if (!s) throw new Error(id);
  s.value = value;
  s.dispatchEvent(new Event('change', { bubbles: true }));
};
const lastOpts = (): ArcadeLaunchOptions => {
  const l = h.launches.at(-1);
  if (!l) throw new Error('no launch');
  return l.opts as ArcadeLaunchOptions;
};
const result = (over: Partial<ArcadeResult> = {}): ArcadeResult =>
  ({ outcome: 'win', pick: { player: 'sindarosa', enemy: 'fiara', level: 'hard' }, ...over }) as ArcadeResult;

describe('arcade versus screen', () => {
  it('Tab wraps inside the picker', () => {
    arcadeVersusScreen(deps()).mount(host);
    expectTabWraps(host);
  });

  it('mounts the picker and Escape goes back to the main menu, except inside a select', () => {
    arcadeVersusScreen(deps()).mount(host);
    expect(host.querySelector('#arcadePick')).not.toBeNull();
    const sel = host.querySelector('select') as HTMLSelectElement;
    sel.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(navigate).not.toHaveBeenCalled();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'a' }));
    expect(navigate).not.toHaveBeenCalled();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(navigate).toHaveBeenCalledWith('main');
  });

  it('shows the WebGL error when WebGL is missing', async () => {
    h.webgl = false;
    arcadeVersusScreen(deps()).mount(host);
    submit();
    await flush();
    expect(host.textContent).toContain('WebGL is required');
    expect(h.created).toHaveLength(0);
  });

  it('Loading heading gets the loading splash when the index has art, and the WebGL error path has none', async () => {
    resetSplashIndexCache();
    stubIndexFetch({ loading: { fire: 'img/splash/loading-fire.webp' } });
    arcadeVersusScreen(deps()).mount(host);
    submit();
    const heading = host.querySelector('#battle h1') as HTMLElement;
    await flushMicrotasks(12);
    expect(heading.dataset['splash']).toBe('loading');
    expect(heading.style.getPropertyValue('--splash-bg')).toContain('loading-fire.webp');
    unmountArcade();
    host.replaceChildren();
    h.webgl = false;
    arcadeVersusScreen(deps()).mount(host);
    submit();
    await flushMicrotasks(12);
    expect(host.querySelector('#battle [data-splash]')).toBeNull();
    vi.unstubAllGlobals();
    resetSplashIndexCache();
  });

  it('Loading heading wears the intro art for a chosen stage, and Random keeps the loading splash', async () => {
    resetSplashIndexCache();
    stubIndexFetch({ intro: { fire: 'img/splash/intro-fire.webp' }, loading: { air: 'img/splash/loading-air.webp' } });
    arcadeVersusScreen(deps()).mount(host);
    setSel('arcadeStage', 'fire');
    submit();
    const heading = host.querySelector('#battle h1') as HTMLElement;
    await flushMicrotasks(12);
    expect(heading.dataset['splash']).toBe('intro');
    expect(heading.style.getPropertyValue('--splash-bg')).toContain('intro-fire.webp');
    unmountArcade();
    host.replaceChildren();
    arcadeVersusScreen(deps()).mount(host);
    setSel('arcadeStage', '');
    submit();
    const h2 = host.querySelector('#battle h1') as HTMLElement;
    await flushMicrotasks(12);
    expect(h2.dataset['splash']).toBe('loading');
    vi.unstubAllGlobals();
    resetSplashIndexCache();
  });

  it('starts a battle: seed from now(), touch buttons, record flag, then shows results', async () => {
    arcadeVersusScreen(deps()).mount(host);
    submit();
    expect(host.querySelector('#battle h1')?.textContent).toBe('Loading...');
    await flush();
    expect(h.launches).toHaveLength(1);
    expect(h.launches[0]?.seed).toBe(1234);
    expect(h.created).toHaveLength(1);
    expect(host.querySelector('#battle #game')).not.toBeNull();
    expect(host.querySelector(`#${ARCADE_KEYS_HINT_ID}`)).toBeNull();
    expect(lastOpts().cheats).toBe(false);
    expect(lastOpts().record).toBe(false);
    expect(lastOpts().replays.add).toBeTypeOf('function');
    expect(() => lastOpts().onView?.({} as never)).not.toThrow();
    lastOpts().onResult(result({ rounds: [2, 1] }));
    expect(host.querySelector('#arcadeResults h1')?.textContent).toBe('Victory!');
    expect(host.textContent).toContain('AI Hard');
    expect(host.textContent).toContain('Rounds 2-1');
    expect(host.querySelector(`#${DOWNLOAD_REPLAY_ID}`)).toBeNull();
    await flush();
    expect(h.created[0]?.destroyed).toBe(true);
  });

  it('uses the seed flag and record flag when set', async () => {
    arcadeVersusScreen(deps({ flags: { ...DEFAULT_UI_FLAGS, seed: 77, record: true } })).mount(host);
    submit();
    await flush();
    expect(h.launches[0]?.seed).toBe(77);
    expect(lastOpts().record).toBe(true);
  });

  it('ignores a result from an old battle', async () => {
    arcadeVersusScreen(deps()).mount(host);
    submit();
    await flush();
    const opts = lastOpts();
    opts.onResult(result({ outcome: 'lose' }));
    expect(host.querySelector('#arcadeResults h1')?.textContent).toBe('Defeat');
    opts.onResult(result({ outcome: 'draw' }));
    expect(host.querySelector('#arcadeResults h1')?.textContent).toBe('Defeat');
  });

  it('a failed result-art or download chunk is no unhandled rejection and the results still render', async () => {
    const proc = (globalThis as unknown as { process: { on(e: string, f: (x: unknown) => void): void; off(e: string, f: (x: unknown) => void): void } }).process;
    const seen: unknown[] = [];
    const on = (e: unknown): void => void seen.push(e);
    proc.on('unhandledRejection', on);
    try {
      h.fxFail = true;
      h.dlFail = true;
      arcadeVersusScreen(deps()).mount(host);
      submit();
      await flush();
      lastOpts().onResult(result({ outcome: 'lose', replay: { header: {} } as never }));
      expect(host.querySelector('#arcadeResults h1')?.textContent).toBe('Defeat');
      (host.querySelector(`#${DOWNLOAD_REPLAY_ID}`) as HTMLElement).click();
      await flush();
      await flushMacrotask();
      expect(seen).toEqual([]);
    } finally {
      proc.off('unhandledRejection', on);
    }
  });

  it('results: team summary, download, rematch and change fighters', async () => {
    arcadeVersusScreen(deps()).mount(host);
    submit();
    await flush();
    const replay = { header: {} } as never;
    lastOpts().onResult(
      result({
        outcome: 'draw',
        replay,
        heroes: [
          { race: 'sindarosa', team: 0, pct: 45 },
          { race: 'pax', team: 1, pct: 0 },
        ] as never,
      }),
    );
    expect(host.textContent).toContain('Your team: Sindarosa (fire) 45% left');
    expect(host.textContent).toContain('knocked out');
    // QA r120 N1: the team summary stays short so the buttons fit 720 px.
    expect(host.textContent).toContain('AI (');
    expect(host.textContent).not.toContain("The AI's team");
    (host.querySelector(`#${DOWNLOAD_REPLAY_ID}`) as HTMLElement).click();
    expect(h.downloads).toEqual([replay]);
    expect(document.activeElement?.id).toBe(ARCADE_REMATCH_ID);
    (host.querySelector(`#${ARCADE_REMATCH_ID}`) as HTMLElement).click();
    await flush();
    expect(h.launches).toHaveLength(2);
    lastOpts().onResult(result({ outcome: 'win' }));
    (host.querySelector(`#${ARCADE_CHANGE_ID}`) as HTMLElement).click();
    expect(host.querySelector('#arcadePick')).not.toBeNull();
    expect(host.querySelector('#arcadeResults')).toBeNull();
  });

  it('Escape on the results screen goes to the main menu; after Rematch it does not', async () => {
    arcadeVersusScreen(deps()).mount(host);
    submit();
    await flush();
    lastOpts().onResult(result({ outcome: 'win' }));
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(navigate).toHaveBeenCalledWith('main');
    navigate.mockClear();
    (host.querySelector(`#${ARCADE_REMATCH_ID}`) as HTMLElement).click();
    await flush();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(navigate).not.toHaveBeenCalled();
  });

  it('the key hint has a solid backing and text of at least 14px, so it reads over any floor', () => {
    const p = keysHint(5000);
    expect(Number.parseFloat(p.style.fontSize)).toBeGreaterThanOrEqual(14);
    const bg = /rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/.exec(p.style.backgroundColor);
    expect(bg).not.toBeNull();
    expect(Number(bg?.[4] ?? 1)).toBeGreaterThanOrEqual(0.8);
  });

  it('the key hint is compact: one short line per player, core keys only, so it stays small at the Smallest display size', () => {
    const p = keysHint(5000);
    const lines = [...p.querySelectorAll('span')].map((s) => s.textContent);
    expect(lines).toHaveLength(2);
    expect(lines[0]).toMatch(/^Player 1: /);
    expect(lines[1]).toMatch(/^Player 2: I J K L move, U attack/);
    for (const l of lines) expect(l.length).toBeLessThanOrEqual(110);
    expect(p.textContent).not.toMatch(/weather|charge|cleanse|\(hold\)|second attack/);
  });

  it('the key hint sits above the action bar, stays hidden under the FIGHT! banner and fades out a few seconds after it', () => {
    vi.useFakeTimers();
    try {
      const p = keysHint(5000);
      expect(p.style.bottom).toBe('34%');
      expect(p.style.visibility).toBe('hidden');
      vi.advanceTimersByTime(6000);
      expect(p.style.visibility).toBe('hidden'); // fallback is later than that
      window.dispatchEvent(new Event(FIGHT_OVER_EVENT));
      expect(p.style.visibility).toBe('');
      expect(p.style.opacity).toBe('');
      vi.advanceTimersByTime(4999);
      expect(p.style.opacity).toBe('');
      vi.advanceTimersByTime(1);
      expect(p.style.opacity).toBe('0');
    } finally {
      vi.useRealTimers();
    }
  });

  it('the key hint is revealed by FIGHT_OVER_EVENT and the listener is then removed', () => {
    vi.useFakeTimers();
    try {
      const removeSpy = vi.spyOn(window, 'removeEventListener');
      const p = keysHint(5000);
      // Before the event: the 7 s fallback timer is pending.
      expect(vi.getTimerCount()).toBe(1);
      window.dispatchEvent(new Event(FIGHT_OVER_EVENT));
      expect(p.style.visibility).toBe('');
      expect(removeSpy.mock.calls.filter(([type]) => type === FIGHT_OVER_EVENT)).toHaveLength(1);
      // The fallback was cleared; only the fade timer is left.
      expect(vi.getTimerCount()).toBe(1);
      // The listener is gone: a second event does not reveal a re-hidden hint.
      p.style.visibility = 'hidden';
      window.dispatchEvent(new Event(FIGHT_OVER_EVENT));
      expect(p.style.visibility).toBe('hidden');
      vi.advanceTimersByTime(5000);
      expect(p.style.opacity).toBe('0');
      expect(vi.getTimerCount()).toBe(0);
      // Past the old 7 s fallback nothing re-reveals it.
      vi.advanceTimersByTime(10000);
      expect(p.style.visibility).toBe('hidden');
      removeSpy.mockRestore();
    } finally {
      vi.useRealTimers();
    }
  });

  it('the key hint still shows when no FIGHT! banner ever ends (fallback)', () => {
    vi.useFakeTimers();
    try {
      const p = keysHint(5000);
      vi.advanceTimersByTime(30000);
      expect(p.style.visibility).toBe('');
    } finally {
      vi.useRealTimers();
    }
  });

  it('local two-player: key hint, player headings and summaries', async () => {
    arcadeVersusScreen(deps()).mount(host);
    setSel('arcadeMode', 'local');
    submit();
    await flush();
    expect(host.querySelector(`#${ARCADE_KEYS_HINT_ID}`)?.textContent.length).toBeGreaterThan(10);
    lastOpts().onResult(result({ pick: { local: true, player: 'sindarosa', enemy: 'pax', level: 'normal' } as never, outcome: 'lose' }));
    expect(host.querySelector('#arcadeResults h1')?.textContent).toBe('Player 2 wins!');
    expect(host.textContent).toContain('Player 1 (Sindarosa (fire)) against Player 2 (Pax (earth))');
    (host.querySelector(`#${ARCADE_REMATCH_ID}`) as HTMLElement).click();
    await flush();
    lastOpts().onResult(
      result({ pick: { local: true, player: 'sindarosa', enemy: 'pax' } as never, outcome: 'win', heroes: [{ race: 'sindarosa', team: 0, pct: 10 }, { race: 'pax', team: 1, pct: 20 }] as never }),
    );
    expect(host.querySelector('#arcadeResults h1')?.textContent).toBe('Player 1 wins!');
    expect(host.textContent).toContain("P1: Sindarosa (fire) 10% left. P2: Pax (earth) 20% left.");
  });

  it('builds the picked team and rematches with the same pick', async () => {
    arcadeVersusScreen(deps()).mount(host);
    setSel('arcadeSize', '3');
    setSel('arcadeLevel', 'hard');
    submit();
    await flush();
    const first = h.launches[0]?.pick as { level: string; partner?: string; partner2?: string };
    expect(first.level).toBe('hard');
    expect(first.partner).toEqual(expect.any(String));
    expect(first.partner2).toEqual(expect.any(String));
    lastOpts().onResult(result());
    (host.querySelector(`#${ARCADE_REMATCH_ID}`) as HTMLElement).click();
    await flush();
    expect(h.launches[1]?.pick).toEqual(first);
    // The click event must not leak in as the seed (it would become seed 0 in arcadeSetup).
    expect(typeof h.launches[1]?.seed).toBe('number');
    // The picker re-reads the remembered pick on "Change fighters" (happy-dom does not honour option.selected, so
    // the restored select values are covered by the e2e specs, not here).
    lastOpts().onResult(result());
    (host.querySelector(`#${ARCADE_CHANGE_ID}`) as HTMLElement).click();
    expect(host.querySelector('#arcadePick')).not.toBeNull();
  });

  it('results: a second player joins in with J, picks a hero, and the rematch is two-player', async () => {
    arcadeVersusScreen(deps()).mount(host);
    submit();
    await flush();
    lastOpts().onResult(result());
    expect(host.textContent).toContain('Press to join in');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'j' }));
    expect(host.textContent).toContain('Pick your hero');
    (host.querySelector(`#${JOIN_IN_ID} button`) as HTMLElement).click();
    await flush();
    expect(h.launches).toHaveLength(2);
    expect(h.launches[1]?.pick).toMatchObject({ local: true });
    expect(host.querySelector(`#${JOIN_IN_ID}`)).toBeNull();
  });

  it('unmounting on the results screen drops the join-in key listener', async () => {
    const screen = arcadeVersusScreen(deps());
    screen.mount(host);
    submit();
    await flush();
    lastOpts().onResult(result());
    expect(host.textContent).toContain('Press to join in');
    screen.unmount();
    const press = (key: string): boolean => {
      const ev = new KeyboardEvent('keydown', { key, cancelable: true });
      document.dispatchEvent(ev);
      return ev.defaultPrevented;
    };
    // J is the leak's tell. (Escape is not asserted: earlier tests in this file leave their own screens mounted,
    // and those still preventDefault Escape.)
    expect(press('j')).toBe(false);
    expect(host.textContent).not.toContain('Pick your hero');
  });

  it('a stale Phaser import is ignored after unmount', async () => {
    const screen = arcadeVersusScreen(deps());
    screen.mount(host);
    submit();
    screen.unmount();
    await flush();
    expect(h.created).toHaveLength(0);
    expect(host.querySelector('#battle')).toBeNull();
  });

  it('shows an error screen when the launch builder throws', async () => {
    arcadeVersusScreen(
      deps({
        now: () => {
          throw new Error('boom');
        },
      }),
    ).mount(host);
    submit();
    await flush();
    expect(host.querySelector('[role=alert]')?.textContent).toContain('The battle could not start');
    expect(host.textContent).toContain('boom');
  });

  it('stringifies a non-Error failure', async () => {
    arcadeVersusScreen(
      deps({
        now: () => {
          // eslint-disable-next-line @typescript-eslint/only-throw-error -- test rejects with a non-Error value on purpose
          throw 'plain';
        },
      }),
    ).mount(host);
    submit();
    await flush();
    expect(host.textContent).toContain('plain');
  });

  it('mountArcade replaces the live instance; unmountArcade clears it', () => {
    mountArcade(host, deps());
    mountArcade(host, deps());
    expect(host.querySelectorAll('#arcadePick')).toHaveLength(1);
    unmountArcade();
    expect(host.querySelector('#arcadePick')).toBeNull();
    unmountArcade();
  });

  it('mountArcade builds browser deps by default', () => {
    mountArcade(host);
    expect(host.querySelector('#arcadePick')).not.toBeNull();
  });
});
